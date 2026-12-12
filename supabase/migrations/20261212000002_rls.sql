-- MeritPass migration 0002 — RLS helpers and policies (§16.5, §16.6, SEC-11, SEC-13)
-- Principle: every table has RLS enabled AND forced. Policies target `authenticated` only; `anon` gets nothing
-- (public opportunity data is served by the server through an allow-listed DTO, SEC-24).
-- State-changing writes on applications/attempts/evaluations/reviews go through SECURITY DEFINER functions
-- (migration 0003+), so those tables have no INSERT/UPDATE/DELETE policies for clients.

-- ===== Helpers =====
create function is_org_member(p_org uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from organization_members m
                 join profiles p on p.id = m.user_id
                 where m.org_id = p_org and m.user_id = auth.uid() and p.deactivated_at is null);
$$;

create function is_org_owner(p_org uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from organization_members m
                 join profiles p on p.id = m.user_id
                 where m.org_id = p_org and m.user_id = auth.uid() and m.role = 'owner'
                   and p.deactivated_at is null);
$$;

create function is_admin() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from profiles p where p.id = auth.uid()
                 and p.account_type = 'admin' and p.deactivated_at is null);
$$;

create function is_student() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from profiles p where p.id = auth.uid()
                 and p.account_type = 'student' and p.deactivated_at is null);
$$;

-- Org of an evaluation, via attempt → application (used by child tables of evaluations).
create function evaluation_org(p_eval uuid) returns uuid
language sql stable security definer set search_path = public as $$
  select org_id from evaluations where id = p_eval;
$$;

-- Student may read an evaluation only after human review is complete (D-05, FR-RES-01).
create function evaluation_released_to_me(p_eval uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from evaluations e
                 join assessment_attempts t on t.id = e.attempt_id
                 join applications a on a.id = t.application_id
                 where e.id = p_eval and e.human_review_completed_at is not null
                   and a.student_id = auth.uid());
$$;

create function version_org(p_version uuid) returns uuid
language sql stable security definer set search_path = public as $$
  select org_id from assessment_versions where id = p_version;
$$;

create function set_org(p_set uuid) returns uuid
language sql stable security definer set search_path = public as $$
  select org_id from requirement_sets where id = p_set;
$$;

create function item_org(p_item uuid) returns uuid
language sql stable security definer set search_path = public as $$
  select v.org_id from assessment_items i join assessment_versions v on v.id = i.version_id where i.id = p_item;
$$;

revoke execute on function is_org_member(uuid), is_org_owner(uuid), is_admin(), is_student(),
  evaluation_org(uuid), evaluation_released_to_me(uuid), version_org(uuid), set_org(uuid), item_org(uuid)
  from public, anon;
grant execute on function is_org_member(uuid), is_org_owner(uuid), is_admin(), is_student(),
  evaluation_org(uuid), evaluation_released_to_me(uuid), version_org(uuid), set_org(uuid), item_org(uuid)
  to authenticated, service_role;

-- ===== Enable + force RLS everywhere (SEC-11) =====
do $$
declare t record;
begin
  for t in select tablename from pg_tables where schemaname = 'public' loop
    execute format('alter table public.%I enable row level security', t.tablename);
    execute format('alter table public.%I force row level security', t.tablename);
  end loop;
end $$;

-- anon has no business with any table directly.
revoke all on all tables in schema public from anon;
alter default privileges in schema public revoke all on tables from anon;

-- ===== profiles =====
create policy profiles_self_select on profiles for select to authenticated using (id = (select auth.uid()));
create policy profiles_admin_select on profiles for select to authenticated using (is_admin());
-- Users may update only their own row; protected columns are guarded by trigger (0003).
create policy profiles_self_update on profiles for update to authenticated
  using (id = (select auth.uid())) with check (id = (select auth.uid()));

-- ===== student profile tables (student CRUD own; employers see snapshots only) =====
create policy sp_own on student_profiles for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()) and is_student());

create policy se_own on student_education for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()) and is_student());
create policy sx_own on student_experience for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()) and is_student());
create policy sl_own on student_languages for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()) and is_student());

-- ===== identity (owner only; never admin, never employer) =====
create policy ir_own on identity_records for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()) and is_student());
create policy irep_own on identity_representations for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()) and is_student());

-- ===== organizations =====
create policy org_member_select on organizations for select to authenticated using (is_org_member(id));
create policy org_admin_select on organizations for select to authenticated using (is_admin());
create policy org_owner_update on organizations for update to authenticated
  using (is_org_owner(id)) with check (is_org_owner(id));
