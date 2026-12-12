-- MeritPass migration 0003 — core triggers and functions (§16.4 notes, §16.7, §16.8, §18.1, §26.3, §26.9)

-- ===== Audit (append-only, SEC-30) =====
create function write_audit(p_action text, p_org uuid, p_subject_type text, p_subject_id uuid,
                            p_metadata jsonb default '{}', p_correlation_id text default null,
                            p_actor uuid default null, p_actor_role text default null)
returns void language plpgsql security definer set search_path = public as $$
declare v_actor uuid := coalesce(p_actor, auth.uid());
begin
  if p_action !~ '^[a-z_]+\.[a-z_]+$' then raise exception 'invalid audit action' using errcode = '22023'; end if;
  insert into audit_events(actor_id, actor_role, org_id, action, subject_type, subject_id, metadata, correlation_id)
  values (v_actor,
          coalesce(p_actor_role, (select account_type::text from profiles where id = v_actor), 'system'),
          p_org, p_action, p_subject_type, p_subject_id, coalesce(p_metadata, '{}'), p_correlation_id);
end $$;
revoke execute on function write_audit from public, anon, authenticated;
grant execute on function write_audit to service_role;

create function audit_events_append_only() returns trigger language plpgsql as $$
begin
  if current_setting('meritpass.allow_purge', true) = 'on' and tg_op = 'DELETE' then return old; end if;
  raise exception 'audit_events is append-only' using errcode = '42501';
end $$;
create trigger audit_events_no_update before update or delete on audit_events
  for each row execute function audit_events_append_only();

-- ===== Profiles: creation from auth.users and protected columns (§18.1, FR-AUTH-01/05) =====
create function handle_new_user() returns trigger
language plpgsql security definer set search_path = public as $$
declare
  v_type text := new.raw_user_meta_data ->> 'account_type';
  v_locale text := coalesce(new.raw_user_meta_data ->> 'locale', 'en');
begin
  -- 'admin' only via seed/CLI (runs as postgres), never via sign-up (runs as supabase_auth_admin).
  if v_type = 'admin' and current_user = 'postgres' then
    null;
  elsif v_type is null or v_type not in ('student','employer') then
    raise exception 'invalid account_type' using errcode = '22023';
  end if;
  if v_locale not in ('en','ja') then v_locale := 'en'; end if;
  insert into profiles(id, account_type, ui_locale, is_demo)
  values (new.id, v_type::account_type, v_locale, coalesce((new.raw_user_meta_data ->> 'is_demo')::boolean, false)
          and current_user = 'postgres');
  if v_type = 'student' then
    insert into student_profiles(user_id) values (new.id);
  end if;
  return new;
end $$;
create trigger on_auth_user_created after insert on auth.users
  for each row execute function handle_new_user();

create function profiles_guard() returns trigger language plpgsql as $$
begin
  if new.account_type is distinct from old.account_type then
    raise exception 'account_type cannot be changed' using errcode = '42501';
  end if;
  return new;
end $$;
create trigger profiles_guard before update on profiles for each row execute function profiles_guard();

-- ===== Organizations (FR-AUTH-03) =====
create function create_organization(p_name text, p_name_ja text default null, p_website text default null)
returns uuid language plpgsql security definer set search_path = public as $$
declare v_org uuid; v_uid uuid := auth.uid();
begin
  if v_uid is null then raise exception 'UNAUTHENTICATED' using errcode = '42501'; end if;
  if not exists (select 1 from profiles where id = v_uid and account_type = 'employer' and deactivated_at is null) then
    raise exception 'FORBIDDEN' using errcode = '42501';
  end if;
  -- MVP: one organization per employer account (FR-ORG-02 invitations are P1).
  if exists (select 1 from organization_members where user_id = v_uid) then
    raise exception 'ALREADY_EXISTS' using errcode = '23505';
  end if;
  insert into organizations(name, name_ja, website, created_by) values (btrim(p_name), nullif(btrim(p_name_ja), ''), p_website, v_uid)
    returning id into v_org;
  insert into organization_members(org_id, user_id, role) values (v_org, v_uid, 'owner');
  perform write_audit('org.created', v_org, 'organization', v_org);
  return v_org;
end $$;
revoke execute on function create_organization from public, anon;
grant execute on function create_organization to authenticated;

