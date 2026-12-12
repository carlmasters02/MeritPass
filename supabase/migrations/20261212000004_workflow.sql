-- MeritPass migration 0004 — transactional workflow functions (§16.7, §22.6, §23.2, §23.6, FR-REV-08/10).
-- Conventions: SECURITY DEFINER, search_path pinned, explicit auth.uid() checks, audit on every state change.
-- Error messages start with an API code (NOT_FOUND, INVALID_STATE, CONFLICT, DEADLINE_PASSED, VALIDATION_FAILED,
-- ALREADY_EXISTS) that src/server/http.ts#mapDbError maps to the §17.2 envelope.
-- Functions suffixed for the server (store_*, expire_*) are granted to service_role only and are called after
-- authorization and AI-output validation in src/server/privileged.

-- ===== helpers =====
create function assert_org_member(p_org uuid) returns void
language plpgsql stable security definer set search_path = public as $$
begin
  if auth.uid() is null then raise exception 'UNAUTHENTICATED' using errcode = '42501'; end if;
  if p_org is null or not is_org_member(p_org) then raise exception 'NOT_FOUND' using errcode = 'P0002'; end if;
end $$;
revoke execute on function assert_org_member from public, anon;
grant execute on function assert_org_member to authenticated, service_role;

-- Requirement is "flagged" (needs an explicit employer decision, §22.6) when it carries any AI/code flag.
create function requirement_is_flagged(p_flags text[]) returns boolean language sql immutable as $$
  select cardinality(coalesce(p_flags, '{}')) > 0 and not (p_flags <@ array['vague_requirement']::text[])
$$;

-- ===== Requirement approval (API 14, FR-ANL-05..08) =====
create function approve_requirement_set(p_set uuid) returns uuid
language plpgsql security definer set search_path = public as $$
declare v_set requirement_sets; v_opp opportunities; v_missing int; v_notes int;
begin
  select * into v_set from requirement_sets where id = p_set for update;
  if not found then raise exception 'NOT_FOUND' using errcode = 'P0002'; end if;
  perform assert_org_member(v_set.org_id);
  if v_set.status <> 'draft' then raise exception 'INVALID_STATE: set is not a draft' using errcode = 'P0001'; end if;
  select * into v_opp from opportunities where id = v_set.opportunity_id for update;
  if v_opp.status <> 'requirements_review' or v_opp.current_requirement_set_id is distinct from p_set then
    raise exception 'INVALID_STATE: opportunity is not in requirements review' using errcode = 'P0001';
  end if;

  select count(*) into v_missing from requirements
   where set_id = p_set and requirement_is_flagged(ai_flags) and employer_decision is null;
  if v_missing > 0 then
    raise exception 'VALIDATION_FAILED: % flagged requirement(s) need a decision', v_missing using errcode = '22023';
  end if;
  select count(*) into v_notes from requirements
   where set_id = p_set and coalesce(char_length(btrim(employer_note)), 0) < 1
     and (employer_decision = 'remove'
          or (employer_decision = 'keep_as_requirement'
              and ai_flags && array['language_certificate_gate','native_level_language']::text[]));
  if v_notes > 0 then
    raise exception 'VALIDATION_FAILED: % decision(s) need a note', v_notes using errcode = '22023';
  end if;

  -- Defaults and final classification while children are still editable (draft).
  update requirements set employer_decision = coalesce(employer_decision, 'keep_as_requirement') where set_id = p_set;
  update requirements set final_classification = case employer_decision
      when 'make_preferred' then 'preferred'::req_classification
      when 'remove' then null
      when 'assess_instead' then 'essential'::req_classification
      else coalesce(ai_classification, 'essential') end
   where set_id = p_set;

  update requirement_sets set status = 'superseded'
   where opportunity_id = v_set.opportunity_id and status = 'approved';
  update requirement_sets set status = 'approved', approved_by = auth.uid(), approved_at = now() where id = p_set;
  update opportunities set status = 'requirements_approved' where id = v_set.opportunity_id;
  perform write_audit('requirements.approved', v_set.org_id, 'requirement_set', p_set,
                      jsonb_build_object('version', v_set.version));
  return p_set;
end $$;

-- ===== Publish (API 23, FR-ASM-06) =====
create function publish_assessment_version(p_version uuid, p_hash text) returns uuid
language plpgsql security definer set search_path = public as $$
declare v assessment_versions; v_uncovered int; v_items int; v_bad int;
begin
  select * into v from assessment_versions where id = p_version for update;
  if not found then raise exception 'NOT_FOUND' using errcode = 'P0002'; end if;
  perform assert_org_member(v.org_id);
  if v.status <> 'draft' then raise exception 'INVALID_STATE: version is not a draft' using errcode = 'P0001'; end if;
  if (select status from requirement_sets where id = v.requirement_set_id) <> 'approved' then
    raise exception 'INVALID_STATE: requirement set is no longer approved' using errcode = 'P0001';
  end if;

  select count(*) into v_items from assessment_items where version_id = p_version;
  if v_items = 0 then raise exception 'VALIDATION_FAILED: no items' using errcode = '22023'; end if;
  select count(*) into v_uncovered from competencies c
   where c.set_id = v.requirement_set_id and c.is_essential
     and not exists (select 1 from assessment_items i where i.version_id = p_version and i.competency_id = c.id);
  if v_uncovered > 0 then
    raise exception 'VALIDATION_FAILED: % essential competency(ies) have no item', v_uncovered using errcode = '22023';
  end if;
  select count(*) into v_bad from assessment_items i
   where i.version_id = p_version and (
     (i.type in ('single_choice','multi_choice') and not exists (
        select 1 from assessment_item_keys k where k.item_id = i.id and cardinality(k.correct_option_ids) > 0))
     or (i.type in ('short_text','long_text') and not exists (select 1 from rubric_criteria r where r.item_id = i.id)));
  if v_bad > 0 then
    raise exception 'VALIDATION_FAILED: % item(s) missing key or rubric', v_bad using errcode = '22023';
  end if;

  update assessment_versions set status = 'retired'
   where opportunity_id = v.opportunity_id and status = 'published';
  update assessment_versions set status = 'published', published_at = now(), published_by = auth.uid(),
         content_hash = p_hash where id = p_version;
  update opportunities set status = 'published', current_assessment_version_id = p_version
   where id = v.opportunity_id;
  perform write_audit('assessment.published', v.org_id, 'assessment_version', p_version,
                      jsonb_build_object('version', v.version, 'hash', p_hash));
  return p_version;
