-- pgTAP authorization matrix (§33.4): TST-SEC-01..06, 09 + SEC-11/13/14 and account rules.
-- Actors: student A (owner), student B, employer X (org X owner), employer Y (org Y), admin, anon.
begin;
create extension if not exists pgtap with schema extensions;
-- Isolation: start from empty app tables inside this transaction (rolled back at the end, so local data survives).
truncate table public.profiles, public.organizations, public.ai_operations, public.audit_events, public.consent_records,
  public.rate_limit_buckets, public.product_events cascade;
select plan(37);

-- ---------- fixtures (as postgres) ----------
create or replace function pg_temp.mkuser(p_id uuid, p_type text) returns void language sql as $$
  insert into auth.users (id, instance_id, aud, role, email, encrypted_password, email_confirmed_at,
                          raw_app_meta_data, raw_user_meta_data, created_at, updated_at)
  values (p_id, '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated',
          p_id || '@test.invalid', 'x', now(), '{}', jsonb_build_object('account_type', p_type), now(), now());
$$;
select pg_temp.mkuser('a0000000-0000-0000-0000-00000000000a', 'student');
select pg_temp.mkuser('b0000000-0000-0000-0000-00000000000b', 'student');
select pg_temp.mkuser('c0000000-0000-0000-0000-00000000000c', 'student');
select pg_temp.mkuser('e0000000-0000-0000-0000-0000000000e1', 'employer');
select pg_temp.mkuser('e0000000-0000-0000-0000-0000000000e2', 'employer');
select pg_temp.mkuser('ad000000-0000-0000-0000-0000000000ad', 'admin');

create or replace function pg_temp.act_as(p_uid uuid) returns void language plpgsql as $$
begin
  perform set_config('request.jwt.claims', json_build_object('sub', p_uid, 'role', 'authenticated')::text, true);
  execute 'set local role authenticated';
end $$;
create or replace function pg_temp.reset_role() returns void language plpgsql as $$
begin
  execute 'reset role';
  perform set_config('request.jwt.claims', '', true);
end $$;

-- Orgs created through the real function as each employer.
select pg_temp.act_as('e0000000-0000-0000-0000-0000000000e1');
select lives_ok($$ select create_organization('Org X', 'エックス社', 'https://x.example') $$, 'employer X creates org X');
select throws_ok($$ select create_organization('Org X2') $$, '23505', null, 'MVP: second org for same employer rejected');
select pg_temp.act_as('e0000000-0000-0000-0000-0000000000e2');
select lives_ok($$ select create_organization('Org Y') $$, 'employer Y creates org Y');
select pg_temp.act_as('a0000000-0000-0000-0000-00000000000a');
select throws_ok($$ select create_organization('Student Org') $$, '42501', null, 'students cannot create organizations');
select pg_temp.reset_role();

-- Content for org X (as postgres; bypasses client rules but not triggers).
do $$
declare
  v_org uuid := (select id from organizations where name = 'Org X');
  v_owner uuid := 'e0000000-0000-0000-0000-0000000000e1';
  v_opp uuid; v_set uuid; v_comp uuid; v_ver uuid; v_sec uuid; v_item uuid; v_app uuid; v_att uuid; v_eval uuid;
begin
  insert into opportunities(org_id, title, employment_type, description_raw, created_by, role_family)
    values (v_org, 'Security Operations Intern', 'internship', 'Monitor SIEM alerts. JLPT N2 required.', v_owner, 'security_ops')
    returning id into v_opp;
  insert into requirement_sets(opportunity_id, org_id, version) values (v_opp, v_org, 1) returning id into v_set;
  insert into competencies(set_id, key, name, type, description)
    values (v_set, 'log_triage', '{"en":"Log triage"}', 'technical', '{"en":"Reads logs"}') returning id into v_comp;
  update requirement_sets set status = 'approved', approved_by = v_owner, approved_at = now() where id = v_set;
  insert into assessment_versions(opportunity_id, org_id, requirement_set_id, version, time_limit_minutes,
                                  instructions, permitted_resources, language_accommodations)
    values (v_opp, v_org, v_set, 1, 30, '{"en":"i"}', '{"en":"r"}', '{"en":"l"}') returning id into v_ver;
  insert into assessment_sections(version_id, ord, title) values (v_ver, 1, '{"en":"S1"}') returning id into v_sec;
  insert into assessment_items(version_id, section_id, ord, competency_id, type, prompt, options)
    values (v_ver, v_sec, 1, v_comp, 'single_choice', '{"en":"Which alert?"}', '[{"id":"a","text":{"en":"A"}}]')
    returning id into v_item;
  insert into assessment_item_keys(item_id, correct_option_ids) values (v_item, '{a}');
  insert into rubric_criteria(item_id, key, description, levels)
    values (v_item, 'accuracy', '{"en":"d"}', '[{"score":0},{"score":1},{"score":2},{"score":3}]');
  update assessment_versions set status = 'published', published_at = now(), published_by = v_owner where id = v_ver;
  insert into applications(opportunity_id, org_id, student_id, assessment_version_id, status, submitted_at)
    values (v_opp, v_org, 'a0000000-0000-0000-0000-00000000000a', v_ver, 'submitted', now()) returning id into v_app;
  insert into assessment_attempts(application_id, version_id, status, deadline_at, submitted_at)
    values (v_app, v_ver, 'submitted', now() + interval '30 min', now()) returning id into v_att;
  insert into evaluations(attempt_id, org_id, status) values (v_att, v_org, 'completed') returning id into v_eval;
  insert into criterion_scores(evaluation_id, item_id, source, score, max_score) values (v_eval, v_item, 'deterministic', 3, 3);
  insert into competency_results(evaluation_id, competency_id, level, confidence, items_assessed)
    values (v_eval, v_comp, 'demonstrated', 'high', 1);
  insert into identity_records(user_id, legal_name, legal_name_key)
    values ('a0000000-0000-0000-0000-00000000000a', 'Trần Minh Anh', 'trần minh anh');
  perform write_audit('application.submitted', v_org, 'application', v_app, '{}', null, v_owner, 'employer');
