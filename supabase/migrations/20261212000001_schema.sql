-- MeritPass migration 0001 — schema (PROJECT_SPEC.md §16.3, §16.4, §29.1)
-- RLS policies: 20261212000002_rls.sql. Functions/triggers: 20261212000003_functions.sql.

create extension if not exists pgcrypto with schema extensions;

-- ===== Enums (§16.3) =====
create type account_type        as enum ('student','employer','admin');
create type org_role            as enum ('owner','recruiter');
create type opportunity_status  as enum ('draft','requirements_review','requirements_approved',
                                         'assessment_draft','published','closed');
create type set_status          as enum ('draft','approved','superseded');
create type req_category        as enum ('technical_skill','communication','language','certification',
                                         'education','experience','safety','regulatory','physical',
                                         'work_condition','other');
create type req_classification  as enum ('essential','preferred','unclear');
create type req_decision        as enum ('keep_as_requirement','assess_instead','make_preferred','remove');
create type competency_type     as enum ('technical','communication','language','judgment','domain');
create type version_status      as enum ('draft','published','retired');
create type item_type           as enum ('single_choice','multi_choice','short_text','long_text');
create type application_status  as enum ('draft','submitted','under_review','info_requested',
                                         'interview_invited','declined','withdrawn');
create type attempt_status      as enum ('in_progress','submitted','expired_submitted');
create type eval_status         as enum ('queued','running','completed','partial','failed');
create type score_source        as enum ('deterministic','ai','human_override');
create type competency_level    as enum ('demonstrated','partially_demonstrated','not_demonstrated',
                                         'insufficient_evidence');
create type confidence_level    as enum ('high','medium','low');
create type rep_kind            as enum ('nfc','fullwidth','halfwidth','ascii_folded','katakana',
                                         'hiragana','custom');
create type rep_source          as enum ('deterministic','ai_suggested','user_entered');
create type rep_status          as enum ('suggested','approved','rejected');
create type ai_op_kind          as enum ('job_analysis','assessment_generation','item_regeneration',
                                         'response_evaluation','katakana_suggestion');
create type ai_op_status        as enum ('queued','running','succeeded','failed','cancelled');
create type consent_kind        as enum ('terms','privacy','share_with_employer','ai_assisted_evaluation');
create type review_req_status   as enum ('open','resolved');

-- Localized jsonb maps: keys ⊆ supported locales (§16.1)
create function is_localized(j jsonb) returns boolean
language sql immutable as $$
  select j is null or (jsonb_typeof(j) = 'object'
    and not exists (select 1 from jsonb_object_keys(j) k where k not in ('en','ja')))
$$;

-- ===== Identity & accounts =====
create table profiles (
  id            uuid primary key references auth.users(id) on delete cascade,
  account_type  account_type not null,
  ui_locale     text not null default 'en' check (ui_locale in ('en','ja')),
  display_name  text check (char_length(display_name) <= 120),
  is_demo       boolean not null default false,
  deactivated_at timestamptz,
  deleted_at    timestamptz,
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now()
);

create table student_profiles (
  user_id      uuid primary key references profiles(id) on delete cascade,
  headline     text check (char_length(headline) <= 140),
  summary      text check (char_length(summary) <= 2000),
  location_city text check (char_length(location_city) <= 80),
  skills       text[] not null default '{}' check (cardinality(skills) <= 30),
  updated_at   timestamptz not null default now()
);

create table student_education (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null references student_profiles(user_id) on delete cascade,
  institution text not null check (char_length(institution) <= 200),
  program     text check (char_length(program) <= 200),
  degree_level text check (degree_level in ('language_school','vocational','associate','bachelor','master','doctorate','other')),
  start_month date, end_month date, is_current boolean not null default false,
  ord smallint not null default 0
);
create index on student_education(user_id);

create table student_experience (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null references student_profiles(user_id) on delete cascade,
  organization text not null check (char_length(organization) <= 200),
  role_title  text not null check (char_length(role_title) <= 200),
  description text check (char_length(description) <= 1500),
  start_month date, end_month date, is_current boolean not null default false,
  ord smallint not null default 0
);
create index on student_experience(user_id);