end $$;

-- ===== Applications (API 27, 29, 31–35, 37) =====
create function start_application(p_code_hash text) returns table(application_id uuid, created boolean)
language plpgsql security definer set search_path = public as $$
declare v_link share_links; v_opp opportunities; v_existing uuid; v_new uuid;
begin
  if auth.uid() is null then raise exception 'UNAUTHENTICATED' using errcode = '42501'; end if;
  if not is_student() then raise exception 'FORBIDDEN' using errcode = '42501'; end if;
  select * into v_link from share_links where code_hash = p_code_hash
     and revoked_at is null and (expires_at is null or expires_at > now());
  if not found then raise exception 'NOT_FOUND' using errcode = 'P0002'; end if;
  select * into v_opp from opportunities where id = v_link.opportunity_id;
  if v_opp.status <> 'published' or v_opp.current_assessment_version_id is null then
    raise exception 'NOT_FOUND' using errcode = 'P0002';
  end if;
  select id into v_existing from applications where opportunity_id = v_opp.id and student_id = auth.uid();
  if v_existing is not null then
    return query select v_existing, false; return;
  end if;
  insert into applications(opportunity_id, org_id, student_id, assessment_version_id)
  values (v_opp.id, v_opp.org_id, auth.uid(), v_opp.current_assessment_version_id) returning id into v_new;
  perform write_audit('application.started', v_opp.org_id, 'application', v_new, '{}', null, auth.uid(), 'student');
  return query select v_new, true;
end $$;

create function update_application_draft(p_application uuid, p_motivation text) returns void
language plpgsql security definer set search_path = public as $$
begin
  update applications set motivation = p_motivation
   where id = p_application and student_id = auth.uid() and status = 'draft';
  if not found then
    if exists (select 1 from applications where id = p_application and student_id = auth.uid()) then
      raise exception 'INVALID_STATE: application is not a draft' using errcode = 'P0001';
    end if;
    raise exception 'NOT_FOUND' using errcode = 'P0002';
  end if;
end $$;

create function start_attempt(p_application uuid) returns uuid
language plpgsql security definer set search_path = public as $$
declare a applications; v_limit int; v_id uuid;
begin
  select * into a from applications where id = p_application and student_id = auth.uid() for update;
  if not found then raise exception 'NOT_FOUND' using errcode = 'P0002'; end if;
  if a.status <> 'draft' then raise exception 'INVALID_STATE: application is not a draft' using errcode = 'P0001'; end if;
  select id into v_id from assessment_attempts where application_id = p_application;
  if v_id is not null then raise exception 'ALREADY_EXISTS: attempt exists' using errcode = '23505'; end if;
  select time_limit_minutes into v_limit from assessment_versions where id = a.assessment_version_id;
  insert into assessment_attempts(application_id, version_id, deadline_at)
  values (p_application, a.assessment_version_id,
          now() + make_interval(mins => ceil(v_limit * (1 + a.time_accommodation_pct / 100.0))::int + 2))
  returning id into v_id;
  perform write_audit('attempt.started', a.org_id, 'attempt', v_id, '{}', null, auth.uid(), 'student');
  return v_id;
end $$;