end $$;

-- ---------- SEC-11: RLS enabled and forced everywhere ----------
select is((select count(*)::int from pg_tables t join pg_class c on c.relname = t.tablename and c.relnamespace = 'public'::regnamespace
           where t.schemaname = 'public' and not (c.relrowsecurity and c.relforcerowsecurity)), 0,
          'SEC-11: every public table has RLS enabled and forced');

-- ---------- student A (owner) ----------
select pg_temp.act_as('a0000000-0000-0000-0000-00000000000a');
select is((select count(*)::int from applications), 1, 'student A sees own application');
select is((select count(*)::int from assessment_item_keys), 0, 'TST-SEC-03: student cannot read answer keys');
select is((select count(*)::int from rubric_criteria), 0, 'TST-SEC-03: student cannot read rubric criteria');
select is((select count(*)::int from assessment_items), 0, 'student cannot read items directly (attempt API only)');
select throws_ok($$ update applications set status = 'interview_invited' $$, '42501', null,
                 'TST-SEC-04: student cannot update applications.status');
select is((select count(*)::int from evaluations), 0, 'TST-SEC-09: evaluation hidden before human review');
select is((select count(*)::int from criterion_scores), 0, 'TST-SEC-09: criterion scores hidden before human review');
select is((select count(*)::int from competency_results), 0, 'TST-SEC-09: competency results hidden before human review');
select throws_ok($$ update profiles set account_type = 'employer' where id = auth.uid() $$, '42501', null,
                 'FR-AUTH-01: account type cannot be changed by the user');
select lives_ok($$ update profiles set ui_locale = 'ja' where id = auth.uid() $$, 'user can change own UI language');
select is((select count(*)::int from identity_records), 1, 'student A reads own identity');

-- ---------- student B ----------
select pg_temp.act_as('b0000000-0000-0000-0000-00000000000b');
select is((select count(*)::int from applications), 0, 'TST-SEC-01: student B cannot read student A''s application');
select is((select count(*)::int from identity_records), 0, 'student B cannot read student A''s identity');
select is((select count(*)::int from profiles), 1, 'student B sees only own profile');

-- ---------- employer Y (other org) ----------
select pg_temp.act_as('e0000000-0000-0000-0000-0000000000e2');
select is((select count(*)::int from applications), 0, 'TST-SEC-02: org Y cannot list org X applicants');
select is((select count(*)::int from opportunities), 0, 'SEC-13: org Y cannot read org X opportunities');
select is((select count(*)::int from evaluations), 0, 'SEC-13: org Y cannot read org X evaluations');
select is((select count(*)::int from identity_records), 0, 'employers never read identity tables directly');
select is((select count(*)::int from audit_events where org_id = (select id from organizations where name = 'Org X')), 0,
          'org Y cannot read org X audit events');
select is((select count(*)::int from audit_events), 1, 'org Y reads only its own audit events');

-- ---------- employer X (owner org) ----------
select pg_temp.act_as('e0000000-0000-0000-0000-0000000000e1');
select is((select count(*)::int from applications), 1, 'org X sees its submitted application');
select is((select count(*)::int from assessment_item_keys), 1, 'org X reads its keys');
select throws_ok($$ update assessment_versions set time_limit_minutes = 60 $$, '42501', null,
                 'TST-SEC-05: published version rows are immutable');
select throws_ok($$ update assessment_items set points = 5 $$, '42501', null,
                 'TST-SEC-05: items of a published version are immutable');
select throws_ok($$ update opportunities set status = 'requirements_review' $$, '42501', null,
                 'clients cannot set opportunity status other than close');
select throws_ok($$ update opportunities set status = 'published' $$, 'P0001', null,
                 'illegal opportunity transitions are rejected');
select throws_ok($$ insert into applications(opportunity_id, org_id, student_id, assessment_version_id)
                    select opportunity_id, org_id, student_id, assessment_version_id from applications limit 1 $$,
                 '42501', null, 'clients cannot insert applications directly');

-- ---------- admin ----------
select pg_temp.act_as('ad000000-0000-0000-0000-0000000000ad');
select is((select count(*)::int from applications), 1, 'admin can read applications');
select throws_ok($$ update applications set status = 'declined' $$, '42501', null,
                 'admin cannot change application status (separation of duties)');

-- ---------- anon ----------
select pg_temp.reset_role();
set local role anon;
select throws_ok($$ select count(*) from profiles $$, '42501', null, 'anon has no table access');
reset role;

-- ---------- TST-SEC-06: audit append-only even for privileged roles ----------
select throws_ok($$ update audit_events set action = 'x.y' $$, '42501', null, 'TST-SEC-06: audit_events cannot be updated');

-- ---------- TST-SEC-09 (after): release only after human review completion ----------
update evaluations set human_review_completed_at = now(), human_review_completed_by = 'e0000000-0000-0000-0000-0000000000e1',
                       human_review_attested = true;
select pg_temp.act_as('a0000000-0000-0000-0000-00000000000a');
select is((select count(*)::int from competency_results), 1, 'TST-SEC-09: results visible after human review completion');

select * from finish();
rollback;
