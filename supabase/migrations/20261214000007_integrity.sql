-- MeritPass migration 0007 — assessment integrity without surveillance (D-20261214-2).
-- No tracking is added (FR-ATT-07 stands). Instead: the employer states whether AI tools are allowed, the candidate
-- confirms an honesty pledge before starting, and the employer gets interview follow-up questions grounded in the
-- candidate's own answers to verify understanding in person.

-- 1. The employer's rule for AI tools, per assessment version (immutable once published, like the rest of the version).
alter table assessment_versions add column ai_tools_policy text not null default 'not_allowed'
  check (ai_tools_policy in ('allowed', 'not_allowed'));

-- 2. The candidate's pledge, recorded on the attempt with the policy version it was given under.
alter table assessment_attempts
  add column pledge_version text check (pledge_version ~ '^[a-z0-9.-]{1,40}$'),
  add column pledged_at timestamptz,
  add check ((pledge_version is null) = (pledged_at is null));

-- Students start attempts only through the pledge-taking variant. The one-argument function stays for definer code
-- (demo reset) but is no longer callable by clients.
create function start_attempt(p_application uuid, p_pledge_version text) returns uuid
language plpgsql security definer set search_path = public as $$
declare v_id uuid;
begin
  if p_pledge_version is null or p_pledge_version !~ '^[a-z0-9.-]{1,40}$' then
    raise exception 'VALIDATION_FAILED: integrity pledge required' using errcode = '22023';
  end if;
  v_id := start_attempt(p_application);
  update assessment_attempts set pledge_version = p_pledge_version, pledged_at = now() where id = v_id;
  return v_id;
end $$;

revoke execute on function start_attempt(uuid) from public, anon, authenticated;
grant execute on function start_attempt(uuid) to service_role;
revoke execute on function start_attempt(uuid, text) from public, anon;
grant execute on function start_attempt(uuid, text) to authenticated, service_role;

-- 3. Interview follow-up questions for the employer. Separate table so candidates can never read them, even after
-- their results are released (evaluations rows become readable to the student at release).
create table interview_guides (
  evaluation_id uuid primary key references evaluations(id) on delete cascade,
  org_id        uuid not null references organizations(id) on delete cascade,
  questions     jsonb not null check (jsonb_typeof(questions) = 'array'),
  operation_id  uuid references ai_operations(id) on delete set null,
  created_by    uuid references profiles(id),
  created_at    timestamptz not null default now()
);
alter table interview_guides enable row level security;
alter table interview_guides force row level security;
create policy interview_guides_org_select on interview_guides for select to authenticated using (is_org_member(org_id));
revoke all on interview_guides from anon;
revoke insert, update, delete on interview_guides from authenticated;
grant select on interview_guides to authenticated;
grant all on interview_guides to service_role;