create function save_response(p_attempt uuid, p_item uuid, p_revision int, p_selected text[], p_text text)
returns table(revision int, saved_at timestamptz)
language plpgsql security definer set search_path = public as $$
declare t assessment_attempts; i assessment_items; v_opt_ids text[]; v_cur int; v_max int;
begin
  select at.* into t from assessment_attempts at join applications a on a.id = at.application_id
   where at.id = p_attempt and a.student_id = auth.uid() for update of at;
  if not found then raise exception 'NOT_FOUND' using errcode = 'P0002'; end if;
  if t.status <> 'in_progress' then raise exception 'INVALID_STATE: attempt is submitted' using errcode = 'P0001'; end if;
  if now() > t.deadline_at then raise exception 'DEADLINE_PASSED' using errcode = 'P0001'; end if;
  select * into i from assessment_items where id = p_item and version_id = t.version_id;
  if not found then raise exception 'NOT_FOUND' using errcode = 'P0002'; end if;

  if i.type in ('single_choice','multi_choice') then
    if p_text is not null then raise exception 'VALIDATION_FAILED: choice item takes options' using errcode = '22023'; end if;
    select coalesce(array_agg(o ->> 'id'), '{}') into v_opt_ids from jsonb_array_elements(coalesce(i.options, '[]')) o;
    if not (coalesce(p_selected, '{}') <@ v_opt_ids) then
      raise exception 'VALIDATION_FAILED: unknown option' using errcode = '22023';
    end if;
    if i.type = 'single_choice' and cardinality(coalesce(p_selected, '{}')) > 1 then
      raise exception 'VALIDATION_FAILED: single choice' using errcode = '22023';
    end if;
  else
    if p_selected is not null then raise exception 'VALIDATION_FAILED: text item takes text' using errcode = '22023'; end if;
    v_max := coalesce(i.max_chars, 2500);
    if char_length(coalesce(p_text, '')) > v_max then
      raise exception 'VALIDATION_FAILED: too long' using errcode = '22023';
    end if;
    if p_text ~ '[\x01-\x08\x0B\x0C\x0E-\x1F\x7F]' then
      raise exception 'VALIDATION_FAILED: control characters' using errcode = '22023';
    end if;
  end if;

  select r.revision into v_cur from item_responses r where r.attempt_id = p_attempt and r.item_id = p_item for update;
  if coalesce(v_cur, 0) <> p_revision then raise exception 'CONFLICT: stale revision' using errcode = 'P0001'; end if;
  insert into item_responses(attempt_id, item_id, selected_option_ids, text_value, revision)
  values (p_attempt, p_item, p_selected, p_text, 1)
  on conflict (attempt_id, item_id) do update
    set selected_option_ids = excluded.selected_option_ids, text_value = excluded.text_value,
        revision = item_responses.revision + 1;
  return query select r.revision, r.updated_at from item_responses r where r.attempt_id = p_attempt and r.item_id = p_item;
end $$;

create function submit_attempt(p_attempt uuid) returns attempt_status
language plpgsql security definer set search_path = public as $$
declare t assessment_attempts; v_org uuid; v_new attempt_status;
begin
  select at.* into t from assessment_attempts at join applications a on a.id = at.application_id
   where at.id = p_attempt and (a.student_id = auth.uid() or auth.uid() is null)  -- null uid = server sweep (anon has no grant)
   for update of at;
  if not found then raise exception 'NOT_FOUND' using errcode = 'P0002'; end if;
  if t.status <> 'in_progress' then return t.status; end if;
  v_new := case when now() > t.deadline_at then 'expired_submitted'::attempt_status else 'submitted'::attempt_status end;
  update assessment_attempts set status = v_new, submitted_at = least(now(), deadline_at) where id = p_attempt;
  select a.org_id into v_org from applications a where a.id = t.application_id;
  perform write_audit('attempt.submitted', v_org, 'attempt', p_attempt, jsonb_build_object('status', v_new));
  return v_new;
end $$;

-- Sweep (API 52): expired in-progress attempts become expired_submitted.
create function expire_attempts() returns int
language plpgsql security definer set search_path = public as $$
declare v int;
begin
  with x as (update assessment_attempts set status = 'expired_submitted', submitted_at = deadline_at
              where status = 'in_progress' and deadline_at < now() returning 1)
  select count(*) into v from x;
  return v;
end $$;

create function grant_application_consents(p_application uuid, p_kinds consent_kind[], p_policy_version text) returns void
language plpgsql security definer set search_path = public as $$
declare k consent_kind;
begin
  if not exists (select 1 from applications where id = p_application and student_id = auth.uid()) then
    raise exception 'NOT_FOUND' using errcode = 'P0002';
  end if;
  foreach k in array p_kinds loop
    if not exists (select 1 from consent_records where user_id = auth.uid() and kind = k and withdrawn_at is null
                     and policy_version = p_policy_version and context ->> 'application_id' = p_application::text) then
      perform grant_consent(k, p_policy_version, jsonb_build_object('application_id', p_application));
    end if;
  end loop;
end $$;