-- INSERT only through create_organization() (0003).

create policy om_member_select on organization_members for select to authenticated using (is_org_member(org_id));
create policy om_admin_select on organization_members for select to authenticated using (is_admin());

-- ===== opportunities & requirements (members CRUD; state rules by trigger/functions) =====
create policy opp_member_select on opportunities for select to authenticated using (is_org_member(org_id));
create policy opp_admin_select on opportunities for select to authenticated using (is_admin());
create policy opp_member_insert on opportunities for insert to authenticated
  with check (is_org_member(org_id) and created_by = (select auth.uid()) and status = 'draft');
create policy opp_member_update on opportunities for update to authenticated
  using (is_org_member(org_id)) with check (is_org_member(org_id));
create policy opp_member_delete on opportunities for delete to authenticated
  using (is_org_member(org_id) and status = 'draft');

create policy rs_member_all on requirement_sets for all to authenticated
  using (is_org_member(org_id)) with check (is_org_member(org_id));
create policy rs_admin_select on requirement_sets for select to authenticated using (is_admin());

create policy req_member_all on requirements for all to authenticated
  using (is_org_member(set_org(set_id))) with check (is_org_member(set_org(set_id)));
create policy req_admin_select on requirements for select to authenticated using (is_admin());

create policy comp_member_all on competencies for all to authenticated
  using (is_org_member(set_org(set_id))) with check (is_org_member(set_org(set_id)));
create policy comp_admin_select on competencies for select to authenticated using (is_admin());

-- ===== assessments (students: no policy — served by the attempt API after server checks) =====
create policy av_member_all on assessment_versions for all to authenticated
  using (is_org_member(org_id)) with check (is_org_member(org_id));
create policy av_admin_select on assessment_versions for select to authenticated using (is_admin());

create policy as_member_all on assessment_sections for all to authenticated
  using (is_org_member(version_org(version_id))) with check (is_org_member(version_org(version_id)));
create policy as_admin_select on assessment_sections for select to authenticated using (is_admin());

create policy ai_member_all on assessment_items for all to authenticated
  using (is_org_member(version_org(version_id))) with check (is_org_member(version_org(version_id)));
create policy ai_admin_select on assessment_items for select to authenticated using (is_admin());

-- Keys and rubrics: never readable by students (no student policy exists).
create policy keys_member_all on assessment_item_keys for all to authenticated
  using (is_org_member(item_org(item_id))) with check (is_org_member(item_org(item_id)));
create policy keys_admin_select on assessment_item_keys for select to authenticated using (is_admin());

create policy rc_member_all on rubric_criteria for all to authenticated
  using (is_org_member(item_org(item_id))) with check (is_org_member(item_org(item_id)));
create policy rc_admin_select on rubric_criteria for select to authenticated using (is_admin());

-- ===== share links (members; code verified server-side) =====
create policy sl_member_select on share_links for select to authenticated using (is_org_member(org_id));
create policy sl_member_insert on share_links for insert to authenticated
  with check (is_org_member(org_id) and created_by = (select auth.uid()));
create policy sl_member_update on share_links for update to authenticated
  using (is_org_member(org_id)) with check (is_org_member(org_id));
create policy sl_admin_select on share_links for select to authenticated using (is_admin());

-- ===== applications (writes via definer functions only) =====
create policy app_student_select on applications for select to authenticated
  using (student_id = (select auth.uid()));
create policy app_employer_select on applications for select to authenticated
  using (is_org_member(org_id) and status <> 'draft');
create policy app_admin_select on applications for select to authenticated using (is_admin());

create policy ase_student_select on application_status_events for select to authenticated
  using (exists (select 1 from applications a where a.id = application_id and a.student_id = (select auth.uid())));
create policy ase_employer_select on application_status_events for select to authenticated
  using (exists (select 1 from applications a where a.id = application_id
                 and is_org_member(a.org_id) and a.status <> 'draft'));
create policy ase_admin_select on application_status_events for select to authenticated using (is_admin());

create policy att_student_select on assessment_attempts for select to authenticated
  using (exists (select 1 from applications a where a.id = application_id and a.student_id = (select auth.uid())));
create policy att_employer_select on assessment_attempts for select to authenticated
  using (exists (select 1 from applications a where a.id = application_id
                 and is_org_member(a.org_id) and a.status <> 'draft'));