create table student_languages (
  id            uuid primary key default gen_random_uuid(),
  user_id       uuid not null references student_profiles(user_id) on delete cascade,
  language_code text not null check (language_code ~ '^[a-z]{2,3}(-[A-Z]{2})?$'),
  self_level    text not null check (self_level in ('basic','conversational','professional','fluent','native')),
  certificate_name  text check (char_length(certificate_name) <= 80),
  certificate_level text check (char_length(certificate_level) <= 40),
  unique (user_id, language_code)
);

create table identity_records (
  user_id        uuid primary key references profiles(id) on delete cascade,
  legal_name     text not null check (char_length(legal_name) between 1 and 200),
  legal_name_key text not null,
  name_parts     jsonb not null default '[]' check (jsonb_typeof(name_parts) = 'array'),
  is_mononym     boolean not null default false,
  preferred_name text check (char_length(preferred_name) <= 120),
  display_order  text not null default 'as_entered' check (display_order in ('as_entered','given_first','family_first')),
  updated_at     timestamptz not null default now()
);

create table identity_representations (
  id             uuid primary key default gen_random_uuid(),
  user_id        uuid not null references identity_records(user_id) on delete cascade,
  kind           rep_kind not null,
  value          text not null check (char_length(value) <= 400),
  source         rep_source not null,
  status         rep_status not null default 'suggested',
  transformations jsonb not null default '[]',
  warnings       jsonb not null default '[]',
  ai_operation_id uuid,
  approved_at    timestamptz,
  created_at     timestamptz not null default now(),
  check (status <> 'approved' or approved_at is not null)
);
create unique index one_approved_rep_per_kind on identity_representations(user_id, kind)
  where status = 'approved' and kind <> 'custom';

-- ===== Organizations =====
create table organizations (
  id          uuid primary key default gen_random_uuid(),
  name        text not null check (char_length(name) between 1 and 160),
  name_ja     text check (char_length(name_ja) <= 160),
  website     text check (website ~ '^https://'),
  industry    text check (char_length(industry) <= 80),
  size_band   text check (size_band in ('1-9','10-49','50-249','250-999','1000+')),
  description text check (char_length(description) <= 1500),
  plan        text not null default 'pilot',
  is_demo     boolean not null default false,
  created_by  uuid not null references profiles(id),
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);

create table organization_members (
  org_id   uuid not null references organizations(id) on delete cascade,
  user_id  uuid not null references profiles(id) on delete cascade,
  role     org_role not null,
  created_at timestamptz not null default now(),
  primary key (org_id, user_id)
);
create index on organization_members(user_id);

-- ===== Opportunities & requirements =====
create table opportunities (
  id               uuid primary key default gen_random_uuid(),
  org_id           uuid not null references organizations(id) on delete cascade,
  title            text not null check (char_length(title) between 1 and 160),
  employment_type  text not null check (employment_type in ('internship','new_graduate','full_time','part_time','contract')),
  location_text    text check (char_length(location_text) <= 160),
  work_style       text check (work_style in ('onsite','hybrid','remote')),
  compensation_text text check (char_length(compensation_text) <= 300),
  conditions_text  text check (char_length(conditions_text) <= 2000),
  description_raw  text not null check (char_length(description_raw) <= 20000),
  description_lang text,
  role_family      text not null default 'general' check (role_family in
                   ('security_ops','software_dev','data','customer_support','manufacturing_qa','hospitality','general')),
  status           opportunity_status not null default 'draft',
  current_requirement_set_id uuid,
  current_assessment_version_id uuid,
  created_by       uuid not null references profiles(id),
  created_at       timestamptz not null default now(),
  updated_at       timestamptz not null default now()
);
create index on opportunities(org_id, status);

