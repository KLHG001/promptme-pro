-- Track 3 — PromptMe Professional (3F Strategies LLC)
-- Bridges onto MasterVault dembqefiyfcctjqiepij without breaking pre-existing
-- professional_profiles / professional_directory_listings / professional_matches tables.
--
-- Tables added:
--   1. public.pro_mirrored_intakes        — Practitioner/LEE mirrored Nquizzy onboarding
--   2. public.pro_credential_verifications — License, CMS NPPES NPI & Founding LEE verification
--   3. public.pro_urgent_pledges          — Weekly Urgent Text/Call On-Call pledge blocks
--   4. public.pro_match_requests          — Consent-scoped Seeker -> Pro intro inbox
--   5. public.pro_yield_events            — Yield Points & Ecosystem Mileage ledger (Track 3)
--
-- Idempotent. Safe to run multiple times in Supabase SQL Editor.

-- 1. Mirrored Nquizzy Practitioner & L.E.E. Intake
create table if not exists public.pro_mirrored_intakes (
  user_id                uuid primary key references auth.users(id) on delete cascade,
  contact_id             uuid references public.contacts(id) on delete set null,
  display_name           text not null default '',
  role_kind              text not null default 'lee' check (role_kind in ('licensed', 'coach', 'lee')),
  headline               text not null default '',
  bio                    text not null default '',
  location_city          text not null default '',
  location_state         text not null default '',
  remote_available       boolean not null default true,
  accepting_clients      boolean not null default true,
  sliding_scale          boolean not null default false,
  zero_jargon_pledge     boolean not null default true,
  rate_label             text not null default '',
  love_pacing            text not null default '',
  here_pacing            text not null default '',
  live_pacing            text not null default '',
  communication_styles   text[] not null default '{}',
  communication_channels text[] not null default '{}',
  neuro_familiarity      jsonb not null default '{}'::jsonb,
  lived_domains          text[] not null default '{}',
  verification_status    text not null default 'pending_review'
                         check (verification_status in ('unverified', 'pending_review', 'npi_matched_pending_board', 'verified_license', 'verified_coach', 'certified_lee')),
  yield_points           integer not null default 0,
  yield_tier             text not null default 'Explorer' check (yield_tier in ('Explorer', 'Educator', 'Founding Pro')),
  featured_boost         boolean not null default false,
  directory_visible      boolean not null default false,
  urgent_phone           text,
  urgent_sms_enabled     boolean not null default false,
  urgent_call_enabled    boolean not null default false,
  onboarding_completed   boolean not null default false,
  updated_at             timestamptz not null default now(),
  created_at             timestamptz not null default now()
);

create index if not exists pro_mirrored_intakes_visible_idx
  on public.pro_mirrored_intakes (directory_visible, verification_status);

alter table public.pro_mirrored_intakes enable row level security;
drop policy if exists "Public read visible pro intakes" on public.pro_mirrored_intakes;
create policy "Public read visible pro intakes"
  on public.pro_mirrored_intakes for select
  using (directory_visible = true or auth.uid() = user_id);

drop policy if exists "Practitioner manages own mirrored intake" on public.pro_mirrored_intakes;
create policy "Practitioner manages own mirrored intake"
  on public.pro_mirrored_intakes for all to authenticated
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

-- 2. License & Credential Verification Engine
create table if not exists public.pro_credential_verifications (
  id                   uuid primary key default gen_random_uuid(),
  user_id              uuid not null references auth.users(id) on delete cascade,
  pathway              text not null check (pathway in ('licensed', 'coach', 'lee')),
  license_type         text,
  license_number       text,
  issuing_state        text,
  npi_number           text,
  npi_lookup_status    text not null default 'not_checked',
  npi_registry_payload jsonb,
  certification_org    text,
  certification_id     text,
  is_founding_lee      boolean not null default false,
  non_clinical_attested boolean not null default false,
  review_status        text not null default 'pending_review'
                       check (review_status in ('unverified', 'pending_review', 'npi_matched_pending_board', 'verified_license', 'verified_coach', 'certified_lee', 'rejected')),
  reviewer_notes       text,
  verified_at          timestamptz,
  updated_at           timestamptz not null default now(),
  created_at           timestamptz not null default now(),
  unique (user_id)
);

