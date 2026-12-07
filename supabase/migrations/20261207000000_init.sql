-- =====================================================================
-- PickUp — initial schema
-- Profiles, events (rachas), hypes, check-ins, push subscriptions,
-- reminders, triggers, RLS policies, storage bucket and realtime.
-- =====================================================================

-- ---------------------------------------------------------------------
-- Enums
-- ---------------------------------------------------------------------
create type public.player_position as enum ('point_guard', 'wing', 'center', 'any');
create type public.skill_level     as enum ('casual', 'intermediate', 'competitive');
create type public.game_format     as enum ('3x3', '4x4', '5x5', '21', 'other');
create type public.checkin_status  as enum ('going', 'arrived');

-- ---------------------------------------------------------------------
-- profiles
-- ---------------------------------------------------------------------
create table public.profiles (
  id                   uuid primary key references auth.users (id) on delete cascade,
  username             text unique check (username is null or char_length(username) between 2 and 24),
  avatar_url           text,
  city                 text,
  state                char(2) check (state is null or state ~ '^[A-Z]{2}$'),
  position             public.player_position not null default 'any',
  skill_level          public.skill_level not null default 'casual',
  onboarding_completed boolean not null default false,
  tour_completed       boolean not null default false,
  created_at           timestamptz not null default now(),
  updated_at           timestamptz not null default now(),
  -- city/state are mandatory once onboarding is done (they drive the feed)
  constraint profiles_location_required
    check (not onboarding_completed or (city is not null and state is not null and username is not null))
);

-- ---------------------------------------------------------------------
-- events
-- ---------------------------------------------------------------------
create table public.events (
  id               uuid primary key default gen_random_uuid(),
  creator_id       uuid not null references public.profiles (id) on delete cascade,
  title            text not null check (char_length(title) between 3 and 60),
  rules            text check (rules is null or char_length(rules) <= 1000),
  game_format      public.game_format not null default '5x5',
  city             text not null,
  state            char(2) not null check (state ~ '^[A-Z]{2}$'),
  location_name    text not null check (char_length(location_name) between 2 and 80),
  address          text not null check (char_length(address) between 5 and 200),
  latitude         double precision check (latitude between -90 and 90),
  longitude        double precision check (longitude between -180 and 180),
  starts_at        timestamptz not null,
  duration_minutes integer not null default 120 check (duration_minutes between 15 and 720),
  ends_at          timestamptz not null,
  max_players      integer check (max_players is null or max_players between 2 and 100),
  hype_count       integer not null default 0 check (hype_count >= 0),
  checkin_count    integer not null default 0 check (checkin_count >= 0),
  created_at       timestamptz not null default now(),
  constraint events_coordinates_pair check ((latitude is null) = (longitude is null))
);

create index events_city_feed_idx on public.events (state, city, ends_at, hype_count desc);
create index events_creator_idx   on public.events (creator_id);