create policy att_admin_select on assessment_attempts for select to authenticated using (is_admin());

create policy ir_student_select on item_responses for select to authenticated
  using (exists (select 1 from assessment_attempts t join applications a on a.id = t.application_id
                 where t.id = attempt_id and a.student_id = (select auth.uid())));
create policy ir_employer_select on item_responses for select to authenticated
  using (exists (select 1 from assessment_attempts t join applications a on a.id = t.application_id
                 where t.id = attempt_id and is_org_member(a.org_id) and a.status <> 'draft'));
create policy ir_admin_select on item_responses for select to authenticated using (is_admin());

-- ===== evaluation (students only after human review completion — D-05) =====
create policy eval_employer_select on evaluations for select to authenticated using (is_org_member(org_id));
create policy eval_student_select on evaluations for select to authenticated using (evaluation_released_to_me(id));
create policy eval_admin_select on evaluations for select to authenticated using (is_admin());

create policy cs_employer_select on criterion_scores for select to authenticated
  using (is_org_member(evaluation_org(evaluation_id)));
create policy cs_student_select on criterion_scores for select to authenticated
  using (evaluation_released_to_me(evaluation_id));
create policy cs_admin_select on criterion_scores for select to authenticated using (is_admin());

create policy cr_employer_select on competency_results for select to authenticated
  using (is_org_member(evaluation_org(evaluation_id)));
create policy cr_student_select on competency_results for select to authenticated
  using (evaluation_released_to_me(evaluation_id));
create policy cr_admin_select on competency_results for select to authenticated using (is_admin());

create policy rev_view_employer_select on review_evidence_views for select to authenticated
  using (is_org_member(evaluation_org(evaluation_id)));
create policy rev_view_admin_select on review_evidence_views for select to authenticated using (is_admin());

create policy crev_employer_select on competency_reviews for select to authenticated
  using (is_org_member(evaluation_org(evaluation_id)));
create policy crev_admin_select on competency_reviews for select to authenticated using (is_admin());

create policy rr_student_select on review_requests for select to authenticated
  using (exists (select 1 from applications a where a.id = application_id and a.student_id = (select auth.uid())));
create policy rr_employer_select on review_requests for select to authenticated
  using (exists (select 1 from applications a where a.id = application_id and is_org_member(a.org_id)));
create policy rr_admin_select on review_requests for select to authenticated using (is_admin());

-- ===== AI operations: employers read own org's metadata; `output` is never client-readable =====
create policy aiop_member_select on ai_operations for select to authenticated using (is_org_member(org_id));
create policy aiop_actor_select on ai_operations for select to authenticated using (actor_id = (select auth.uid()));
create policy aiop_admin_select on ai_operations for select to authenticated using (is_admin());
revoke select on ai_operations from authenticated;
grant select (id, kind, status, stage, org_id, actor_id, subject_type, subject_id, provider, model, prompt_id,
              prompt_version, exemplar_set_id, attempt_count, input_tokens, output_tokens, cost_usd_micros,
              latency_ms, error_code, is_mock, correlation_id, created_at, started_at, finished_at)
  on ai_operations to authenticated;
revoke insert, update, delete on ai_operations from authenticated;

-- ===== platform tables =====
create policy dv_admin_select on dataset_versions for select to authenticated using (is_admin());
create policy ex_admin_select on exemplars for select to authenticated using (is_admin());

create policy consent_own_select on consent_records for select to authenticated using (user_id = (select auth.uid()));
create policy consent_admin_select on consent_records for select to authenticated using (is_admin());
-- grant/withdraw via functions (0003).

create policy audit_member_select on audit_events for select to authenticated using (is_org_member(org_id));
create policy audit_admin_select on audit_events for select to authenticated using (is_admin());
revoke insert, update, delete, truncate on audit_events from authenticated, service_role;

-- rate_limit_buckets, product_events: no client policies at all (privileged functions only).
revoke all on rate_limit_buckets, product_events from authenticated;

-- Client roles never write these directly; definer functions do.
revoke insert, update, delete on applications, application_status_events, assessment_attempts, item_responses,
  evaluations, criterion_scores, competency_results, review_evidence_views, competency_reviews,
  review_requests, organizations, organization_members, consent_records, dataset_versions, exemplars
  from authenticated;
grant update (name, name_ja, website, industry, size_band, description) on organizations to authenticated;
revoke insert, delete on profiles from authenticated;
revoke update on profiles from authenticated;
grant update (ui_locale, display_name) on profiles to authenticated;