create function submit_application(p_application uuid) returns uuid
language plpgsql security definer set search_path = public as $$
declare a applications; t assessment_attempts; v_missing text[]; v_identity jsonb; v_details jsonb; v_eval uuid;
begin
  select * into a from applications where id = p_application and student_id = auth.uid() for update;
  if not found then raise exception 'NOT_FOUND' using errcode = 'P0002'; end if;
  if a.status <> 'draft' then return a.id; end if;   -- idempotent
  select array_agg(k) into v_missing from unnest(array['terms','privacy','share_with_employer','ai_assisted_evaluation']::consent_kind[]) k
   where not exists (select 1 from consent_records c where c.user_id = auth.uid() and c.kind = k and c.withdrawn_at is null
                       and c.context ->> 'application_id' = p_application::text);
  if v_missing is not null then
    raise exception 'VALIDATION_FAILED: missing consent %', array_to_string(v_missing, ',') using errcode = '22023';
  end if;
  select * into t from assessment_attempts where application_id = p_application;
  if not found or t.status = 'in_progress' then
    if found and now() > t.deadline_at then
      perform submit_attempt(t.id);
    else
      raise exception 'VALIDATION_FAILED: assessment not submitted' using errcode = '22023';
    end if;
  end if;

  select jsonb_build_object(
           'legalName', r.legal_name, 'nameParts', r.name_parts, 'isMononym', r.is_mononym,
           'preferredName', r.preferred_name, 'displayOrder', r.display_order,
           'representations', coalesce((select jsonb_agg(jsonb_build_object('kind', x.kind, 'value', x.value, 'source', x.source)
                                                         order by x.kind)
                                        from identity_representations x where x.user_id = r.user_id and x.status = 'approved'), '[]'))
    into v_identity from identity_records r where r.user_id = auth.uid();
  if v_identity is null then raise exception 'VALIDATION_FAILED: identity missing' using errcode = '22023'; end if;

  select jsonb_build_object(
           'headline', sp.headline, 'summary', sp.summary, 'locationCity', sp.location_city, 'skills', to_jsonb(sp.skills),
           'education', coalesce((select jsonb_agg(jsonb_build_object('institution', e.institution, 'program', e.program,
                                   'degreeLevel', e.degree_level, 'isCurrent', e.is_current) order by e.ord)
                                  from student_education e where e.user_id = sp.user_id), '[]'),
           'experience', coalesce((select jsonb_agg(jsonb_build_object('organization', x.organization, 'roleTitle', x.role_title,
                                   'description', x.description, 'isCurrent', x.is_current) order by x.ord)
                                  from student_experience x where x.user_id = sp.user_id), '[]'),
           'languages', coalesce((select jsonb_agg(jsonb_build_object('languageCode', l.language_code, 'selfLevel', l.self_level,
                                   'certificateName', l.certificate_name, 'certificateLevel', l.certificate_level))
                                  from student_languages l where l.user_id = sp.user_id), '[]'))
    into v_details from student_profiles sp where sp.user_id = auth.uid();

  update applications set status = 'submitted', submitted_at = now(), identity_snapshot = v_identity,
         details_snapshot = coalesce(v_details, '{}') where id = p_application;
  insert into application_status_events(application_id, from_status, to_status, actor_id, actor_role)
  values (p_application, 'draft', 'submitted', auth.uid(), 'student');
  select id into t.id from assessment_attempts where application_id = p_application;
  insert into evaluations(attempt_id, org_id, status) values (t.id, a.org_id, 'queued')
    on conflict do nothing returning id into v_eval;
  perform write_audit('application.submitted', a.org_id, 'application', p_application, '{}', null, auth.uid(), 'student');
  return a.id;
end $$;

create function withdraw_application(p_application uuid, p_note text) returns void
language plpgsql security definer set search_path = public as $$
declare a applications;
begin
  select * into a from applications where id = p_application and student_id = auth.uid() for update;
  if not found then raise exception 'NOT_FOUND' using errcode = 'P0002'; end if;
  if a.status in ('interview_invited','declined','withdrawn') then
    raise exception 'INVALID_STATE: application is final' using errcode = 'P0001';
  end if;
  update applications set status = 'withdrawn' where id = p_application;
  insert into application_status_events(application_id, from_status, to_status, actor_id, actor_role, note)
  values (p_application, a.status, 'withdrawn', auth.uid(), 'student', p_note);
  perform write_audit('application.withdrawn', a.org_id, 'application', p_application, '{}', null, auth.uid(), 'student');
end $$;

create function create_review_request(p_application uuid, p_reason text) returns uuid
language plpgsql security definer set search_path = public as $$
declare a applications; v_id uuid;
begin
  select * into a from applications where id = p_application and student_id = auth.uid();
  if not found then raise exception 'NOT_FOUND' using errcode = 'P0002'; end if;
  if a.status in ('draft','withdrawn') then raise exception 'INVALID_STATE: not submitted' using errcode = 'P0001'; end if;
  if exists (select 1 from review_requests where application_id = p_application and status = 'open') then
    raise exception 'ALREADY_EXISTS: open request' using errcode = '23505';
  end if;
  insert into review_requests(application_id, requested_by, reason) values (p_application, auth.uid(), p_reason)
    returning id into v_id;
  perform write_audit('review_request.created', a.org_id, 'review_request', v_id, '{}', null, auth.uid(), 'student');
  return v_id;
end $$;

-- ===== Employer actions (API 40–43, 53–56) =====
create function application_transition_allowed(p_from application_status, p_to application_status) returns boolean
language sql immutable as $$
  select (p_from, p_to) in (
    ('submitted','under_review'), ('under_review','interview_invited'), ('under_review','info_requested'),
    ('under_review','declined'), ('info_requested','under_review'))
$$;

create function set_application_status(p_application uuid, p_to application_status, p_note text) returns void
language plpgsql security definer set search_path = public as $$
declare a applications;
begin
  select * into a from applications where id = p_application for update;
  if not found or a.status = 'draft' then raise exception 'NOT_FOUND' using errcode = 'P0002'; end if;
  perform assert_org_member(a.org_id);
  if not application_transition_allowed(a.status, p_to) then
    raise exception 'INVALID_STATE: % -> %', a.status, p_to using errcode = 'P0001';
  end if;
  -- FR-REV-08: decisions only after human review of the latest evaluation is complete.
  if a.status = 'under_review' and p_to in ('interview_invited','info_requested','declined') and not exists (
       select 1 from evaluations e join assessment_attempts t on t.id = e.attempt_id
        where t.application_id = p_application and e.human_review_completed_at is not null
          and e.created_at = (select max(e2.created_at) from evaluations e2 where e2.attempt_id = t.id)) then
    raise exception 'INVALID_STATE: human review is not complete' using errcode = 'P0001';
  end if;
  update applications set status = p_to where id = p_application;
  insert into application_status_events(application_id, from_status, to_status, actor_id, actor_role, note)
  values (p_application, a.status, p_to, auth.uid(), 'employer', p_note);
  perform write_audit('application.status_changed', a.org_id, 'application', p_application,
                      jsonb_build_object('from', a.status, 'to', p_to));