create table requirement_sets (
  id              uuid primary key default gen_random_uuid(),
  opportunity_id  uuid not null references opportunities(id) on delete cascade,
  org_id          uuid not null references organizations(id) on delete cascade,
  version         int  not null,
  status          set_status not null default 'draft',
  source_operation_id uuid,
  analysis_summary jsonb,
  approved_by     uuid references profiles(id),
  approved_at     timestamptz,
  created_at      timestamptz not null default now(),
  unique (opportunity_id, version)
);

create table requirements (
  id               uuid primary key default gen_random_uuid(),
  set_id           uuid not null references requirement_sets(id) on delete cascade,
  ord              smallint not null,
  original_text    text not null check (char_length(original_text) <= 1000),
  source_span      int4range,
  category         req_category not null,
  ai_classification req_classification,
  ai_flags         text[] not null default '{}' check (ai_flags <@ array[
                     'language_certificate_gate','native_level_language','duty_mismatch',
                     'possible_proxy_requirement','vague_requirement','needs_clarification',
                     'safety_critical','regulatory','potential_fair_recruitment_risk']::text[]),
  ai_rationale     jsonb check (is_localized(ai_rationale)),
  ai_confidence    confidence_level,
  ai_suggested_method jsonb check (is_localized(ai_suggested_method)),
  clarification_question jsonb check (is_localized(clarification_question)),
  employer_decision req_decision,
  employer_note    text check (char_length(employer_note) <= 500),
  final_classification req_classification,
  origin           text not null default 'ai' check (origin in ('ai','employer','system'))
);
create index on requirements(set_id);

create table competencies (
  id            uuid primary key default gen_random_uuid(),
  set_id        uuid not null references requirement_sets(id) on delete cascade,
  key           text not null check (key ~ '^[a-z0-9_]{2,48}$'),
  name          jsonb not null check (is_localized(name)),
  type          competency_type not null,
  description   jsonb not null check (is_localized(description)),
  indicators    jsonb not null default '[]',
  is_essential  boolean not null default true,
  weight        smallint not null default 3 check (weight between 1 and 5),
  required_language text check (required_language in ('ja','en')),
  derived_from_requirement_ids uuid[] not null default '{}',
  origin        text not null default 'ai' check (origin in ('ai','employer')),
  unique (set_id, key),
  check (required_language is null or type in ('language','communication'))
);

-- ===== Assessments =====
create table assessment_versions (
  id               uuid primary key default gen_random_uuid(),
  opportunity_id   uuid not null references opportunities(id) on delete cascade,
  org_id           uuid not null references organizations(id) on delete cascade,
  requirement_set_id uuid not null references requirement_sets(id),
  version          int not null,
  status           version_status not null default 'draft',
  time_limit_minutes smallint not null check (time_limit_minutes between 10 and 120),
  instructions     jsonb not null check (is_localized(instructions)),
  permitted_resources jsonb not null check (is_localized(permitted_resources)),
  language_accommodations jsonb not null check (is_localized(language_accommodations)),
  generated_by_operation_id uuid,
  content_hash     text,
  published_by     uuid references profiles(id),
  published_at     timestamptz,
  created_at       timestamptz not null default now(),
  unique (opportunity_id, version)
);

create table assessment_sections (
  id          uuid primary key default gen_random_uuid(),
  version_id  uuid not null references assessment_versions(id) on delete cascade,
  ord         smallint not null,
  title       jsonb not null check (is_localized(title)),
  stimulus    jsonb check (is_localized(stimulus)),
  stimulus_kind text check (stimulus_kind in ('none','log','email','document','chat','table')),
  unique (version_id, ord)
);

create table assessment_items (
  id            uuid primary key default gen_random_uuid(),
  version_id    uuid not null references assessment_versions(id) on delete cascade,
  section_id    uuid not null references assessment_sections(id) on delete cascade,
  ord           smallint not null,
  competency_id uuid not null references competencies(id),
  type          item_type not null,
  prompt        jsonb not null check (is_localized(prompt)),
  options       jsonb,
  response_language_policy text not null default 'any'
                 check (response_language_policy in ('any','required:ja','required:en')),
  max_chars     smallint check (max_chars between 50 and 2500),
  points        smallint not null default 3 check (points between 1 and 10),
  unique (section_id, ord)
);
create index on assessment_items(version_id);

