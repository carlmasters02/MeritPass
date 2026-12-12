-- MeritPass migration 0005 — demo reset (FR-ADM-02, §35.2, §35.4). Service-role only; called by API 51 after
-- requireAdmin() and NEXT_PUBLIC_DEMO_MODE checks. Deletes ONLY demo data (is_demo) and rebuilds the synthetic demo
-- through the real workflow functions, acting as each seeded user (auth.uid() via request.jwt.claims).
-- The password arrives as a parameter from the server environment; it is never stored in the repository.

create or replace function demo_act_as(p_uid uuid) returns void language sql as $$
  select set_config('request.jwt.claims', case when p_uid is null then '' else
    json_build_object('sub', p_uid, 'role', 'authenticated')::text end, true);
$$;
revoke execute on function demo_act_as from public, anon, authenticated;

create or replace function demo_reset(p_password text, p_payload jsonb) returns jsonb
language plpgsql security definer set search_path = public, extensions as $$
declare
  u jsonb; o jsonb; op jsonb; a jsonb; r jsonb; d jsonb;
  v_uid uuid; v_org uuid; v_opp uuid; v_set uuid; v_ver uuid; v_app uuid; v_att uuid; v_item uuid;
  v_orgs jsonb := '{}'; v_users jsonb := '{}'; v_opps jsonb := '{}'; v_evals uuid[] := '{}';
  v_hash text;