end $$;

create function set_time_accommodation(p_application uuid, p_pct smallint) returns void
language plpgsql security definer set search_path = public as $$
declare a applications;
begin
  select * into a from applications where id = p_application for update;
  if not found then raise exception 'NOT_FOUND' using errcode = 'P0002'; end if;
  perform assert_org_member(a.org_id);
  if exists (select 1 from assessment_attempts where application_id = p_application) then
    raise exception 'INVALID_STATE: attempt already started' using errcode = 'P0001';
  end if;
  update applications set time_accommodation_pct = p_pct where id = p_application;
  perform write_audit('application.accommodation_set', a.org_id, 'application', p_application, jsonb_build_object('pct', p_pct));
end $$;

create function eval_for_review(p_eval uuid) returns evaluations
language plpgsql security definer set search_path = public as $$
declare e evaluations;
begin
  select * into e from evaluations where id = p_eval for update;
  if not found then raise exception 'NOT_FOUND' using errcode = 'P0002'; end if;
  perform assert_org_member(e.org_id);
  if e.status not in ('completed','partial') then raise exception 'INVALID_STATE: evaluation not ready' using errcode = 'P0001'; end if;
  if e.human_review_completed_at is not null then
    raise exception 'INVALID_STATE: human review already completed' using errcode = 'P0001';
  end if;
  return e;
end $$;
revoke execute on function eval_for_review from public, anon, authenticated;

create function record_evidence_view(p_eval uuid, p_competency uuid) returns void
language plpgsql security definer set search_path = public as $$
declare e evaluations;
begin
  select * into e from evaluations where id = p_eval;
  if not found then raise exception 'NOT_FOUND' using errcode = 'P0002'; end if;
  perform assert_org_member(e.org_id);
  if not exists (select 1 from competency_results where evaluation_id = p_eval and competency_id = p_competency) then
    raise exception 'NOT_FOUND' using errcode = 'P0002';
  end if;
  insert into review_evidence_views(evaluation_id, competency_id, reviewer_id) values (p_eval, p_competency, auth.uid());
end $$;

create function confirm_criterion(p_eval uuid, p_score uuid, p_reason_code text, p_note text) returns void
language plpgsql security definer set search_path = public as $$
declare e evaluations; s criterion_scores;
begin
  e := eval_for_review(p_eval);
  select * into s from criterion_scores where id = p_score and evaluation_id = p_eval for update;
  if not found then raise exception 'NOT_FOUND' using errcode = 'P0002'; end if;
  if cardinality(s.flags) = 0 or s.superseded_by is not null or s.source = 'human_override' then
    raise exception 'INVALID_STATE: criterion is not flagged' using errcode = 'P0001';
  end if;
  if s.confirmed_at is not null then raise exception 'INVALID_STATE: already confirmed' using errcode = 'P0001'; end if;
  update criterion_scores set confirmed_by = auth.uid(), confirmed_at = now(), confirm_reason_code = p_reason_code,
         confirm_note = p_note where id = p_score;
  perform write_audit('review.criterion_confirmed', e.org_id, 'criterion_score', p_score,
                      jsonb_build_object('reason', p_reason_code));
end $$;

-- Override: inserts a new human_override row and supersedes the original (§16.8). Aggregation is recomputed by
-- the server (deterministic code) via store_competency_results().
create function override_criterion(p_eval uuid, p_score uuid, p_new numeric, p_reason text) returns uuid
language plpgsql security definer set search_path = public as $$
declare e evaluations; s criterion_scores; v_id uuid;
begin
  e := eval_for_review(p_eval);
  select * into s from criterion_scores where id = p_score and evaluation_id = p_eval for update;
  if not found then raise exception 'NOT_FOUND' using errcode = 'P0002'; end if;
  if s.superseded_by is not null then raise exception 'CONFLICT: criterion already overridden' using errcode = 'P0001'; end if;
  if p_new < 0 or p_new > s.max_score then raise exception 'VALIDATION_FAILED: score out of range' using errcode = '22023'; end if;
  insert into criterion_scores(evaluation_id, item_id, criterion_id, source, score, max_score, evidence_quotes,
                               created_by, override_reason)
  values (p_eval, s.item_id, s.criterion_id, 'human_override', p_new, s.max_score, s.evidence_quotes, auth.uid(), p_reason)
  returning id into v_id;
  update criterion_scores set superseded_by = v_id where id = p_score;
  perform write_audit('review.criterion_overridden', e.org_id, 'criterion_score', p_score,
                      jsonb_build_object('from', s.score, 'to', p_new));
  return v_id;
end $$;