create table assessment_item_keys (
  item_id            uuid primary key references assessment_items(id) on delete cascade,
  correct_option_ids text[] not null,
  explanation        jsonb check (is_localized(explanation))
);

create table rubric_criteria (
  id          uuid primary key default gen_random_uuid(),
  item_id     uuid not null references assessment_items(id) on delete cascade,
  key         text not null check (key ~ '^[a-z0-9_]{2,48}$'),
  description jsonb not null check (is_localized(description)),
  levels      jsonb not null check (jsonb_typeof(levels) = 'array' and jsonb_array_length(levels) = 4),
  max_score   smallint not null default 3,
  unique (item_id, key)
);

alter table opportunities
  add constraint opportunities_current_set_fk foreign key (current_requirement_set_id)
    references requirement_sets(id) on delete set null deferrable initially deferred,
  add constraint opportunities_current_version_fk foreign key (current_assessment_version_id)
    references assessment_versions(id) on delete set null deferrable initially deferred;

create table share_links (
  id             uuid primary key default gen_random_uuid(),
  opportunity_id uuid not null references opportunities(id) on delete cascade,
  org_id         uuid not null references organizations(id) on delete cascade,
  code_hash      text not null unique,
  code_hint      text not null check (char_length(code_hint) = 4),
  created_by     uuid not null references profiles(id),
  expires_at     timestamptz,
  revoked_at     timestamptz,
  created_at     timestamptz not null default now()
);
create index on share_links(opportunity_id);

-- ===== Applications & attempts =====
create table applications (
  id               uuid primary key default gen_random_uuid(),
  opportunity_id   uuid not null references opportunities(id) on delete cascade,
  org_id           uuid not null references organizations(id) on delete cascade,
  student_id       uuid not null references profiles(id) on delete cascade,
  assessment_version_id uuid not null references assessment_versions(id),
  status           application_status not null default 'draft',
  identity_snapshot jsonb,
  details_snapshot  jsonb,
  motivation       text check (char_length(motivation) <= 1000),
  time_accommodation_pct smallint not null default 0 check (time_accommodation_pct in (0,25,50)),
  updated_after_submission boolean not null default false,
  submitted_at     timestamptz,
  created_at       timestamptz not null default now(),
  updated_at       timestamptz not null default now(),
  unique (opportunity_id, student_id)
);
create index on applications(org_id, opportunity_id, status);
create index on applications(student_id);

create table application_status_events (
  id             uuid primary key default gen_random_uuid(),
  application_id uuid not null references applications(id) on delete cascade,
  from_status    application_status,
  to_status      application_status not null,
  actor_id       uuid references profiles(id),
  actor_role     text not null check (actor_role in ('student','employer','system')),
  note           text check (char_length(note) <= 1000),
  created_at     timestamptz not null default now()
);
create index on application_status_events(application_id);

create table assessment_attempts (
  id             uuid primary key default gen_random_uuid(),
  application_id uuid not null unique references applications(id) on delete cascade,
  version_id     uuid not null references assessment_versions(id),
  status         attempt_status not null default 'in_progress',
  started_at     timestamptz not null default now(),
  deadline_at    timestamptz not null,
  submitted_at   timestamptz
);

create table item_responses (
  id            uuid primary key default gen_random_uuid(),
  attempt_id    uuid not null references assessment_attempts(id) on delete cascade,
  item_id       uuid not null references assessment_items(id),
  selected_option_ids text[],
  text_value    text check (char_length(text_value) <= 2500),
  revision      int not null default 1,
  updated_at    timestamptz not null default now(),
  unique (attempt_id, item_id)
);