alter table public.pro_credential_verifications enable row level security;
drop policy if exists "Practitioner manages own verification" on public.pro_credential_verifications;
create policy "Practitioner manages own verification"
  on public.pro_credential_verifications for all to authenticated
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

-- 3. Dedicated Urgent Text / Call Pledge Scheduler
create table if not exists public.pro_urgent_pledges (
  id            uuid primary key default gen_random_uuid(),
  user_id       uuid not null references auth.users(id) on delete cascade,
  day_of_week   smallint not null check (day_of_week between 0 and 6),
  start_time    text not null, -- 'HH:MM' 24h
  end_time      text not null, -- 'HH:MM' 24h
  timezone      text not null default 'America/Chicago',
  channel       text not null default 'both' check (channel in ('sms', 'call', 'both')),
  is_active     boolean not null default true,
  created_at    timestamptz not null default now()
);

create index if not exists pro_urgent_pledges_user_idx
  on public.pro_urgent_pledges (user_id, is_active);

alter table public.pro_urgent_pledges enable row level security;
drop policy if exists "Public read active pledges of visible pros" on public.pro_urgent_pledges;
create policy "Public read active pledges of visible pros"
  on public.pro_urgent_pledges for select
  using (
    auth.uid() = user_id
    or exists (
      select 1 from public.pro_mirrored_intakes p
      where p.user_id = pro_urgent_pledges.user_id and p.directory_visible = true
    )
  );

drop policy if exists "Practitioner manages own urgent pledges" on public.pro_urgent_pledges;
create policy "Practitioner manages own urgent pledges"
  on public.pro_urgent_pledges for all to authenticated
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

-- 4. Consent-Scoped Member <-> Practitioner Match Inbox
create table if not exists public.pro_match_requests (
  id                     uuid primary key default gen_random_uuid(),
  member_user_id         uuid references auth.users(id) on delete set null,
  member_contact_id      uuid references public.contacts(id) on delete set null,
  practitioner_user_id   uuid not null references auth.users(id) on delete cascade,
  member_alias           text not null,
  consented_mode         text check (consented_mode in ('love', 'here', 'live')),
  consented_mood_score   smallint check (consented_mood_score between 1 and 10),
  consented_sda_highlights text[] not null default '{}',
  match_score            smallint not null default 0,
  match_reasons          text[] not null default '{}',
  preferred_channel      text not null default 'Video',
  member_note            text not null default '',
  status                 text not null default 'pending' check (status in ('pending', 'accepted', 'declined', 'completed')),
  created_at             timestamptz not null default now(),
  updated_at             timestamptz not null default now()
);

create index if not exists pro_match_requests_pro_idx
  on public.pro_match_requests (practitioner_user_id, status, created_at desc);

alter table public.pro_match_requests enable row level security;
drop policy if exists "Members view or send own match requests" on public.pro_match_requests;
create policy "Members view or send own match requests"
  on public.pro_match_requests for select to authenticated
  using (auth.uid() = member_user_id or auth.uid() = practitioner_user_id);

drop policy if exists "Members create match requests" on public.pro_match_requests;
create policy "Members create match requests"
  on public.pro_match_requests for insert to authenticated
  with check (auth.uid() = member_user_id);

drop policy if exists "Practitioners update incoming match requests" on public.pro_match_requests;
create policy "Practitioners update incoming match requests"
  on public.pro_match_requests for update to authenticated
  using (auth.uid() = practitioner_user_id)
  with check (auth.uid() = practitioner_user_id);

-- 5. Yield Points & Mileage Event Ledger
create table if not exists public.pro_yield_events (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null references auth.users(id) on delete cascade,
  event_key   text not null,
  label       text not null,
  points      integer not null,
  ref_id      text not null,
  created_at  timestamptz not null default now(),
  unique (user_id, event_key, ref_id)
);

alter table public.pro_yield_events enable row level security;
drop policy if exists "Practitioner reads own yield events" on public.pro_yield_events;
create policy "Practitioner reads own yield events"
  on public.pro_yield_events for select to authenticated
  using (auth.uid() = user_id);

drop policy if exists "Practitioner logs own yield events" on public.pro_yield_events;
create policy "Practitioner logs own yield events"
  on public.pro_yield_events for insert to authenticated
  with check (auth.uid() = user_id);

notify pgrst, 'reload schema';