create function record_competency_review(p_eval uuid, p_competency uuid, p_outcome text, p_note text) returns void
language plpgsql security definer set search_path = public as $$
declare e evaluations; v_viewed timestamptz;
begin
  e := eval_for_review(p_eval);
  select max(viewed_at) into v_viewed from review_evidence_views
   where evaluation_id = p_eval and competency_id = p_competency and reviewer_id = auth.uid();
  if v_viewed is null then raise exception 'INVALID_STATE: EVIDENCE_NOT_VIEWED' using errcode = 'P0001'; end if;
  if p_outcome = 'adjusted' and not exists (
       select 1 from criterion_scores s join assessment_items i on i.id = s.item_id
        where s.evaluation_id = p_eval and s.source = 'human_override' and i.competency_id = p_competency) then
    raise exception 'VALIDATION_FAILED: adjusted requires an override in this competency' using errcode = '22023';
  end if;
  insert into competency_reviews(evaluation_id, competency_id, reviewer_id, outcome, note, evidence_viewed_at)
  values (p_eval, p_competency, auth.uid(), p_outcome, p_note, v_viewed)
  on conflict (evaluation_id, competency_id) do update
    set reviewer_id = excluded.reviewer_id, outcome = excluded.outcome, note = excluded.note,
        evidence_viewed_at = excluded.evidence_viewed_at, reviewed_at = now();
  perform write_audit('review.competency_reviewed', e.org_id, 'evaluation', p_eval,
                      jsonb_build_object('competency', p_competency, 'outcome', p_outcome));
end $$;

-- Remaining work before completion (FR-REV-10). Used by complete_human_review and by the API for 422 details.
create function review_remaining(p_eval uuid)
returns table(unreviewed_competencies uuid[], unresolved_criteria uuid[])
language sql stable security definer set search_path = public as $$
  select
    coalesce((select array_agg(cr.competency_id) from competency_results cr
               where cr.evaluation_id = p_eval
                 and not exists (select 1 from competency_reviews r where r.evaluation_id = p_eval and r.competency_id = cr.competency_id)), '{}'),
    coalesce((select array_agg(s.id) from criterion_scores s
               where s.evaluation_id = p_eval and cardinality(s.flags) > 0 and s.superseded_by is null
                 and s.source <> 'human_override' and s.confirmed_at is null), '{}')
  where is_org_member(evaluation_org(p_eval)) or auth.uid() is null;  -- auth.uid() null = server (service key)
$$;

create function complete_human_review(p_eval uuid, p_attested boolean, p_summary text) returns void
language plpgsql security definer set search_path = public as $$
declare e evaluations; v_comp uuid[]; v_crit uuid[];
begin
  select * into e from evaluations where id = p_eval;
  if not found then raise exception 'NOT_FOUND' using errcode = 'P0002'; end if;
  perform assert_org_member(e.org_id);
  if e.human_review_completed_at is not null then return; end if;   -- idempotent
  e := eval_for_review(p_eval);
  if not coalesce(p_attested, false) then raise exception 'VALIDATION_FAILED: attestation required' using errcode = '22023'; end if;
  select unreviewed_competencies, unresolved_criteria into v_comp, v_crit from review_remaining(p_eval);
  if cardinality(v_comp) > 0 or cardinality(v_crit) > 0 then
    raise exception 'VALIDATION_FAILED: remaining work (% competencies, % criteria)', cardinality(v_comp), cardinality(v_crit)
      using errcode = '22023';
  end if;
  update evaluations set human_review_completed_at = now(), human_review_completed_by = auth.uid(),
         human_review_attested = true, human_review_summary = p_summary where id = p_eval;
  perform write_audit('review.completed', e.org_id, 'evaluation', p_eval, '{}');
end $$;

create function resolve_review_request(p_request uuid, p_note text) returns void
language plpgsql security definer set search_path = public as $$
declare r review_requests; v_org uuid;
begin
  select * into r from review_requests where id = p_request for update;
  if not found then raise exception 'NOT_FOUND' using errcode = 'P0002'; end if;
  select org_id into v_org from applications where id = r.application_id;
  perform assert_org_member(v_org);
  if r.status <> 'open' then raise exception 'INVALID_STATE: already resolved' using errcode = 'P0001'; end if;
  update review_requests set status = 'resolved', resolved_by = auth.uid(), resolution_note = p_note, resolved_at = now()
   where id = p_request;
  perform write_audit('review_request.resolved', v_org, 'review_request', p_request, '{}');
end $$;