-- ===== Opportunity state machine (mirrors src/server/state/opportunity.ts, §23.2) =====
create function opportunity_transition_allowed(p_from opportunity_status, p_to opportunity_status) returns boolean
language sql immutable as $$
  select p_from = p_to or (p_from, p_to) in (
    ('draft','requirements_review'),
    ('requirements_review','requirements_approved'),
    ('requirements_approved','requirements_review'),
    ('requirements_approved','assessment_draft'),
    ('assessment_draft','published'),
    ('published','assessment_draft'),
    ('published','closed'),
    ('assessment_draft','closed'),
    -- re-analysis from review (new requirement version while still in review)
    ('requirements_review','requirements_review')
  );
$$;

create function opportunities_guard() returns trigger language plpgsql as $$
begin
  if new.org_id is distinct from old.org_id or new.created_by is distinct from old.created_by then
    raise exception 'immutable column' using errcode = '42501';
  end if;
  if not opportunity_transition_allowed(old.status, new.status) then
    raise exception 'INVALID_STATE: % -> %', old.status, new.status using errcode = 'P0001';
  end if;
  -- Clients may only close; every other transition happens inside definer functions / privileged services.
  if new.status is distinct from old.status and current_user = 'authenticated' and new.status <> 'closed' then
    raise exception 'INVALID_STATE: status is changed by the server' using errcode = '42501';
  end if;
  -- Job description is frozen once analysis has produced a requirement set under review or later.
  if new.description_raw is distinct from old.description_raw and old.status not in ('draft') then
    raise exception 'INVALID_STATE: description locked after analysis' using errcode = 'P0001';
  end if;
  return new;
end $$;
create trigger opportunities_guard before update on opportunities for each row execute function opportunities_guard();

-- ===== Immutable published content (SEC-14, §16.8) =====
create function purge_allowed() returns boolean language sql stable as $$
  select coalesce(current_setting('meritpass.allow_purge', true), '') = 'on'
$$;

create function requirement_sets_guard() returns trigger language plpgsql as $$
begin
  if purge_allowed() then return coalesce(new, old); end if;
  if tg_op = 'DELETE' then
    if old.status <> 'draft' then raise exception 'approved requirement sets are immutable' using errcode = '42501'; end if;
    return old;
  end if;
  if old.status = 'approved' and new.status = 'superseded'
     and (to_jsonb(new) - 'status') = (to_jsonb(old) - 'status') then
    return new;
  end if;
  if old.status <> 'draft' then raise exception 'approved requirement sets are immutable' using errcode = '42501'; end if;
  return new;
end $$;
create trigger requirement_sets_guard before update or delete on requirement_sets
  for each row execute function requirement_sets_guard();

create function requirement_children_guard() returns trigger language plpgsql as $$
declare v_set uuid := coalesce(new.set_id, old.set_id);
begin
  if purge_allowed() then return coalesce(new, old); end if;
  if (select status from requirement_sets where id = v_set) <> 'draft'
     or (tg_op = 'UPDATE' and new.set_id is distinct from old.set_id) then
    raise exception 'requirement set is not editable' using errcode = '42501';
  end if;
  return coalesce(new, old);
end $$;
create trigger requirements_guard before insert or update or delete on requirements
  for each row execute function requirement_children_guard();
create trigger competencies_guard before insert or update or delete on competencies
  for each row execute function requirement_children_guard();

create function assessment_versions_guard() returns trigger language plpgsql as $$
begin
  if purge_allowed() then return coalesce(new, old); end if;
  if tg_op = 'DELETE' then
    if old.status <> 'draft' then raise exception 'published assessment versions are immutable' using errcode = '42501'; end if;
    return old;
  end if;
  if old.status = 'published' and new.status = 'retired'
     and (to_jsonb(new) - 'status') = (to_jsonb(old) - 'status') then
    return new;
  end if;
  if old.status <> 'draft' then raise exception 'published assessment versions are immutable' using errcode = '42501'; end if;
  -- Publishing is only done by publish_assessment_version().
  if new.status <> old.status and current_user = 'authenticated' then
    raise exception 'INVALID_STATE: status is changed by the server' using errcode = '42501';
  end if;
  return new;
end $$;
create trigger assessment_versions_guard before update or delete on assessment_versions
  for each row execute function assessment_versions_guard();

create function version_children_guard() returns trigger language plpgsql as $$
declare v_version uuid;
begin
  if purge_allowed() then return coalesce(new, old); end if;
  if tg_table_name in ('assessment_sections','assessment_items') then
    v_version := coalesce(new.version_id, old.version_id);
  else
    select i.version_id into v_version from assessment_items i where i.id = coalesce(new.item_id, old.item_id);
  end if;
  if (select status from assessment_versions where id = v_version) is distinct from 'draft' then
    raise exception 'assessment version is not editable' using errcode = '42501';
  end if;
  return coalesce(new, old);
