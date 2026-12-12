-- =====================================================================
-- Private games ("racha privado"): only people with the link see them.
-- The link is the key: opening /events/<id> grants access through
-- grant_event_access(). Access to one game of a weekly series opens the
-- whole series, so a closed group ("turma") keeps its weekly game.
-- Private games stay out of the city feed and map, and never trigger the
-- "new game in your city" or "your friend is going" notifications.
-- =====================================================================

create type public.event_visibility as enum ('public', 'private');

alter table public.events add column visibility public.event_visibility not null default 'public';
grant insert (visibility), update (visibility) on public.events to authenticated;

create table public.event_access (
  event_id   uuid not null references public.events (id) on delete cascade,
  user_id    uuid not null references public.profiles (id) on delete cascade,
  granted_at timestamptz not null default now(),
  primary key (event_id, user_id)
);
create index event_access_user_idx on public.event_access (user_id);

alter table public.event_access enable row level security;
create policy "users read their own access"
  on public.event_access for select to authenticated
  using ((select auth.uid()) = user_id);
revoke insert, update, delete on public.event_access from anon, authenticated;

-- SECURITY DEFINER so policies on events and event_checkins can both call it
-- without recursing into each other.
create or replace function public.can_view_event(p_event uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
      from public.events e
     where e.id = p_event
       and (
         e.visibility = 'public'
         or e.creator_id = (select auth.uid())
         or exists (
           select 1 from public.event_access a
             join public.events s on s.id = a.event_id
            where a.user_id = (select auth.uid())
              and (a.event_id = e.id or (e.series_id is not null and s.series_id = e.series_id))
         )
         or exists (
           select 1 from public.event_checkins c
             join public.events s on s.id = c.event_id
            where c.user_id = (select auth.uid())
              and (c.event_id = e.id or (e.series_id is not null and s.series_id = e.series_id))
         )
       )
  );
$$;

-- Opening the link of a private game: records access. Returns whether the game exists.
create or replace function public.grant_event_access(p_event uuid)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user       uuid := auth.uid();
  v_visibility public.event_visibility;
begin
  if v_user is null then
    raise exception 'forbidden' using errcode = 'P0001';
  end if;
  select visibility into v_visibility from public.events where id = p_event;
  if not found then
    return false;
  end if;
  if v_visibility = 'private' then
    insert into public.event_access (event_id, user_id) values (p_event, v_user)
    on conflict (event_id, user_id) do nothing;
  end if;
  return true;
end;
$$;

-- ---------------------------------------------------------------------
-- Read policies: private games and everything hanging off them
-- ---------------------------------------------------------------------
drop policy "events are readable by authenticated users" on public.events;
create policy "events are readable by who may see them"
  on public.events for select to authenticated
  using (visibility = 'public' or creator_id = (select auth.uid()) or public.can_view_event(id));

drop policy "checkins are readable by authenticated users" on public.event_checkins;
create policy "checkins are readable by who may see the game"
  on public.event_checkins for select to authenticated
  using (public.can_view_event(event_id));

drop policy "hypes are readable by authenticated users" on public.event_hypes;
create policy "hypes are readable by who may see the game"
  on public.event_hypes for select to authenticated
  using (public.can_view_event(event_id));

drop policy "visible comments are readable by authenticated users" on public.event_comments;
create policy "visible comments are readable by who may see the game"
  on public.event_comments for select to authenticated
  using (hidden_at is null and public.can_view_event(event_id));

-- ---------------------------------------------------------------------
-- Notifications: private games never go out to people outside them
-- ---------------------------------------------------------------------
create or replace function public.notify_new_event()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_player record;
  v_when text := to_char(new.starts_at at time zone 'America/Sao_Paulo', 'DD/MM "às" HH24:MI');
