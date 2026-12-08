-- =====================================================================
-- Improvements: cancel/edit rachas, weekly series, waitlist, "cheguei",
-- notification outbox, new-racha alerts, rate limits, admin moderation,
-- public event preview.
-- Requires 20261208000000_checkin_waitlist_status.sql to be applied first.
-- =====================================================================

-- ---------------------------------------------------------------------
-- Columns
-- ---------------------------------------------------------------------
alter table public.events
  add column cancelled_at timestamptz,
  add column series_id uuid;
create index events_series_idx on public.events (series_id) where series_id is not null;

alter table public.profiles
  add column notify_new_events boolean not null default false,
  add column is_admin boolean not null default false;
create index profiles_city_alerts_idx on public.profiles (state, city) where notify_new_events;

-- ---------------------------------------------------------------------
-- Column grants
-- profiles: players must never be able to flip is_admin on themselves.
-- ---------------------------------------------------------------------
revoke update on public.profiles from anon, authenticated;
grant update (username, avatar_url, city, state, position, skill_level,
              onboarding_completed, tour_completed, notify_new_events)
  on public.profiles to authenticated;

grant insert (series_id) on public.events to authenticated;
grant update (cancelled_at) on public.events to authenticated;

revoke update on public.event_checkins from anon, authenticated;
grant update (status) on public.event_checkins to authenticated;

-- ---------------------------------------------------------------------
-- Notification outbox — filled by triggers, drained by /api/cron/reminders
-- (service role only: RLS on, no policies).
-- ---------------------------------------------------------------------
create table public.notification_outbox (
  id         bigint generated always as identity primary key,
  user_id    uuid not null references public.profiles (id) on delete cascade,
  payload    jsonb not null,
  created_at timestamptz not null default now(),
  sent_at    timestamptz
);
create index notification_outbox_pending_idx on public.notification_outbox (created_at) where sent_at is null;
create index notification_outbox_user_idx on public.notification_outbox (user_id);
alter table public.notification_outbox enable row level security;