end $$;
create trigger assessment_sections_guard before insert or update or delete on assessment_sections
  for each row execute function version_children_guard();
create trigger assessment_items_guard before insert or update or delete on assessment_items
  for each row execute function version_children_guard();
create trigger assessment_item_keys_guard before insert or update or delete on assessment_item_keys
  for each row execute function version_children_guard();
create trigger rubric_criteria_guard before insert or update or delete on rubric_criteria
  for each row execute function version_children_guard();

-- Share links: clients may only revoke (set revoked_at once); everything else immutable.
create function share_links_guard() returns trigger language plpgsql as $$
begin
  if (to_jsonb(new) - 'revoked_at') <> (to_jsonb(old) - 'revoked_at')
     or (old.revoked_at is not null and new.revoked_at is distinct from old.revoked_at) then
    raise exception 'share links can only be revoked' using errcode = '42501';
  end if;
  return new;
end $$;
create trigger share_links_guard before update on share_links for each row execute function share_links_guard();

-- ===== Rate limiting (SEC-09): fixed window, server-side only =====
create function rate_limit_hit(p_key text, p_window_seconds int, p_max int)
returns table(allowed boolean, current_count int, retry_after_seconds int)
language plpgsql security definer set search_path = public as $$
declare v_start timestamptz; v_count int;
begin
  v_start := to_timestamp(floor(extract(epoch from now()) / p_window_seconds) * p_window_seconds);
  insert into rate_limit_buckets(key, window_start, count) values (p_key, v_start, 1)
    on conflict (key, window_start) do update set count = rate_limit_buckets.count + 1
    returning count into v_count;
  allowed := v_count <= p_max;
  current_count := v_count;
  retry_after_seconds := greatest(1, ceil(extract(epoch from (v_start + make_interval(secs => p_window_seconds) - now())))::int);
  return next;
end $$;
revoke execute on function rate_limit_hit from public, anon, authenticated;
grant execute on function rate_limit_hit to service_role;

create function rate_limit_cleanup() returns int language sql security definer set search_path = public as $$
  with d as (delete from rate_limit_buckets where window_start < now() - interval '24 hours' returning 1)
  select count(*)::int from d;
$$;
revoke execute on function rate_limit_cleanup from public, anon, authenticated;
grant execute on function rate_limit_cleanup to service_role;

-- ===== Product events (§29.1): allow-listed names, no free text =====
create function record_product_event(p_name text, p_role text, p_org uuid, p_props jsonb)
returns void language plpgsql security definer set search_path = public as $$
begin
  if p_name not in ('wizard.step_viewed','identity.validation_error','identity.rep_approved',
                    'assessment.started','assessment.autosave_failed','results.viewed','review.evidence_opened') then
    raise exception 'unknown product event' using errcode = '22023';
  end if;
  if exists (select 1 from jsonb_each(coalesce(p_props, '{}')) e
             where jsonb_typeof(e.value) = 'string' and char_length(e.value #>> '{}') > 40) then
    raise exception 'product event props must be enums or counts' using errcode = '22023';
  end if;
  insert into product_events(name, role, org_id, props) values (p_name, p_role, p_org, coalesce(p_props, '{}'));
end $$;
revoke execute on function record_product_event from public, anon, authenticated;
grant execute on function record_product_event to service_role;

-- ===== Consent (S-5) =====
create function grant_consent(p_kind consent_kind, p_policy_version text, p_context jsonb default '{}')
returns uuid language plpgsql security definer set search_path = public as $$
declare v_id uuid;
begin
  if auth.uid() is null then raise exception 'UNAUTHENTICATED' using errcode = '42501'; end if;
  insert into consent_records(user_id, kind, policy_version, context)
  values (auth.uid(), p_kind, p_policy_version, coalesce(p_context, '{}')) returning id into v_id;
  perform write_audit('consent.granted', null, 'consent', v_id, jsonb_build_object('kind', p_kind));
  return v_id;
end $$;

create function withdraw_consent(p_id uuid) returns void
language plpgsql security definer set search_path = public as $$
begin
  update consent_records set withdrawn_at = now()
   where id = p_id and user_id = auth.uid() and withdrawn_at is null;
  if not found then raise exception 'NOT_FOUND' using errcode = 'P0002'; end if;
  perform write_audit('consent.withdrawn', null, 'consent', p_id);
end $$;
revoke execute on function grant_consent, withdraw_consent from public, anon;
grant execute on function grant_consent, withdraw_consent to authenticated;