begin
  if new.visibility = 'private' then
    return new;
  end if;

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
    select distinct f.user_id as id
      from public.favorite_courts f
     where f.city = new.city and f.state = new.state
       and f.user_id <> new.creator_id
       and public.court_matches(f.name, f.latitude, f.longitude, new.location_name, new.latitude, new.longitude)
  loop
    perform public.enqueue_notification(
      v_player.id,
      '⭐ Racha novo na sua quadra',
      new.location_name || ' — ' || new.title || ' · ' || v_when,
      '/events/' || new.id,
      'new-' || new.id
    );
  end loop;

  for v_player in
    select p.id from public.profiles p
     where p.notify_new_events
       and p.city = new.city and p.state = new.state
       and p.id <> new.creator_id
       and not exists (
         select 1 from public.favorite_courts f
          where f.user_id = p.id and f.city = new.city and f.state = new.state
            and public.court_matches(f.name, f.latitude, f.longitude, new.location_name, new.latitude, new.longitude)
       )
  loop
    perform public.enqueue_notification(
      v_player.id,
      '🏀 Racha novo em ' || new.city,
      new.title || ' — ' || v_when || ' · ' || new.location_name,
      '/events/' || new.id,
      'new-' || new.id
    );
  end loop;
  return new;
end;
$$;

create or replace function public.notify_followers_on_checkin()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_event    record;
  v_name     text;
  v_title    text;
  v_follower record;
begin
  if new.status <> 'going' then
    return new;
  end if;

  select e.id, e.creator_id, e.title, e.starts_at, e.location_name, e.series_id, e.cancelled_at, e.visibility
    into v_event from public.events e where e.id = new.event_id;
  if not found or v_event.cancelled_at is not null or v_event.starts_at < now()
     or v_event.visibility = 'private' then
    return new;
  end if;

  -- A whole series joined at once (organizer auto check-in): only the earliest game alerts.
  if v_event.series_id is not null and exists (
    select 1 from public.event_checkins c
      join public.events e on e.id = c.event_id
     where c.user_id = new.user_id and c.created_at = new.created_at
       and e.series_id = v_event.series_id
       and (e.starts_at, e.id) < (v_event.starts_at, v_event.id)
  ) then
    return new;
  end if;

  select coalesce(p.username, 'Um parceiro') into v_name from public.profiles p where p.id = new.user_id;
  v_title := case when v_event.creator_id = new.user_id
                  then '🏀 ' || v_name || ' marcou um racha'
                  else '👀 ' || v_name || ' vai colar' end;

  for v_follower in
    select f.follower_id as id
      from public.follows f
     where f.followee_id = new.user_id
       and not exists (
         select 1 from public.event_checkins c where c.event_id = new.event_id and c.user_id = f.follower_id
       )
       and (select count(*) from public.notification_outbox o
             where o.user_id = f.follower_id and o.payload->>'tag' like 'follow-%'
               and o.created_at > now() - interval '24 hours') < 5
  loop
    perform public.enqueue_notification(
      v_follower.id,
      v_title,
      v_event.title || ' — ' || to_char(v_event.starts_at at time zone 'America/Sao_Paulo', 'DD/MM "às" HH24:MI')
        || ' · ' || v_event.location_name,
      '/events/' || v_event.id,
      'follow-' || v_event.id
    );
  end loop;
  return new;
end;
$$;

-- ---------------------------------------------------------------------
-- Share page (/r/<id>): link holders still get the preview; it now says
-- whether the game is private so the page is kept out of search engines.
-- ---------------------------------------------------------------------
drop function public.get_public_event(uuid);
create function public.get_public_event(p_id uuid)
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
  creator_username text,
  visibility       public.event_visibility
)
language sql
stable
security definer
set search_path = ''
as $$
  select e.id, e.title, e.game_format, e.city, e.state, e.location_name, e.address,
         e.latitude, e.longitude, e.starts_at, e.ends_at, e.max_players, e.banner_url,
         e.hype_count, e.checkin_count, e.cancelled_at, p.username, e.visibility
    from public.events e
    join public.profiles p on p.id = e.creator_id
   where e.id = p_id;
$$;

revoke execute on function public.get_public_event(uuid) from public;
grant execute on function public.get_public_event(uuid) to anon, authenticated;
revoke execute on function public.can_view_event(uuid) from public, anon;
grant execute on function public.can_view_event(uuid) to authenticated;
revoke execute on function public.grant_event_access(uuid) from public, anon;
grant execute on function public.grant_event_access(uuid) to authenticated;
revoke execute on function public.notify_new_event(), public.notify_followers_on_checkin()
  from public, anon, authenticated;