-- ===== Server-side writers for validated AI output (service_role only) =====
-- Job analysis result → new draft requirement set (atomic, §22.8).
create function store_analysis(p_opportunity uuid, p_operation uuid, p_summary jsonb, p_requirements jsonb, p_competencies jsonb)
returns uuid language plpgsql security definer set search_path = public as $$
declare o opportunities; v_set uuid; v_ver int; r jsonb; c jsonb; v_map jsonb := '{}'; v_id uuid; v_ord int := 0;
begin
  select * into o from opportunities where id = p_opportunity for update;
  if not found then raise exception 'NOT_FOUND' using errcode = 'P0002'; end if;
  if o.status not in ('draft','requirements_review') then
    raise exception 'INVALID_STATE: analysis not allowed in %', o.status using errcode = 'P0001';
  end if;
  update opportunities set current_requirement_set_id = null where id = p_opportunity;
  delete from requirement_sets where opportunity_id = p_opportunity and status = 'draft';
  select coalesce(max(version), 0) + 1 into v_ver from requirement_sets where opportunity_id = p_opportunity;
  insert into requirement_sets(opportunity_id, org_id, version, source_operation_id, analysis_summary)
  values (p_opportunity, o.org_id, v_ver, p_operation, p_summary) returning id into v_set;

  for r in select * from jsonb_array_elements(p_requirements) loop
    v_ord := v_ord + 1;
    insert into requirements(set_id, ord, original_text, source_span, category, ai_classification, ai_flags,
                             ai_rationale, ai_confidence, ai_suggested_method, clarification_question, origin)
    values (v_set, v_ord, r ->> 'originalText',
            case when r ? 'spanStart' and r ->> 'spanStart' is not null
                 then int4range((r ->> 'spanStart')::int, (r ->> 'spanEnd')::int) end,
            (r ->> 'category')::req_category, (r ->> 'classification')::req_classification,
            array(select jsonb_array_elements_text(coalesce(r -> 'flags', '[]'))),
            r -> 'rationale', (r ->> 'confidence')::confidence_level,
            nullif(r -> 'suggestedAssessmentMethod', 'null'::jsonb), nullif(r -> 'clarificationQuestion', 'null'::jsonb),
            coalesce(r ->> 'origin', 'ai'))
    returning id into v_id;
    v_map := v_map || jsonb_build_object(r ->> 'id', v_id);
  end loop;

  for c in select * from jsonb_array_elements(p_competencies) loop
    insert into competencies(set_id, key, name, type, description, indicators, is_essential, weight,
                             required_language, derived_from_requirement_ids)
    values (v_set, c ->> 'key', c -> 'name', (c ->> 'type')::competency_type, c -> 'description',
            coalesce(c -> 'indicators', '[]'), (c ->> 'suggestedEssential')::boolean, (c ->> 'suggestedWeight')::smallint,
            case when c ->> 'type' in ('language','communication') then c ->> 'requiredLanguage' end,
            array(select (v_map ->> x)::uuid from jsonb_array_elements_text(coalesce(c -> 'derivedFromRequirementIds', '[]')) x
                   where v_map ? x));
  end loop;

  update opportunities set current_requirement_set_id = v_set, status = 'requirements_review' where id = p_opportunity;
  perform write_audit('analysis.stored', o.org_id, 'requirement_set', v_set,
                      jsonb_build_object('operation', p_operation, 'version', v_ver), null, null, 'system');
  return v_set;
end $$;

-- Assessment draft (generated or template) → new draft version (atomic). Payload = AssessmentDraftOutput shape.
create function store_assessment_draft(p_opportunity uuid, p_operation uuid, p_payload jsonb, p_time_limit int)
returns uuid language plpgsql security definer set search_path = public as $$
declare o opportunities; v_set uuid; v_ver int; v_id uuid; s jsonb; i jsonb; rc jsonb; v_sec uuid; v_item uuid;
        v_sord int := 0; v_iord int; v_comp uuid;
begin
  select * into o from opportunities where id = p_opportunity for update;
  if not found then raise exception 'NOT_FOUND' using errcode = 'P0002'; end if;
  if o.status not in ('requirements_approved','assessment_draft','published') then
    raise exception 'INVALID_STATE: generation not allowed in %', o.status using errcode = 'P0001';
  end if;
  select id into v_set from requirement_sets where opportunity_id = p_opportunity and status = 'approved';
  if v_set is null then raise exception 'INVALID_STATE: no approved requirement set' using errcode = 'P0001'; end if;
  delete from assessment_versions where opportunity_id = p_opportunity and status = 'draft';
  select coalesce(max(version), 0) + 1 into v_ver from assessment_versions where opportunity_id = p_opportunity;
  insert into assessment_versions(opportunity_id, org_id, requirement_set_id, version, time_limit_minutes, instructions,
                                  permitted_resources, language_accommodations, generated_by_operation_id)
  values (p_opportunity, o.org_id, v_set, v_ver, greatest(10, least(120, p_time_limit)), p_payload -> 'instructions',
          p_payload -> 'permittedResources', p_payload -> 'languageAccommodations', p_operation)
  returning id into v_id;

  for s in select * from jsonb_array_elements(p_payload -> 'sections') loop
    v_sord := v_sord + 1; v_iord := 0;
    insert into assessment_sections(version_id, ord, title, stimulus, stimulus_kind)
    values (v_id, v_sord, s -> 'title', nullif(s -> 'stimulus', 'null'::jsonb), coalesce(s ->> 'stimulusKind', 'none'))
    returning id into v_sec;
    for i in select * from jsonb_array_elements(s -> 'items') loop
      v_iord := v_iord + 1;
      select id into v_comp from competencies where set_id = v_set and key = i ->> 'competencyKey';
      if v_comp is null then
        raise exception 'VALIDATION_FAILED: unknown competency %', i ->> 'competencyKey' using errcode = '22023';
      end if;
      insert into assessment_items(version_id, section_id, ord, competency_id, type, prompt, options,
                                   response_language_policy, max_chars, points)
      values (v_id, v_sec, v_iord, v_comp, (i ->> 'type')::item_type, i -> 'prompt', nullif(i -> 'options', 'null'::jsonb),
              coalesce(i ->> 'responseLanguagePolicy', 'any'), (i ->> 'maxChars')::smallint,
              coalesce((i ->> 'points')::smallint, 3))
      returning id into v_item;
      if i ->> 'type' in ('single_choice','multi_choice') then
        insert into assessment_item_keys(item_id, correct_option_ids, explanation)
        values (v_item, array(select jsonb_array_elements_text(coalesce(i -> 'correctOptionIds', '[]'))),
                nullif(i -> 'keyExplanation', 'null'::jsonb));
      else
        for rc in select * from jsonb_array_elements(coalesce(nullif(i -> 'rubric', 'null'::jsonb), '[]')) loop
          insert into rubric_criteria(item_id, key, description, levels)
          values (v_item, rc ->> 'key', rc -> 'description', rc -> 'levels');
        end loop;
      end if;
    end loop;
  end loop;

  update opportunities set status = 'assessment_draft' where id = p_opportunity and status = 'requirements_approved';
  perform write_audit('assessment.draft_stored', o.org_id, 'assessment_version', v_id,
                      jsonb_build_object('operation', p_operation, 'version', v_ver), null, null, 'system');
  return v_id;