-- ---------------------------------------------------------------------
-- event_hypes — one hype per user per event (composite PK)
-- ---------------------------------------------------------------------
create table public.event_hypes (
  event_id   uuid not null references public.events (id) on delete cascade,
  user_id    uuid not null references public.profiles (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (event_id, user_id)
);
create index event_hypes_user_idx on public.event_hypes (user_id);

-- ---------------------------------------------------------------------
-- event_checkins — confirmed players
-- ---------------------------------------------------------------------
create table public.event_checkins (
  event_id   uuid not null references public.events (id) on delete cascade,
  user_id    uuid not null references public.profiles (id) on delete cascade,
  status     public.checkin_status not null default 'going',
  created_at timestamptz not null default now(),
  primary key (event_id, user_id)
);
create index event_checkins_user_idx on public.event_checkins (user_id);

-- ---------------------------------------------------------------------
-- push_subscriptions — one row per browser/device
-- ---------------------------------------------------------------------
create table public.push_subscriptions (
  id         uuid primary key default gen_random_uuid(),
  user_id    uuid not null references public.profiles (id) on delete cascade,
  endpoint   text not null unique,
  p256dh     text not null,
  auth       text not null,
  created_at timestamptz not null default now()
);
create index push_subscriptions_user_idx on public.push_subscriptions (user_id);

-- ---------------------------------------------------------------------
-- event_reminders — scheduled pushes, dispatched by /api/cron/reminders
-- ---------------------------------------------------------------------
create table public.event_reminders (
  event_id     uuid not null references public.events (id) on delete cascade,
  user_id      uuid not null references public.profiles (id) on delete cascade,
  lead_minutes integer not null default 60 check (lead_minutes in (15, 30, 60, 120)),
  remind_at    timestamptz not null,
  sent_at      timestamptz,
  created_at   timestamptz not null default now(),
  primary key (event_id, user_id)
);
create index event_reminders_due_idx on public.event_reminders (remind_at) where sent_at is null;
create index event_reminders_user_idx on public.event_reminders (user_id);

-- =====================================================================
-- Functions & triggers
-- =====================================================================

-- Create a profile row whenever a new auth user signs up.
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.profiles (id, avatar_url)
  values (new.id, new.raw_user_meta_data ->> 'avatar_url')
  on conflict (id) do nothing;
  return new;
end;
$$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- Keep profiles.updated_at fresh.
create or replace function public.touch_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

create trigger profiles_touch_updated_at
  before update on public.profiles
  for each row execute function public.touch_updated_at();

-- Derive ends_at from starts_at + duration (used by the feed filter).
create or replace function public.set_event_ends_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.ends_at := new.starts_at + make_interval(mins => new.duration_minutes);
  return new;
end;
$$;

create trigger events_set_ends_at
  before insert or update of starts_at, duration_minutes on public.events
  for each row execute function public.set_event_ends_at();

-- Maintain events.hype_count (security definer: users cannot write the column).
create or replace function public.sync_event_hype_count()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if tg_op = 'INSERT' then
    update public.events set hype_count = hype_count + 1 where id = new.event_id;
    return new;
  else
    update public.events set hype_count = greatest(hype_count - 1, 0) where id = old.event_id;
    return old;
  end if;
end;
$$;

create trigger event_hypes_sync_count
  after insert or delete on public.event_hypes
  for each row execute function public.sync_event_hype_count();

-- Hypes are only allowed on events that have not ended yet.
create or replace function public.guard_event_hype()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not exists (select 1 from public.events e where e.id = new.event_id and e.ends_at > now()) then
    raise exception 'event_closed' using errcode = 'P0001';
  end if;
  return new;
end;
$$;

create trigger event_hypes_guard
  before insert on public.event_hypes
  for each row execute function public.guard_event_hype();

-- Enforce max_players atomically (row lock on the event) before a check-in.
create or replace function public.guard_event_checkin()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_event public.events%rowtype;
begin
  select * into v_event from public.events where id = new.event_id for update;

  if not found or v_event.ends_at <= now() then
    raise exception 'event_closed' using errcode = 'P0001';
  end if;

  if v_event.max_players is not null and v_event.checkin_count >= v_event.max_players then
    raise exception 'event_full' using errcode = 'P0001';
  end if;

  return new;
end;
$$;

create trigger event_checkins_guard
  before insert on public.event_checkins
  for each row execute function public.guard_event_checkin();

-- Maintain events.checkin_count; drop the reminder when the user leaves.
create or replace function public.sync_event_checkin_count()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if tg_op = 'INSERT' then
    update public.events set checkin_count = checkin_count + 1 where id = new.event_id;
    return new;
  else
    update public.events set checkin_count = greatest(checkin_count - 1, 0) where id = old.event_id;
    delete from public.event_reminders where event_id = old.event_id and user_id = old.user_id;
    return old;
  end if;
end;
$$;

create trigger event_checkins_sync_count
  after insert or delete on public.event_checkins
  for each row execute function public.sync_event_checkin_count();

-- Compute remind_at server-side from the event start (client never sets it).
create or replace function public.set_reminder_time()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_starts_at timestamptz;
begin
  select starts_at into v_starts_at from public.events where id = new.event_id;
  if v_starts_at is null then
    raise exception 'event_not_found' using errcode = 'P0001';
  end if;
  new.remind_at := v_starts_at - make_interval(mins => new.lead_minutes);
  new.sent_at := null;
  return new;
end;
$$;

create trigger event_reminders_set_time
  before insert or update of lead_minutes on public.event_reminders
  for each row execute function public.set_reminder_time();

-- Reschedule pending reminders when the organizer moves the game.
create or replace function public.reschedule_event_reminders()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  update public.event_reminders
     set remind_at = new.starts_at - make_interval(mins => lead_minutes),
         sent_at = null
   where event_id = new.id;
  return new;
end;
$$;

create trigger events_reschedule_reminders
  after update of starts_at on public.events
  for each row
  when (old.starts_at is distinct from new.starts_at)
  execute function public.reschedule_event_reminders();

-- Registers a browser push endpoint for the current user. An endpoint is per
-- browser profile, so on a shared phone it is transferred to whoever enabled it last.
create or replace function public.claim_push_subscription(p_endpoint text, p_p256dh text, p_auth text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user uuid := auth.uid();
begin
  if v_user is null then
    raise exception 'not_authenticated' using errcode = '42501';
  end if;
  if p_endpoint !~ '^https://' then
    raise exception 'invalid_endpoint' using errcode = '22023';
  end if;

  insert into public.push_subscriptions (user_id, endpoint, p256dh, auth)
  values (v_user, p_endpoint, p_p256dh, p_auth)
  on conflict (endpoint) do update
    set user_id = excluded.user_id, p256dh = excluded.p256dh, auth = excluded.auth;
end;
$$;

revoke execute on function public.claim_push_subscription(text, text, text) from public, anon;
grant execute on function public.claim_push_subscription(text, text, text) to authenticated;

-- =====================================================================
-- Row Level Security
-- =====================================================================
alter table public.profiles           enable row level security;
alter table public.events             enable row level security;
alter table public.event_hypes        enable row level security;
alter table public.event_checkins     enable row level security;
alter table public.push_subscriptions enable row level security;
alter table public.event_reminders    enable row level security;

-- profiles: any signed-in player can see profiles; only the owner edits.
create policy "profiles are readable by authenticated users"
  on public.profiles for select to authenticated using (true);
create policy "users update their own profile"
  on public.profiles for update to authenticated
  using ((select auth.uid()) = id) with check ((select auth.uid()) = id);

-- events
create policy "events are readable by authenticated users"
  on public.events for select to authenticated using (true);
create policy "users create events as themselves"
  on public.events for insert to authenticated
  with check ((select auth.uid()) = creator_id);
create policy "creators update their events"
  on public.events for update to authenticated
  using ((select auth.uid()) = creator_id) with check ((select auth.uid()) = creator_id);
create policy "creators delete their events"
  on public.events for delete to authenticated
  using ((select auth.uid()) = creator_id);

-- Counters (hype_count, checkin_count) and ends_at are trigger-managed:
-- clients may only write the editable columns.
revoke insert, update on public.events from anon, authenticated;
grant insert (creator_id, title, rules, game_format, city, state, location_name, address,
              latitude, longitude, starts_at, duration_minutes, max_players)
  on public.events to authenticated;
grant update (title, rules, game_format, location_name, address,
              latitude, longitude, starts_at, duration_minutes, max_players)
  on public.events to authenticated;

-- event_hypes: insert-only, one per user (PK). No update/delete policy.
create policy "hypes are readable by authenticated users"
  on public.event_hypes for select to authenticated using (true);
create policy "users hype as themselves"
  on public.event_hypes for insert to authenticated
  with check ((select auth.uid()) = user_id);

-- event_checkins
create policy "checkins are readable by authenticated users"
  on public.event_checkins for select to authenticated using (true);
create policy "users check in as themselves"
  on public.event_checkins for insert to authenticated
  with check ((select auth.uid()) = user_id);
create policy "users update their own checkin"
  on public.event_checkins for update to authenticated
  using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy "users cancel their own checkin"
  on public.event_checkins for delete to authenticated
  using ((select auth.uid()) = user_id);

-- push_subscriptions: private to the owner.
create policy "users manage their push subscriptions"
  on public.push_subscriptions for all to authenticated
  using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);

-- event_reminders: private to the owner, only for games they checked in to.
create policy "users read their reminders"
  on public.event_reminders for select to authenticated
  using ((select auth.uid()) = user_id);
create policy "users create reminders for their checkins"
  on public.event_reminders for insert to authenticated
  with check (
    (select auth.uid()) = user_id
    and exists (
      select 1 from public.event_checkins c
      where c.event_id = event_reminders.event_id and c.user_id = (select auth.uid())
    )
  );
create policy "users update their reminders"
  on public.event_reminders for update to authenticated
  using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy "users delete their reminders"
  on public.event_reminders for delete to authenticated
  using ((select auth.uid()) = user_id);

revoke update on public.event_reminders from anon, authenticated;
grant update (lead_minutes) on public.event_reminders to authenticated;

-- =====================================================================
-- Storage — public avatars bucket, each user writes only in <uid>/
-- =====================================================================
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('avatars', 'avatars', true, 2097152, array['image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do nothing;

create policy "users upload their own avatar"
  on storage.objects for insert to authenticated
  with check (bucket_id = 'avatars' and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy "users update their own avatar"
  on storage.objects for update to authenticated
  using (bucket_id = 'avatars' and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy "users delete their own avatar"
  on storage.objects for delete to authenticated
  using (bucket_id = 'avatars' and (storage.foldername(name))[1] = (select auth.uid())::text);

-- =====================================================================
-- Realtime — live hype / check-in counters
-- =====================================================================
alter publication supabase_realtime add table public.events;
alter publication supabase_realtime add table public.event_checkins;