-- ===== Evaluation =====
create table evaluations (
  id              uuid primary key default gen_random_uuid(),
  attempt_id      uuid not null references assessment_attempts(id) on delete cascade,
  org_id          uuid not null references organizations(id) on delete cascade,
  status          eval_status not null default 'queued',
  needs_human_review boolean not null default false,
  review_reasons  text[] not null default '{}',
  prompt_version  text,
  model           text,
  exemplar_set_id uuid,
  human_review_completed_at timestamptz,
  human_review_completed_by uuid references profiles(id),
  human_review_attested boolean not null default false,
  human_review_summary text check (char_length(human_review_summary) <= 1000),
  created_at      timestamptz not null default now(),
  completed_at    timestamptz,
  check ((human_review_completed_at is null) = (human_review_completed_by is null)),
  check (human_review_completed_at is null or human_review_attested)
);
create unique index one_active_eval on evaluations(attempt_id) where status in ('queued','running');
create index on evaluations(attempt_id);

create table criterion_scores (
  id              uuid primary key default gen_random_uuid(),
  evaluation_id   uuid not null references evaluations(id) on delete cascade,
  item_id         uuid not null references assessment_items(id),
  criterion_id    uuid references rubric_criteria(id),
  source          score_source not null,
  score           numeric(4,2) not null,
  max_score       numeric(4,2) not null,
  run_scores      numeric(4,2)[],
  evidence_quotes jsonb not null default '[]',
  rationale       jsonb,
  flags           text[] not null default '{}',
  superseded_by   uuid references criterion_scores(id),
  created_by      uuid references profiles(id),
  override_reason text check (char_length(override_reason) <= 1000),
  confirmed_by    uuid references profiles(id),
  confirmed_at    timestamptz,
  confirm_reason_code text check (confirm_reason_code in ('evidence_supports_level','flag_not_material','other')),
  confirm_note    text check (char_length(confirm_note) <= 500),
  created_at      timestamptz not null default now(),
  check (confirmed_at is null or (confirmed_by is not null and confirm_reason_code is not null
         and (confirm_reason_code <> 'other' or char_length(confirm_note) >= 10))),
  check (source <> 'human_override' or (created_by is not null and override_reason is not null)),
  check (score >= 0 and score <= max_score)
);
create index on criterion_scores(evaluation_id);

create table competency_results (
  id              uuid primary key default gen_random_uuid(),
  evaluation_id   uuid not null references evaluations(id) on delete cascade,
  competency_id   uuid not null references competencies(id),
  level           competency_level not null,
  confidence      confidence_level not null,
  score_ratio     numeric(5,4),
  items_assessed  smallint not null,
  has_override    boolean not null default false,
  computed_at     timestamptz not null default now(),
  unique (evaluation_id, competency_id)
);

create table review_evidence_views (
  id             uuid primary key default gen_random_uuid(),
  evaluation_id  uuid not null references evaluations(id) on delete cascade,
  competency_id  uuid not null references competencies(id),
  reviewer_id    uuid not null references profiles(id),
  viewed_at      timestamptz not null default now()
);
create index on review_evidence_views(evaluation_id, competency_id, reviewer_id);

create table competency_reviews (
  id             uuid primary key default gen_random_uuid(),
  evaluation_id  uuid not null references evaluations(id) on delete cascade,
  competency_id  uuid not null references competencies(id),
  reviewer_id    uuid not null references profiles(id),
  outcome        text not null check (outcome in ('consistent_with_evidence','adjusted','evidence_insufficient')),
  note           text check (char_length(note) <= 1000),
  evidence_viewed_at timestamptz not null,
  reviewed_at    timestamptz not null default now(),
  unique (evaluation_id, competency_id),
  check (evidence_viewed_at <= reviewed_at),
  check (outcome <> 'evidence_insufficient' or char_length(note) >= 10)
);

create table review_requests (
  id              uuid primary key default gen_random_uuid(),
  application_id  uuid not null references applications(id) on delete cascade,
  requested_by    uuid not null references profiles(id),
  reason          text not null check (char_length(reason) between 10 and 1000),
  status          review_req_status not null default 'open',
  resolved_by     uuid references profiles(id),
  resolution_note text check (char_length(resolution_note) <= 1000),
  created_at      timestamptz not null default now(),
  resolved_at     timestamptz
);
create unique index one_open_review_request on review_requests(application_id) where status = 'open';