end $$;

-- Evaluation results (atomic). p_scores: [{itemId, criterionId|null, source, score, maxScore, runScores, evidenceQuotes,
-- rationale, flags}]; p_results: [{competencyId, level, confidence, scoreRatio, itemsAssessed, hasOverride}]
create function store_evaluation(p_eval uuid, p_status eval_status, p_needs_review boolean, p_reasons text[],
                                 p_prompt_version text, p_model text, p_scores jsonb, p_results jsonb)
returns void language plpgsql security definer set search_path = public as $$
declare e evaluations; x jsonb;
begin
  select * into e from evaluations where id = p_eval for update;
  if not found then raise exception 'NOT_FOUND' using errcode = 'P0002'; end if;
  if e.status not in ('queued','running') then raise exception 'INVALID_STATE: evaluation finished' using errcode = 'P0001'; end if;
  delete from competency_results where evaluation_id = p_eval;
  delete from criterion_scores where evaluation_id = p_eval;
  for x in select * from jsonb_array_elements(p_scores) loop
    insert into criterion_scores(evaluation_id, item_id, criterion_id, source, score, max_score, run_scores,
                                 evidence_quotes, rationale, flags)
    values (p_eval, (x ->> 'itemId')::uuid, (x ->> 'criterionId')::uuid, (x ->> 'source')::score_source,
            (x ->> 'score')::numeric, (x ->> 'maxScore')::numeric,
            case when x -> 'runScores' is null or x -> 'runScores' = 'null'::jsonb then null
                 else array(select jsonb_array_elements_text(x -> 'runScores')::numeric) end,
            coalesce(x -> 'evidenceQuotes', '[]'), nullif(x -> 'rationale', 'null'::jsonb),
            array(select jsonb_array_elements_text(coalesce(x -> 'flags', '[]'))));
  end loop;
  perform store_competency_results(p_eval, p_results);
  update evaluations set status = p_status, needs_human_review = p_needs_review, review_reasons = p_reasons,
         prompt_version = p_prompt_version, model = p_model, completed_at = now() where id = p_eval;
  perform write_audit('evaluation.stored', e.org_id, 'evaluation', p_eval,
                      jsonb_build_object('status', p_status), null, null, 'system');
end $$;

create function store_competency_results(p_eval uuid, p_results jsonb) returns void
language plpgsql security definer set search_path = public as $$
declare x jsonb;
begin
  if (select human_review_completed_at from evaluations where id = p_eval) is not null then
    raise exception 'INVALID_STATE: review completed' using errcode = 'P0001';
  end if;
  delete from competency_results where evaluation_id = p_eval;
  for x in select * from jsonb_array_elements(p_results) loop
    insert into competency_results(evaluation_id, competency_id, level, confidence, score_ratio, items_assessed, has_override)
    values (p_eval, (x ->> 'competencyId')::uuid, (x ->> 'level')::competency_level, (x ->> 'confidence')::confidence_level,
            (x ->> 'scoreRatio')::numeric, (x ->> 'itemsAssessed')::smallint, coalesce((x ->> 'hasOverride')::boolean, false));
  end loop;
end $$;

create function mark_evaluation(p_eval uuid, p_status eval_status, p_reasons text[]) returns void
language sql security definer set search_path = public as $$
  update evaluations set status = p_status,
         review_reasons = case when p_reasons is null then review_reasons else p_reasons end,
         needs_human_review = needs_human_review or cardinality(coalesce(p_reasons, '{}')) > 0,
         completed_at = case when p_status in ('completed','partial','failed') then now() else completed_at end
   where id = p_eval;
$$;

-- ===== Grants =====
revoke execute on function approve_requirement_set, publish_assessment_version, start_application,
  update_application_draft, start_attempt, save_response, submit_attempt, grant_application_consents,
  submit_application, withdraw_application, create_review_request, set_application_status, set_time_accommodation,
  record_evidence_view, confirm_criterion, override_criterion, record_competency_review, review_remaining,
  complete_human_review, resolve_review_request, expire_attempts, store_analysis, store_assessment_draft,
  store_evaluation, store_competency_results, mark_evaluation, application_transition_allowed, requirement_is_flagged
  from public, anon;
grant execute on function approve_requirement_set, publish_assessment_version, start_application,
  update_application_draft, start_attempt, save_response, submit_attempt, grant_application_consents,
  submit_application, withdraw_application, create_review_request, set_application_status, set_time_accommodation,
  record_evidence_view, confirm_criterion, override_criterion, record_competency_review, review_remaining,
  complete_human_review, resolve_review_request, application_transition_allowed, requirement_is_flagged
  to authenticated, service_role;
grant execute on function expire_attempts, store_analysis, store_assessment_draft, store_evaluation,
  store_competency_results, mark_evaluation to service_role;
revoke execute on function store_analysis, store_assessment_draft, store_evaluation, store_competency_results,
  mark_evaluation, expire_attempts from authenticated;
