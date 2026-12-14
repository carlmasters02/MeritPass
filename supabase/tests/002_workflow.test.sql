-- pgTAP: end-to-end workflow through the §16.7 definer functions (H1 thin slice at DB level) with deny cases.
begin;
create extension if not exists pgtap with schema extensions;
-- Isolation: start from empty app tables inside this transaction (rolled back at the end, so local data survives).
truncate table public.profiles, public.organizations, public.ai_operations, public.audit_events, public.consent_records,
  public.rate_limit_buckets, public.product_events cascade;
select plan(59);

create or replace function pg_temp.mkuser(p_id uuid, p_type text) returns void language sql as $$
  insert into auth.users (id, instance_id, aud, role, email, encrypted_password, email_confirmed_at,
                          raw_app_meta_data, raw_user_meta_data, created_at, updated_at)
  values (p_id, '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated',
          p_id || '@test.invalid', 'x', now(), '{}', jsonb_build_object('account_type', p_type), now(), now());
$$;
create or replace function pg_temp.act_as(p_uid uuid) returns void language plpgsql as $$
begin
  perform set_config('request.jwt.claims', json_build_object('sub', p_uid, 'role', 'authenticated')::text, true);
  execute 'set local role authenticated';
end $$;
create or replace function pg_temp.as_server() returns void language plpgsql as $$
begin
  execute 'reset role';
  perform set_config('request.jwt.claims', '', true);
end $$;

select pg_temp.mkuser('e0000000-0000-0000-0000-0000000000e1', 'employer');
select pg_temp.mkuser('a0000000-0000-0000-0000-00000000000a', 'student');
select pg_temp.mkuser('b0000000-0000-0000-0000-00000000000b', 'student');

-- ---------- employer: org + opportunity ----------
select pg_temp.act_as('e0000000-0000-0000-0000-0000000000e1');
select lives_ok($$ select create_organization('Asanoha Cyber') $$, 'org created');
select lives_ok($$ insert into opportunities(org_id, title, employment_type, description_raw, created_by, role_family)
                   values ((select org_id from organization_members limit 1), 'SOC Intern', 'internship',
                           repeat('Monitor SIEM alerts. JLPT N2 required. ', 10), auth.uid(), 'security_ops') $$,
                'employer creates draft opportunity');

-- ---------- server: store analysis ----------
select pg_temp.act_as('b0000000-0000-0000-0000-00000000000b');
select throws_ok($$ select store_analysis((select id from opportunities limit 1), null, '{}', '[]', '[]') $$,
                 '42501', null, 'clients cannot call store_analysis');
select throws_ok($$ select demo_reset('xxxxxxxxxxxxxxxx', '{}') $$, '42501', null, 'clients cannot call demo_reset (FR-ADM-02 is server-only)');
select pg_temp.as_server();
select lives_ok($$ select store_analysis((select id from opportunities where title = 'SOC Intern'), null,
  '{"summary":{"en":"s","ja":"要約"}}',
  '[{"id":"r1","originalText":"JLPT N2 required.","category":"language","classification":"unclear",
     "flags":["language_certificate_gate"],"rationale":{"en":"r","ja":"理由"},"confidence":"medium",
     "suggestedAssessmentMethod":{"en":"m","ja":"方法"},"clarificationQuestion":null},
    {"id":"r2","originalText":"Monitor SIEM alerts.","category":"technical_skill","classification":"essential",
     "flags":[],"rationale":{"en":"r","ja":"理由"},"confidence":"high","suggestedAssessmentMethod":null,"clarificationQuestion":null}]',
  '[{"key":"log_analysis","name":{"en":"Log analysis","ja":"ログ分析"},"type":"technical",
     "description":{"en":"d","ja":"説明"},"indicators":[{"en":"i","ja":"指標"}],"suggestedEssential":true,
     "suggestedWeight":4,"requiredLanguage":null,"derivedFromRequirementIds":["r2"],"supportingDutyIds":["d1"]},
    {"key":"workplace_japanese_reading","name":{"en":"Reading Japanese","ja":"日本語読解"},"type":"language",
     "description":{"en":"d","ja":"説明"},"indicators":[{"en":"i","ja":"指標"}],"suggestedEssential":true,
     "suggestedWeight":2,"requiredLanguage":"ja","derivedFromRequirementIds":["r1"],"supportingDutyIds":["d1"]}]') $$,
  'server stores analysis atomically');