-- ===== AI, datasets, consent, audit =====
create table ai_operations (
  id              uuid primary key default gen_random_uuid(),
  kind            ai_op_kind not null,
  status          ai_op_status not null default 'queued',
  stage           text,
  org_id          uuid references organizations(id) on delete set null,
  actor_id        uuid references profiles(id) on delete set null,
  subject_type    text not null check (subject_type in ('opportunity','assessment_version','evaluation','identity')),
  subject_id      uuid not null,
  provider        text not null check (provider in ('aiand','mock','recorded')),  -- 'recorded' = labeled demo fallback (§19.8)
  model           text,
  prompt_id       text not null,
  prompt_version  text not null,
  exemplar_set_id uuid,
  input_hash      text not null,
  output          jsonb,
  attempt_count   smallint not null default 0,
  input_tokens    int, output_tokens int,
  cost_usd_micros bigint,
  latency_ms      int,
  error_code      text,
  validation_errors jsonb,
  is_mock         boolean not null default false,
  correlation_id  text not null,
  created_at      timestamptz not null default now(),
  started_at      timestamptz,
  finished_at     timestamptz,
  check (is_mock = (provider <> 'aiand'))
);
create unique index one_active_ai_op on ai_operations(kind, subject_id)
  where status in ('queued','running');
create index on ai_operations(org_id, created_at desc);

create table dataset_versions (
  id            uuid primary key default gen_random_uuid(),
  name          text not null,
  version       text not null,
  purpose       text not null check (purpose in ('exemplars','heldout_test')),
  source        text not null check (source in ('team_authored','adaption_adaptive_data','mixed')),
  external_ref  jsonb,
  record_count  int not null,
  review_status text not null check (review_status in ('unreviewed','sampled','fully_reviewed')),
  content_hash  text not null,
  notes         text,
  created_at    timestamptz not null default now(),
  unique (name, version)
);

create table exemplars (
  id                 uuid primary key default gen_random_uuid(),
  dataset_version_id uuid not null references dataset_versions(id) on delete cascade,
  task               text not null check (task in ('job_analysis','assessment_generation','response_evaluation')),
  role_family        text not null,
  locale             text not null check (locale in ('en','ja','vi')),
  tags               text[] not null default '{}',
  payload            jsonb not null,
  human_reviewed     boolean not null default false
);
create index on exemplars(task, role_family, locale) where human_reviewed;

create table consent_records (
  id             uuid primary key default gen_random_uuid(),
  user_id        uuid not null references profiles(id) on delete cascade,
  kind           consent_kind not null,
  policy_version text not null check (char_length(policy_version) <= 40),
  context        jsonb not null default '{}',
  granted_at     timestamptz not null default now(),
  withdrawn_at   timestamptz
);
create index on consent_records(user_id, kind);

create table audit_events (
  id          bigint generated always as identity primary key,
  actor_id    uuid,
  actor_role  text,
  org_id      uuid,
  action      text not null,
  subject_type text, subject_id uuid,
  metadata    jsonb not null default '{}',
  ip_hash     text,
  correlation_id text,
  created_at  timestamptz not null default now()
);
create index on audit_events(org_id, created_at desc);

create table rate_limit_buckets (
  key          text not null,
  window_start timestamptz not null,
  count        int not null default 0,
  primary key (key, window_start)
);

create table product_events (
  id         bigint generated always as identity primary key,
  name       text not null check (name ~ '^[a-z_]+\.[a-z_]+$'),
  role       text check (role in ('anonymous','student','employer','admin')),
  org_id     uuid,
  props      jsonb not null default '{}',
  created_at timestamptz not null default now()
);

-- ===== updated_at triggers =====
create function set_updated_at() returns trigger language plpgsql as $$
begin new.updated_at := now(); return new; end $$;

do $$
declare t text;
begin
  foreach t in array array['profiles','student_profiles','identity_records','organizations',
                           'opportunities','applications','item_responses']
  loop
    execute format('create trigger %I before update on %I for each row execute function set_updated_at()',
                   t || '_updated_at', t);
  end loop;
end $$;