begin
  if p_password is null or char_length(p_password) < 12 then
    raise exception 'VALIDATION_FAILED: demo password must be at least 12 characters' using errcode = '22023';
  end if;
  perform set_config('meritpass.allow_purge', 'on', true);

  -- 1) Purge previous demo data (orgs cascade to opportunities, applications, evaluations …).
  delete from applications where org_id in (select id from organizations where is_demo);  -- attempts/evaluations first
  delete from organizations where is_demo;
  delete from auth.users where id in (select id from profiles where is_demo);
  delete from auth.users where email in (select x ->> 'email' from jsonb_array_elements(p_payload -> 'users') x);

  -- 2) Users (email/password, confirmed). handle_new_user() creates profiles; is_demo applies because we run as postgres.
  for u in select * from jsonb_array_elements(p_payload -> 'users') loop
    v_uid := (u ->> 'id')::uuid;
    insert into auth.users (id, instance_id, aud, role, email, encrypted_password, email_confirmed_at,
                            raw_app_meta_data, raw_user_meta_data, created_at, updated_at,
                            confirmation_token, recovery_token, email_change_token_new, email_change)
    values (v_uid, '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', u ->> 'email',
            crypt(p_password, gen_salt('bf')), now(), '{"provider":"email","providers":["email"]}',
            jsonb_build_object('account_type', u ->> 'type', 'locale', coalesce(u ->> 'locale', 'en'), 'is_demo', true),
            now(), now(), '', '', '', '');
    insert into auth.identities (id, user_id, provider_id, provider, identity_data, last_sign_in_at, created_at, updated_at)
    values (gen_random_uuid(), v_uid, v_uid::text, 'email',
            jsonb_build_object('sub', v_uid::text, 'email', u ->> 'email', 'email_verified', true), now(), now(), now());
    update profiles set display_name = u ->> 'displayName', is_demo = true where id = v_uid;
    v_users := v_users || jsonb_build_object(u ->> 'key', v_uid);
  end loop;

  -- 3) Organizations (created by their owner through create_organization).
  for o in select * from jsonb_array_elements(p_payload -> 'orgs') loop
    perform demo_act_as((v_users ->> (o ->> 'owner'))::uuid);
    v_org := create_organization(o ->> 'name', o ->> 'nameJa', o ->> 'website');
    perform demo_act_as(null);
    update organizations set is_demo = true, industry = o ->> 'industry', size_band = o ->> 'sizeBand',
           description = o ->> 'description' where id = v_org;
    v_orgs := v_orgs || jsonb_build_object(o ->> 'key', v_org);
  end loop;

  -- 4) Opportunities with optional stored analysis, decisions, approval, assessment, publish, share link.
  for op in select * from jsonb_array_elements(p_payload -> 'opportunities') loop
    v_org := (v_orgs ->> (op ->> 'org'))::uuid;
    v_uid := (select user_id from organization_members where org_id = v_org and role = 'owner');
    insert into opportunities(org_id, title, employment_type, role_family, location_text, work_style, compensation_text,
                              conditions_text, description_raw, created_by)
    values (v_org, op ->> 'title', op ->> 'employmentType', op ->> 'roleFamily', op ->> 'locationText', op ->> 'workStyle',
            op ->> 'compensationText', op ->> 'conditionsText', op ->> 'descriptionRaw', v_uid)
    returning id into v_opp;
    v_opps := v_opps || jsonb_build_object(op ->> 'key', v_opp);
    if op ? 'analysis' then
      v_set := store_analysis(v_opp, null, op -> 'analysis' -> 'summary', op -> 'analysis' -> 'requirements',
                              op -> 'analysis' -> 'competencies');
      for d in select * from jsonb_array_elements(coalesce(op -> 'decisions', '[]')) loop
        update requirements set employer_decision = (d ->> 'decision')::req_decision, employer_note = d ->> 'note'
         where set_id = v_set and ord = (d ->> 'ord')::int;
      end loop;
      if coalesce((op ->> 'approve')::boolean, false) then
        perform demo_act_as(v_uid);
        perform approve_requirement_set(v_set);
        perform demo_act_as(null);
      end if;
    end if;
    if op ? 'assessment' then
      v_ver := store_assessment_draft(v_opp, null, op -> 'assessment', (op ->> 'timeLimit')::int);
      if coalesce((op ->> 'publish')::boolean, false) then
        perform demo_act_as(v_uid);
        perform publish_assessment_version(v_ver, 'demo-seed');
        perform demo_act_as(null);
      end if;
    end if;
    if op ? 'shareCodeHash' then
      insert into share_links(opportunity_id, org_id, code_hash, code_hint, created_by)
      values (v_opp, v_org, op ->> 'shareCodeHash', op ->> 'shareCodeHint', v_uid);
    end if;
  end loop;

  -- 5) Applications: identity, consents, attempt with responses, submit (evaluations are queued, run by the server).
  for a in select * from jsonb_array_elements(coalesce(p_payload -> 'applications', '[]')) loop
    v_uid := (v_users ->> (a ->> 'student'))::uuid;
    insert into identity_records(user_id, legal_name, legal_name_key, name_parts, is_mononym, preferred_name)
    values (v_uid, a -> 'identity' ->> 'legalName', a -> 'identity' ->> 'legalNameKey', coalesce(a -> 'identity' -> 'nameParts', '[]'),
            coalesce((a -> 'identity' ->> 'isMononym')::boolean, false), a -> 'identity' ->> 'preferredName')
    on conflict (user_id) do nothing;
    for r in select * from jsonb_array_elements(coalesce(a -> 'representations', '[]')) loop
      insert into identity_representations(user_id, kind, value, source, status, approved_at)
      values (v_uid, (r ->> 'kind')::rep_kind, r ->> 'value', (r ->> 'source')::rep_source, 'approved', now())
      on conflict do nothing;
    end loop;
    update student_profiles set headline = a -> 'profile' ->> 'headline', skills = array(select jsonb_array_elements_text(coalesce(a -> 'profile' -> 'skills', '[]')))
     where user_id = v_uid;
    v_hash := (select op2 ->> 'shareCodeHash' from jsonb_array_elements(p_payload -> 'opportunities') op2 where op2 ->> 'key' = a ->> 'opportunity');
    perform demo_act_as(v_uid);
    select application_id into v_app from start_application(v_hash);
    perform update_application_draft(v_app, a ->> 'motivation');
    v_att := start_attempt(v_app);
    for r in select * from jsonb_array_elements(a -> 'responses') loop
      select i.id into v_item from assessment_items i join assessment_sections s on s.id = i.section_id
       join assessment_attempts t on t.version_id = i.version_id
       where t.id = v_att and s.ord = (r ->> 's')::int and i.ord = (r ->> 'i')::int;
      if v_item is not null then
        perform save_response(v_att, v_item, 0,
          case when r ? 'selected' then array(select jsonb_array_elements_text(r -> 'selected')) end, r ->> 'text');
      end if;
    end loop;
    perform submit_attempt(v_att);
    perform grant_application_consents(v_app, array['terms','privacy','share_with_employer','ai_assisted_evaluation']::consent_kind[], '2026-12');
    perform submit_application(v_app);
    perform demo_act_as(null);
    v_evals := v_evals || (select e.id from evaluations e where e.attempt_id = v_att);
  end loop;

  perform write_audit('demo.reset', null, null, null, jsonb_build_object('seedVersion', p_payload ->> 'seedVersion'), null, null, 'system');
  return jsonb_build_object('users', v_users, 'orgs', v_orgs, 'opportunities', v_opps, 'evaluations', to_jsonb(v_evals),
                            'seedVersion', p_payload ->> 'seedVersion');
end $$;
revoke execute on function demo_reset from public, anon, authenticated;
grant execute on function demo_reset to service_role;