select is((select status::text from opportunities where title = 'SOC Intern'), 'requirements_review', 'opportunity moves to requirements_review');
select is((select count(*)::int from competencies c join requirement_sets s on s.id = c.set_id
            where cardinality(c.derived_from_requirement_ids) = 1), 2, 'competencies linked to requirement rows');

-- ---------- employer: decisions + approval ----------
select pg_temp.act_as('e0000000-0000-0000-0000-0000000000e1');
select throws_ok($$ select approve_requirement_set((select id from requirement_sets limit 1)) $$, '22023', null,
                 'FR-ANL-05: approval blocked while a flagged requirement has no decision');
select lives_ok($$ update requirements set employer_decision = 'keep_as_requirement' where ord = 1 $$, 'decision saved');
select throws_ok($$ select approve_requirement_set((select id from requirement_sets limit 1)) $$, '22023', null,
                 'keeping a certificate gate requires a note');
select lives_ok($$ update requirements set employer_decision = 'assess_instead' where ord = 1 $$, 'assess instead chosen');
select lives_ok($$ select approve_requirement_set((select id from requirement_sets limit 1)) $$, 'requirement set approved');
select throws_ok($$ update requirements set employer_note = 'x' $$, '42501', null, 'approved set is immutable');

-- ---------- server: assessment draft; employer publishes ----------
select pg_temp.as_server();
select lives_ok($$ select store_assessment_draft((select id from opportunities where title = 'SOC Intern'), null,
  '{"instructions":{"en":"i","ja":"説明"},"permittedResources":{"en":"r","ja":"資料"},"languageAccommodations":{"en":"l","ja":"配慮"},
    "sections":[{"tempId":"s1","title":{"en":"Logs","ja":"ログ"},"stimulusKind":"log","stimulus":{"en":"failed login x5","ja":"ログイン失敗x5"},
      "items":[{"tempId":"i1","competencyKey":"log_analysis","type":"single_choice","prompt":{"en":"Pattern?","ja":"パターン？"},
                "options":[{"id":"a","text":{"en":"Brute force","ja":"総当たり"}},{"id":"b","text":{"en":"Normal","ja":"正常"}}],
                "correctOptionIds":["a"],"keyExplanation":null,"responseLanguagePolicy":"any","maxChars":null,"rubric":null},
               {"tempId":"i2","competencyKey":"workplace_japanese_reading","type":"short_text","prompt":{"en":"Summarize","ja":"要約してください"},
                "options":null,"correctOptionIds":null,"keyExplanation":null,"responseLanguagePolicy":"required:ja","maxChars":600,
                "rubric":[{"key":"key_facts","description":{"en":"Key facts","ja":"要点"},
                  "levels":[{"score":0,"descriptor":{"en":"none","ja":"なし"}},{"score":1,"descriptor":{"en":"some","ja":"一部"}},
                            {"score":2,"descriptor":{"en":"most","ja":"大半"}},{"score":3,"descriptor":{"en":"all","ja":"全て"}}]}]}]}]}',
  30) $$, 'server stores assessment draft');
select pg_temp.act_as('e0000000-0000-0000-0000-0000000000e1');
select is((select status::text from opportunities where title = 'SOC Intern'), 'assessment_draft', 'opportunity in assessment_draft');
select throws_ok($$ update assessment_versions set status = 'published' $$, '42501', null, 'clients cannot publish by update');
select lives_ok($$ select publish_assessment_version((select id from assessment_versions limit 1), 'hash1') $$, 'version published');
select is((select status::text from opportunities where title = 'SOC Intern'), 'published', 'opportunity published');
select lives_ok($$ insert into share_links(opportunity_id, org_id, code_hash, code_hint, created_by)
                   select id, org_id, 'hash-of-code', 'wxyz', auth.uid() from opportunities limit 1 $$, 'share link created');
select is((select count(*)::int from applications), 0, 'employer sees no draft applications');

