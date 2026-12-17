-- =============================================================================
-- CampusStrangers - Idempotent Supabase Database Schema
-- Run this entire script in the Supabase SQL Editor.
-- Zero accounts, zero IP columns, zero persistent chat history.
-- =============================================================================

-- 1) Extension check
create extension if not exists pgcrypto;

-- 2) Ephemeral matchmaking queue
create table if not exists public.waiting_queue (
  client_id uuid primary key,
  gender text not null default 'unspecified' check (gender in ('male', 'female', 'unspecified')),
  preference text not null default 'any' check (preference in ('any', 'male', 'female')),
  last_partner_id uuid,
  updated_at timestamptz not null default now()
);

-- Ensure existing installations smoothly upgrade the gender constraint if re-run
do $$
declare
  v_conname text;
begin
  alter table public.waiting_queue
    alter column gender set default 'unspecified';

  for v_conname in
    select c.conname
    from pg_constraint c
    join pg_class t on t.oid = c.conrelid
    join pg_namespace n on n.oid = t.relnamespace
    where n.nspname = 'public'
      and t.relname = 'waiting_queue'
      and c.contype = 'c'
      and pg_get_constraintdef(c.oid) ilike '%gender%'
  loop
    execute format('alter table public.waiting_queue drop constraint %I', v_conname);
  end loop;

  alter table public.waiting_queue
    add constraint waiting_queue_gender_check
    check (gender in ('male', 'female', 'unspecified'));
end;
$$;

create index if not exists idx_waiting_queue_updated_at
  on public.waiting_queue (updated_at);

alter table public.waiting_queue enable row level security;

-- Strictly deny direct client/PostgREST access; only service_role operates on this table.
revoke all on table public.waiting_queue from public, anon, authenticated;
grant select, insert, update, delete on table public.waiting_queue to service_role;

-- 3) Abuse & safety reports (only populated when a user explicitly submits a report)
create table if not exists public.reports (
  id uuid primary key default gen_random_uuid(),
  reporter_id uuid not null,
  reported_id uuid,
  room_id uuid,
  reason text not null check (reason in ('harassment', 'explicit', 'spam', 'doxxing', 'other')),
  details text check (details is null or char_length(details) <= 500),
  messages jsonb not null default '[]'::jsonb check (
    jsonb_typeof(messages) = 'array' and jsonb_array_length(messages) <= 25
  ),
  created_at timestamptz not null default now()
);

create index if not exists idx_reports_reporter_created_at
  on public.reports (reporter_id, created_at desc);

alter table public.reports enable row level security;

revoke all on table public.reports from public, anon, authenticated;
grant select, insert on table public.reports to service_role;

-- 4) Atomic matchmaking RPC
create or replace function public.match_stranger(
  p_client_id uuid,
  p_gender text default 'unspecified',
  p_preference text default 'any',
  p_last_partner_id uuid default null,
  p_is_heartbeat boolean default false
)
returns table (
  matched boolean,
  status text,
  room_id uuid,
  partner_id uuid,
  partner_gender text
)
language plpgsql
security definer
set search_path = public
as $$
#variable_conflict use_column
declare
  v_gender text;
  v_preference text;
  v_partner_id uuid;
  v_partner_gender text;
  v_room_id uuid;
begin
  if p_client_id is null then
    raise exception 'p_client_id is required';
  end if;

  v_gender := coalesce(nullif(trim(p_gender), ''), 'unspecified');
  v_preference := coalesce(nullif(trim(p_preference), ''), 'any');

  if v_gender not in ('male', 'female', 'unspecified') then
    raise exception 'Invalid p_gender value';
  end if;

  if v_preference not in ('any', 'male', 'female') then
    raise exception 'Invalid p_preference value';
  end if;

  -- Serialize matchmaking transactions to prevent double-match / dual-room races.
  perform pg_advisory_xact_lock(73920144);

  -- Evict abandoned queue entries older than 35 seconds.
  delete from public.waiting_queue w
  where w.updated_at < now() - interval '35 seconds';

  -- Heartbeat guard: if a waiting client's row is already gone, they were either
  -- just matched by another caller (signal broadcast in flight) or expired.
  -- Do NOT re-insert them into the queue during a heartbeat.
  if coalesce(p_is_heartbeat, false) then
    if not exists (
      select 1
      from public.waiting_queue w
      where w.client_id = p_client_id
    ) then
      return query
      select false, 'already_matched'::text, null::uuid, null::uuid, null::text;
      return;
    end if;
  end if;

  -- Find the longest-waiting mutually compatible partner, avoiding immediate rematches.
  select w.client_id, w.gender
    into v_partner_id, v_partner_gender
  from public.waiting_queue w
  where w.client_id <> p_client_id
    and (p_last_partner_id is null or w.client_id <> p_last_partner_id)
    and (w.last_partner_id is null or w.last_partner_id <> p_client_id)
    and (v_preference = 'any' or w.gender = v_preference)
    and (w.preference = 'any' or w.preference = v_gender)
  order by w.updated_at asc
  limit 1
  for update;

  if v_partner_id is not null then
    delete from public.waiting_queue w
    where w.client_id in (v_partner_id, p_client_id);

    v_room_id := gen_random_uuid();

    return query
    select true, 'matched'::text, v_room_id, v_partner_id, v_partner_gender;
    return;
  end if;

  -- No compatible waiter yet: insert or refresh caller timestamp in queue.
  insert into public.waiting_queue (
    client_id,
    gender,
    preference,
    last_partner_id,
    updated_at
  )
  values (
    p_client_id,
    v_gender,
    v_preference,
    p_last_partner_id,
    now()
  )
  on conflict (client_id) do update
    set gender = excluded.gender,
        preference = excluded.preference,
        last_partner_id = excluded.last_partner_id,
        updated_at = now();

  return query
  select false, 'waiting'::text, null::uuid, null::uuid, null::text;
  return;
end;
$$;

revoke all on function public.match_stranger(uuid, text, text, uuid, boolean)
  from public, anon, authenticated;
grant execute on function public.match_stranger(uuid, text, text, uuid, boolean)
  to service_role;