-- Queue a push for one user, only if they have at least one device registered.
create or replace function public.enqueue_notification(
  p_user uuid, p_title text, p_body text, p_path text, p_tag text
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if exists (select 1 from public.push_subscriptions s where s.user_id = p_user) then
    insert into public.notification_outbox (user_id, payload)
    values (p_user, jsonb_build_object('title', p_title, 'body', p_body, 'path', p_path, 'tag', p_tag));
  end if;
end;
$$;

-- ---------------------------------------------------------------------
-- Blocked media (admin decisions) + threshold rule
-- ---------------------------------------------------------------------
create table public.blocked_media (
  media_url   text primary key,
  target_type public.media_target not null,
  target_id   uuid not null,
  blocked_by  uuid references public.profiles (id) on delete set null,
  created_at  timestamptz not null default now()
);
alter table public.blocked_media enable row level security;

create or replace function public.is_media_blocked(p_url text)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select p_url is not null and (
    exists (select 1 from public.blocked_media b where b.media_url = p_url)
    or (select count(distinct reporter_id) from public.media_reports where media_url = p_url) >= 3
  );
$$;

-- ---------------------------------------------------------------------
-- Hype: no hype on cancelled or finished rachas
-- ---------------------------------------------------------------------
create or replace function public.guard_event_hype()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not exists (
    select 1 from public.events e
    where e.id = new.event_id and e.ends_at > now() and e.cancelled_at is null
  ) then
    raise exception 'event_closed' using errcode = 'P0001';
  end if;
  return new;
end;
$$;

-- ---------------------------------------------------------------------
-- Check-in: full rachas put new players on the waitlist instead of failing.
-- The server decides the status; whatever the client sends is ignored.
-- ---------------------------------------------------------------------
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

  if not found or v_event.ends_at <= now() or v_event.cancelled_at is not null then
    raise exception 'event_closed' using errcode = 'P0001';
  end if;

  if v_event.max_players is not null and v_event.checkin_count >= v_event.max_players then
    new.status := 'waitlisted';
  else
    new.status := 'going';
  end if;
  return new;
end;
$$;

-- Allowed status changes. Players may only go 'going' -> 'arrived', and only
-- around kick-off. Waitlist promotion happens inside security definer code.
create or replace function public.guard_checkin_update()
returns trigger
language plpgsql
set search_path = ''
as $$
declare
  v_event public.events%rowtype;
begin
  if new.status = old.status then
    return new;
  end if;

  if current_user in ('authenticated', 'anon') then
    if not (old.status = 'going' and new.status = 'arrived') then
      raise exception 'invalid_status_change' using errcode = 'P0001';
    end if;
    select * into v_event from public.events where id = new.event_id;
    if v_event.cancelled_at is not null
       or now() < v_event.starts_at - interval '30 minutes'
       or now() > v_event.ends_at then
      raise exception 'arrival_window_closed' using errcode = 'P0001';
    end if;
  end if;
  return new;
end;
$$;

create trigger event_checkins_guard_update
  before update of status on public.event_checkins
  for each row execute function public.guard_checkin_update();

-- Promote waitlisted players while there are free spots (FIFO).
create or replace function public.promote_waitlist(p_event uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_event public.events%rowtype;
  v_next  public.event_checkins%rowtype;
begin
  loop
    select * into v_event from public.events where id = p_event for update;
    exit when not found
      or v_event.cancelled_at is not null
      or v_event.ends_at <= now()
      or (v_event.max_players is not null and v_event.checkin_count >= v_event.max_players);

    select * into v_next from public.event_checkins
     where event_id = p_event and status = 'waitlisted'
     order by created_at
     limit 1
     for update skip locked;
    exit when not found;

    update public.event_checkins set status = 'going'
     where event_id = v_next.event_id and user_id = v_next.user_id;

    perform public.enqueue_notification(
      v_next.user_id,
      '🙌 Abriu vaga: você está dentro!',
      v_event.title || ' — você saiu da lista de espera.',
      '/events/' || p_event,
      'waitlist-' || p_event
    );
  end loop;
end;
$$;

-- checkin_count counts only confirmed players (going/arrived), never the waitlist.
create or replace function public.sync_event_checkin_count()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if tg_op = 'INSERT' then
    if new.status <> 'waitlisted' then
      update public.events set checkin_count = checkin_count + 1 where id = new.event_id;
    end if;
    return new;
  elsif tg_op = 'UPDATE' then
    if old.status = 'waitlisted' and new.status <> 'waitlisted' then
      update public.events set checkin_count = checkin_count + 1 where id = new.event_id;
    end if;
    return new;
  else
    delete from public.event_reminders where event_id = old.event_id and user_id = old.user_id;
    if old.status <> 'waitlisted' then
      update public.events set checkin_count = greatest(checkin_count - 1, 0) where id = old.event_id;
      perform public.promote_waitlist(old.event_id);
    end if;
    return old;
  end if;
end;
$$;

drop trigger event_checkins_sync_count on public.event_checkins;
create trigger event_checkins_sync_count
  after insert or delete or update of status on public.event_checkins
  for each row execute function public.sync_event_checkin_count();

-- Reminders only for confirmed players.
drop policy "users create reminders for their checkins" on public.event_reminders;
create policy "users create reminders for their checkins"
  on public.event_reminders for insert to authenticated
  with check (
    (select auth.uid()) = user_id
    and exists (
      select 1 from public.event_checkins c
      where c.event_id = event_reminders.event_id
        and c.user_id = (select auth.uid())
        and c.status <> 'waitlisted'
    )
  );

-- ---------------------------------------------------------------------
-- Events: rate limit, cancel rules and change notifications
-- ---------------------------------------------------------------------
create or replace function public.guard_event_insert()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if (select count(*) from public.events
       where creator_id = new.creator_id and created_at > now() - interval '24 hours') >= 20 then
    raise exception 'rate_limited' using errcode = 'P0001';
  end if;
  new.cancelled_at := null;
  return new;
end;
$$;

create trigger events_guard_insert
  before insert on public.events
  for each row execute function public.guard_event_insert();

-- Cancelled rachas are frozen for players; the cancel timestamp is always server
-- time. Internal maintenance (counters, take-downs) runs as the function owner
-- and is not blocked. SECURITY INVOKER on purpose: current_user is the caller.
create or replace function public.guard_event_update()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if current_user not in ('authenticated', 'anon') then
    return new;
  end if;
  if old.cancelled_at is not null then
    raise exception 'event_cancelled' using errcode = 'P0001';
  end if;
  if new.cancelled_at is not null then
    new.cancelled_at := now();
  end if;
  return new;
end;
$$;

create trigger events_guard_update
  before update on public.events
  for each row
  when (old.cancelled_at is not null or new.cancelled_at is distinct from old.cancelled_at)
  execute function public.guard_event_update();

create or replace function public.after_event_update()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_player record;
  v_when text := to_char(new.starts_at at time zone 'America/Sao_Paulo', 'DD/MM "às" HH24:MI');
begin
  -- Cancelled: warn everyone on the list (confirmed + waitlist) and drop reminders.
  if old.cancelled_at is null and new.cancelled_at is not null then
    for v_player in
      select user_id from public.event_checkins where event_id = new.id and user_id <> new.creator_id
    loop
      perform public.enqueue_notification(
        v_player.user_id, '❌ Racha cancelado', new.title || ' (' || v_when || ') foi cancelado pelo organizador.',
        '/events/' || new.id, 'cancel-' || new.id
      );
    end loop;
    delete from public.event_reminders where event_id = new.id;
    return new;
  end if;

  -- Moved: tell confirmed players the new time.
  if new.starts_at is distinct from old.starts_at then
    for v_player in
      select user_id from public.event_checkins
       where event_id = new.id and status <> 'waitlisted' and user_id <> new.creator_id
    loop
      perform public.enqueue_notification(
        v_player.user_id, '🕒 Racha com novo horário', new.title || ' agora é ' || v_when || '.',
        '/events/' || new.id, 'moved-' || new.id
      );
    end loop;
  end if;

  -- More spots: pull people from the waitlist.
  if new.max_players is distinct from old.max_players then
    perform public.promote_waitlist(new.id);
  end if;
  return new;
end;
$$;

create trigger events_after_update
  after update of cancelled_at, starts_at, max_players on public.events
  for each row execute function public.after_event_update();

-- New racha alert for players of the same city who opted in (once per series).
create or replace function public.notify_new_event()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_player record;
begin
  -- Only the earliest game of a series alerts. A series is inserted in one
  -- statement, so every sibling is already visible here: compare by start time.
  if new.series_id is not null and exists (
    select 1 from public.events e
     where e.series_id = new.series_id and e.id <> new.id
       and (e.starts_at, e.id) < (new.starts_at, new.id)
  ) then
    return new;
  end if;

  for v_player in
    select p.id from public.profiles p
     where p.notify_new_events
       and p.city = new.city and p.state = new.state
       and p.id <> new.creator_id
  loop
    perform public.enqueue_notification(
      v_player.id,
      '🏀 Racha novo em ' || new.city,
      new.title || ' — ' || to_char(new.starts_at at time zone 'America/Sao_Paulo', 'DD/MM "às" HH24:MI')
        || ' · ' || new.location_name,
      '/events/' || new.id,
      'new-' || new.id
    );
  end loop;
  return new;
end;
$$;

create trigger events_notify_new
  after insert on public.events
  for each row execute function public.notify_new_event();

-- ---------------------------------------------------------------------
-- Reports: eligibility + rate limit; owner is told when a photo comes down
-- ---------------------------------------------------------------------
create or replace function public.guard_media_report()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_owner     uuid;
  v_url       text;
  v_confirmed timestamptz;
  v_created   timestamptz;
begin
  -- Anti-brigading: confirmed e-mail, account older than 24h, max 10 reports/day.
  select email_confirmed_at, created_at into v_confirmed, v_created from auth.users where id = new.reporter_id;
  if v_confirmed is null or v_created > now() - interval '24 hours' then
    raise exception 'reporter_not_eligible' using errcode = 'P0001';
  end if;
  if (select count(*) from public.media_reports
       where reporter_id = new.reporter_id and created_at > now() - interval '24 hours') >= 10 then
    raise exception 'rate_limited' using errcode = 'P0001';
  end if;

  if new.target_type = 'event_banner' then
    select creator_id, banner_url into v_owner, v_url from public.events where id = new.target_id;
  else
    select id, avatar_url into v_owner, v_url from public.profiles where id = new.target_id;
  end if;

  if v_url is null or v_url <> new.media_url then
    raise exception 'media_changed' using errcode = 'P0001';
  end if;
  if v_owner = new.reporter_id then
    raise exception 'own_media' using errcode = 'P0001';
  end if;
  return new;
end;
$$;

-- Takes a photo down and tells its owner. Shared by reports and admins.
create or replace function public.take_down_media(p_type public.media_target, p_target uuid, p_url text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_owner uuid;
  v_path  text;
begin
  if p_type = 'event_banner' then
    update public.events set banner_url = null
     where id = p_target and banner_url = p_url
    returning creator_id, '/events/' || id into v_owner, v_path;
  else
    update public.profiles set avatar_url = null
     where id = p_target and avatar_url = p_url
    returning id, '/profile' into v_owner, v_path;
  end if;

  if v_owner is not null then
    perform public.enqueue_notification(
      v_owner,
      'Sua foto foi removida',
      case when p_type = 'event_banner'
        then 'O banner do seu racha foi denunciado pela galera e saiu do ar.'
        else 'Sua foto de perfil foi denunciada pela galera e saiu do ar.' end,
      v_path,
      'media-removed-' || p_target
    );
  end if;
end;
$$;

create or replace function public.apply_media_report()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if public.is_media_blocked(new.media_url) then
    perform public.take_down_media(new.target_type, new.target_id, new.media_url);
  end if;
  return new;
end;
$$;

-- ---------------------------------------------------------------------
-- Admin moderation RPCs (is_admin is set manually in the dashboard)
-- ---------------------------------------------------------------------
create or replace function public.assert_admin()
returns void
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if not exists (select 1 from public.profiles where id = auth.uid() and is_admin) then
    raise exception 'forbidden' using errcode = '42501';
  end if;
end;
$$;

create or replace function public.admin_list_reported_media()
returns table (
  media_url        text,
  target_type      public.media_target,
  target_id        uuid,
  owner_username   text,
  report_count     bigint,
  reasons          public.report_reason[],
  details          text[],
  last_reported_at timestamptz,
  is_live          boolean,
  is_blocked       boolean
)
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  perform public.assert_admin();
  return query
  select r.media_url,
         r.target_type,
         r.target_id,
         coalesce(
           (select p.username from public.events e join public.profiles p on p.id = e.creator_id
             where r.target_type = 'event_banner' and e.id = r.target_id),
           (select p.username from public.profiles p where r.target_type = 'avatar' and p.id = r.target_id)
         ),
         count(distinct r.reporter_id),
         array_agg(distinct r.reason),
         array_remove(array_agg(r.details), null),
         max(r.created_at),
         coalesce(
           (select e.banner_url = r.media_url from public.events e
             where r.target_type = 'event_banner' and e.id = r.target_id),
           (select p.avatar_url = r.media_url from public.profiles p
             where r.target_type = 'avatar' and p.id = r.target_id),
           false
         ),
         exists (select 1 from public.blocked_media b where b.media_url = r.media_url)
    from public.media_reports r
   group by r.media_url, r.target_type, r.target_id
   order by max(r.created_at) desc
   limit 200;
end;
$$;

-- p_action: 'remove' (take down + block for good) or 'restore' (clear reports, put it back).
create or replace function public.admin_resolve_media(p_url text, p_action text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_type   public.media_target;
  v_target uuid;
begin
  perform public.assert_admin();

  select target_type, target_id into v_type, v_target from public.media_reports where media_url = p_url limit 1;
  if v_type is null then
    select target_type, target_id into v_type, v_target from public.blocked_media where media_url = p_url;
  end if;
  if v_type is null then
    raise exception 'not_found' using errcode = 'P0002';
  end if;

  if p_action = 'remove' then
    insert into public.blocked_media (media_url, target_type, target_id, blocked_by)
    values (p_url, v_type, v_target, auth.uid())
    on conflict (media_url) do nothing;
    perform public.take_down_media(v_type, v_target, p_url);
  elsif p_action = 'restore' then
    delete from public.blocked_media where media_url = p_url;
    delete from public.media_reports where media_url = p_url;
    if v_type = 'event_banner' then
      update public.events set banner_url = p_url where id = v_target and banner_url is null and cancelled_at is null;
    else
      update public.profiles set avatar_url = p_url where id = v_target and avatar_url is null;
    end if;
  else
    raise exception 'invalid_action' using errcode = '22023';
  end if;
end;
$$;

-- ---------------------------------------------------------------------
-- Public preview for shared links (no login). Only what the card shows.
-- ---------------------------------------------------------------------
create or replace function public.get_public_event(p_id uuid)
returns table (
  id               uuid,
  title            text,
  game_format      public.game_format,
  city             text,
  state            char(2),
  location_name    text,
  address          text,
  latitude         double precision,
  longitude        double precision,
  starts_at        timestamptz,
  ends_at          timestamptz,
  max_players      integer,
  banner_url       text,
  hype_count       integer,
  checkin_count    integer,
  cancelled_at     timestamptz,
  creator_username text
)
language sql
stable
security definer
set search_path = ''
as $$
  select e.id, e.title, e.game_format, e.city, e.state, e.location_name, e.address,
         e.latitude, e.longitude, e.starts_at, e.ends_at, e.max_players, e.banner_url,
         e.hype_count, e.checkin_count, e.cancelled_at, p.username
    from public.events e
    join public.profiles p on p.id = e.creator_id
   where e.id = p_id;
$$;

-- ---------------------------------------------------------------------
-- Function privileges: internals are not callable through the API.
-- ---------------------------------------------------------------------
revoke execute on function
  public.enqueue_notification(uuid, text, text, text, text),
  public.guard_checkin_update(),
  public.promote_waitlist(uuid),
  public.guard_event_insert(),
  public.guard_event_update(),
  public.after_event_update(),
  public.notify_new_event(),
  public.take_down_media(public.media_target, uuid, text),
  public.assert_admin(),
  public.admin_list_reported_media(),
  public.admin_resolve_media(text, text),
  public.get_public_event(uuid)
from public, anon, authenticated;

grant execute on function public.admin_list_reported_media() to authenticated;
grant execute on function public.admin_resolve_media(text, text) to authenticated;
grant execute on function public.get_public_event(uuid) to anon, authenticated;