-- ---------- student A: apply ----------
select pg_temp.act_as('a0000000-0000-0000-0000-00000000000a');
select is((select created from start_application('hash-of-code')), true, 'application created');
select is((select created from start_application('hash-of-code')), false, 'start_application is idempotent');
select throws_ok($$ select start_application('wrong') $$, 'P0002', null, 'invalid code → NOT_FOUND');
-- D-20261214-2: an attempt starts only with the honesty pledge; the pledge-less function is not callable by clients.
select throws_ok($$ select start_attempt((select id from applications limit 1)) $$, '42501', null, 'clients cannot start without the pledge');
select throws_ok($$ select start_attempt((select id from applications limit 1), null) $$, '22023', null, 'pledge version required');
select lives_ok($$ select start_attempt((select id from applications limit 1), '2026-12.1') $$, 'attempt started with pledge');
select is((select pledge_version from assessment_attempts limit 1), '2026-12.1', 'pledge version recorded on the attempt');
select throws_ok($$ select start_attempt((select id from applications limit 1), '2026-12.1') $$, '23505', null, 'second attempt rejected');
select is((select count(*)::int from assessment_items), 0, 'student cannot read items directly');
select pg_temp.as_server();
create temp table ids as
  select (select id from assessment_items where type = 'single_choice') as choice_item,
         (select id from assessment_items where type = 'short_text') as text_item;
grant select on ids to authenticated;
select pg_temp.act_as('a0000000-0000-0000-0000-00000000000a');
select is((select revision from save_response((select id from assessment_attempts limit 1), (select choice_item from ids), 0, '{a}', null)),
          1, 'choice response saved (rev 1)');
select throws_ok($$ select save_response((select id from assessment_attempts limit 1), (select choice_item from ids), 0, '{b}', null) $$,
                 'P0001', 'CONFLICT: stale revision', 'stale revision rejected');
select throws_ok($$ select save_response((select id from assessment_attempts limit 1), (select choice_item from ids), 1, '{z}', null) $$,
                 '22023', null, 'unknown option rejected');
select is((select revision from save_response((select id from assessment_attempts limit 1), (select text_item from ids), 0, null,
           'ログインが5回失敗しました。総当たり攻撃の可能性があります。')), 1, 'text response saved');
select throws_ok($$ select submit_application((select id from applications limit 1)) $$, '22023', null, 'submit blocked without consents');
select lives_ok($$ select grant_application_consents((select id from applications limit 1),
                   array['terms','privacy','share_with_employer','ai_assisted_evaluation']::consent_kind[], '2026-12') $$, 'consents granted');
select lives_ok($$ insert into identity_records(user_id, legal_name, legal_name_key) values (auth.uid(), 'Trần Minh Anh', 'trần minh anh') $$,
                'identity saved');
select throws_ok($$ select submit_application((select id from applications limit 1)) $$, '22023', null, 'submit blocked before attempt submitted');
select is((select submit_attempt((select id from assessment_attempts limit 1)))::text, 'submitted', 'attempt submitted');
select lives_ok($$ select submit_application((select id from applications limit 1)) $$, 'application submitted');
select is((select identity_snapshot ->> 'legalName' from applications limit 1), 'Trần Minh Anh', 'identity snapshot stores legal name verbatim');
select is((select count(*)::int from evaluations), 0, 'student cannot see queued evaluation');

-- ---------- student B: no access ----------
select pg_temp.act_as('b0000000-0000-0000-0000-00000000000b');
select throws_ok($$ select start_attempt((select id from applications where true limit 1), '2026-12.1') $$, 'P0002', null,
                 'student B cannot act on A''s application (none visible)');

-- ---------- server: evaluation ----------
select pg_temp.as_server();
select lives_ok($$ select store_evaluation((select id from evaluations limit 1), 'completed', true, '{scorer_disagreement}', 'v1', 'mock:x',
  jsonb_build_array(
    jsonb_build_object('itemId', (select choice_item from ids), 'criterionId', null, 'source', 'deterministic', 'score', 3, 'maxScore', 3,
                       'flags', '[]'::jsonb),
    jsonb_build_object('itemId', (select text_item from ids), 'criterionId', (select id from rubric_criteria limit 1), 'source', 'ai',
                       'score', 1, 'maxScore', 3, 'runScores', '[1,3]'::jsonb, 'evidenceQuotes', '["総当たり攻撃の可能性"]'::jsonb,
                       'rationale', '{"en":"r","ja":"理由"}'::jsonb, 'flags', '["scorer_disagreement"]'::jsonb)),
  jsonb_build_array(
    jsonb_build_object('competencyId', (select id from competencies where key = 'log_analysis'), 'level', 'demonstrated',
                       'confidence', 'medium', 'scoreRatio', 1, 'itemsAssessed', 1),
    jsonb_build_object('competencyId', (select id from competencies where key = 'workplace_japanese_reading'), 'level', 'not_demonstrated',
                       'confidence', 'low', 'scoreRatio', 0.33, 'itemsAssessed', 1))) $$, 'server stores evaluation');

-- ---------- employer: review ----------
select pg_temp.act_as('e0000000-0000-0000-0000-0000000000e1');
select lives_ok($$ select set_application_status((select id from applications limit 1), 'under_review', null) $$, 'under_review');
select throws_ok($$ select set_application_status((select id from applications limit 1), 'interview_invited', null) $$, 'P0001',
                 'INVALID_STATE: human review is not complete', 'FR-REV-08: no decision before human review completes');
select throws_ok($$ select record_competency_review((select id from evaluations limit 1),
                     (select id from competencies where key = 'log_analysis'), 'consistent_with_evidence', null) $$,
                 'P0001', 'INVALID_STATE: EVIDENCE_NOT_VIEWED', 'review requires the evidence card to be opened');
select lives_ok($$ select record_evidence_view((select id from evaluations limit 1), c.id) from competencies c $$, 'evidence viewed');
select lives_ok($$ select record_competency_review((select id from evaluations limit 1), c.id, 'consistent_with_evidence', null)
                   from competencies c $$, 'competencies reviewed');
select throws_ok($$ select complete_human_review((select id from evaluations limit 1), true, null) $$, '22023', null,
                 'FR-REV-10: completion blocked while a flagged criterion is unresolved');
select lives_ok($$ select confirm_criterion((select id from evaluations limit 1),
                   (select id from criterion_scores where cardinality(flags) > 0), 'evidence_supports_level', null) $$,
                'flagged criterion confirmed individually');
select throws_ok($$ select complete_human_review((select id from evaluations limit 1), false, null) $$, '22023', null,
                 'attestation required');
select pg_temp.act_as('a0000000-0000-0000-0000-00000000000a');
select is((select count(*)::int from competency_results), 0, 'results hidden before completion');
select pg_temp.act_as('e0000000-0000-0000-0000-0000000000e1');
select lives_ok($$ select complete_human_review((select id from evaluations limit 1), true, 'Reviewed') $$, 'human review completed');
select lives_ok($$ select set_application_status((select id from applications limit 1), 'interview_invited', null) $$, 'interview invited');

-- ---------- student sees released results ----------
select pg_temp.act_as('a0000000-0000-0000-0000-00000000000a');
select is((select count(*)::int from competency_results), 2, 'FR-RES-01: results released after human review');
select pg_temp.act_as('b0000000-0000-0000-0000-00000000000b');
select is((select count(*)::int from competency_results), 0, 'other students still see nothing');

-- ---------- interview follow-up questions: employer only (D-20261214-2) ----------
select pg_temp.as_server();
insert into interview_guides(evaluation_id, org_id, questions)
  select id, org_id, '[{"itemIndex":0,"quote":"総当たり攻撃"}]'::jsonb from evaluations limit 1;
select pg_temp.act_as('e0000000-0000-0000-0000-0000000000e1');
select is((select count(*)::int from interview_guides), 1, 'employer reads its interview questions');
select throws_ok($$ insert into interview_guides(evaluation_id, org_id, questions) select id, org_id, '[]' from evaluations limit 1 $$,
                 '42501', null, 'employer cannot write interview questions directly');
select pg_temp.act_as('a0000000-0000-0000-0000-00000000000a');
select is((select count(*)::int from interview_guides), 0, 'candidate never sees interview questions, even after release');

select * from finish();
rollback;
