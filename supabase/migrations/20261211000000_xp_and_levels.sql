-- =====================================================================
-- XP and levels. XP is only awarded by database triggers for things that
-- happen on court (show up, host, get hyped), recorded in a ledger with a
-- unique key per action so nothing can be earned twice or forged by clients.
-- Level formula (mirrored in src/lib/levels.ts): level n starts at 50·n·(n−1) XP.
-- =====================================================================

alter table public.profiles add column xp integer not null default 0 check (xp >= 0);
-- profiles has column-level UPDATE grants: xp is not among them, so clients can't write it.

create table public.xp_events (
  id         bigint generated always as identity primary key,
  user_id    uuid not null references public.profiles (id) on delete cascade,
  kind       text not null check (kind in ('join', 'arrive', 'host', 'streak', 'hype_received', 'comment')),
  ref        text not null,
  points     integer not null check (points > 0),
  created_at timestamptz not null default now(),
  unique (user_id, kind, ref)
);
create index xp_events_created_idx on public.xp_events (created_at);
create index xp_events_user_created_idx on public.xp_events (user_id, created_at);

alter table public.xp_events enable row level security;
create policy "users read their own xp history"
  on public.xp_events for select to authenticated
  using ((select auth.uid()) = user_id);
revoke insert, update, delete on public.xp_events from anon, authenticated;

create or replace function public.xp_level(p_xp integer)
returns integer
language sql
immutable
set search_path = ''
as $$
  select floor((1 + sqrt(1 + 0.08 * greatest(p_xp, 0))) / 2)::integer;
$$;

-- ---------------------------------------------------------------------
-- Ledger helpers + total on the profile
-- ---------------------------------------------------------------------
create or replace function public.award_xp(p_user uuid, p_kind text, p_ref text, p_points integer)
returns void
language sql
security definer
set search_path = ''
as $$
  insert into public.xp_events (user_id, kind, ref, points)
  values (p_user, p_kind, p_ref, p_points)
  on conflict (user_id, kind, ref) do nothing;
$$;

create or replace function public.revoke_xp(p_user uuid, p_kind text, p_ref text)
returns void
language sql
security definer
set search_path = ''
as $$
  delete from public.xp_events where user_id = p_user and kind = p_kind and ref = p_ref;
$$;

create or replace function public.sync_profile_xp()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if tg_op = 'INSERT' then
    update public.profiles set xp = xp + new.points where id = new.user_id;
  else
    update public.profiles set xp = greatest(xp - old.points, 0) where id = old.user_id;
  end if;
  return null;
end;
$$;

create trigger xp_events_sync_profile
  after insert or delete on public.xp_events
  for each row execute function public.sync_profile_xp();

-- Push when a player reaches a new level.
create or replace function public.notify_level_up()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_level integer := public.xp_level(new.xp);
begin
  if v_level > public.xp_level(old.xp) then
    perform public.enqueue_notification(
      new.id,
      '⬆️ Você subiu para o nível ' || v_level || '!',
      'Continue colando nos rachas para subir mais. Toque para ver suas conquistas.',
      '/profile',
      'level-up'
    );
  end if;
  return new;
end;
$$;

create trigger profiles_notify_level_up
  after update of xp on public.profiles
  for each row execute function public.notify_level_up();

-- ---------------------------------------------------------------------
-- Award rules
-- ---------------------------------------------------------------------
-- join   +10  confirm presence in someone else's racha (removed if you leave)
-- arrive +50  "Cheguei!" at the court
-- host   +15  for the organizer, per player who arrives
-- streak +25  arriving in consecutive weeks (once per week)
create or replace function public.xp_on_checkin()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_row     public.event_checkins := coalesce(new, old);
  v_creator uuid;
  v_starts  timestamptz;
  v_week    timestamp;
begin
  select creator_id, starts_at into v_creator, v_starts from public.events where id = v_row.event_id;
  if not found then
    return null;
  end if;

  if tg_op = 'DELETE' then
    perform public.revoke_xp(old.user_id, 'join', old.event_id::text);
    perform public.revoke_xp(old.user_id, 'arrive', old.event_id::text);
    perform public.revoke_xp(v_creator, 'host', old.event_id || ':' || old.user_id);
    return null;
  end if;

  if new.status in ('going', 'arrived') and new.user_id <> v_creator
     and (tg_op = 'INSERT' or old.status = 'waitlisted') then
    perform public.award_xp(new.user_id, 'join', new.event_id::text, 10);
  end if;

  if new.status = 'arrived' and (tg_op = 'INSERT' or old.status <> 'arrived') then
    perform public.award_xp(new.user_id, 'arrive', new.event_id::text, 50);
    if new.user_id <> v_creator then
      perform public.award_xp(v_creator, 'host', new.event_id || ':' || new.user_id, 15);
    end if;

    v_week := date_trunc('week', v_starts at time zone 'America/Sao_Paulo');
    if exists (
      select 1 from public.event_checkins c
        join public.events e on e.id = c.event_id
       where c.user_id = new.user_id and c.status = 'arrived' and c.event_id <> new.event_id
         and date_trunc('week', e.starts_at at time zone 'America/Sao_Paulo') = v_week - interval '7 days'
    ) then
      perform public.award_xp(new.user_id, 'streak', to_char(v_week, 'IYYY-IW'), 25);
    end if;
  end if;
  return null;
end;
$$;

create trigger event_checkins_xp
  after insert or update of status or delete on public.event_checkins
  for each row execute function public.xp_on_checkin();

-- hype_received +2 for the organizer (not for hyping yourself).
create or replace function public.xp_on_hype()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_creator uuid;
begin
  select creator_id into v_creator from public.events where id = new.event_id;
  if found and v_creator <> new.user_id then
    perform public.award_xp(v_creator, 'hype_received', new.event_id || ':' || new.user_id, 2);
  end if;
  return null;
end;
$$;

create trigger event_hypes_xp
  after insert on public.event_hypes
  for each row execute function public.xp_on_hype();

-- comment +2, at most 5 per day (removed if the comment is deleted).
create or replace function public.xp_on_comment()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if tg_op = 'DELETE' then
    perform public.revoke_xp(old.user_id, 'comment', old.id::text);
  elsif (select count(*) from public.xp_events x
          where x.user_id = new.user_id and x.kind = 'comment'
            and x.created_at > now() - interval '24 hours') < 5 then
    perform public.award_xp(new.user_id, 'comment', new.id::text, 2);
  end if;
  return null;
end;
$$;

create trigger event_comments_xp
  after insert or delete on public.event_comments
  for each row execute function public.xp_on_comment();

-- ---------------------------------------------------------------------
-- City ranking: XP earned since p_since by players of a city.
-- Returns the top p_limit plus the caller's own row.
-- ---------------------------------------------------------------------
create or replace function public.city_leaderboard(
  p_city text, p_state text, p_since timestamptz, p_limit integer default 20
)
returns table (user_id uuid, username text, avatar_url text, total_xp integer, level integer, rank bigint)
language sql
stable
security definer
set search_path = ''
as $$
  with scores as (
    select p.id, p.username, p.avatar_url, p.xp,
           coalesce(sum(x.points), 0)::integer as earned
      from public.profiles p
      join public.xp_events x on x.user_id = p.id and x.created_at >= p_since
     where p.city = p_city and p.state = p_state and p.onboarding_completed
     group by p.id
  ), ranked as (
    select s.*, rank() over (order by s.earned desc, s.id) as position from scores s
  )
  select r.id, r.username, r.avatar_url, r.earned, public.xp_level(r.xp), r.position
    from ranked r
   where r.position <= least(greatest(p_limit, 1), 100) or r.id = (select auth.uid())
   order by r.position;
$$;

-- ---------------------------------------------------------------------
-- Backfill: credit what players already did (no pushes for the past).
-- ---------------------------------------------------------------------
alter table public.profiles disable trigger profiles_notify_level_up;

insert into public.xp_events (user_id, kind, ref, points, created_at)
select c.user_id, 'join', c.event_id::text, 10, c.created_at
  from public.event_checkins c join public.events e on e.id = c.event_id
 where c.status in ('going', 'arrived') and c.user_id <> e.creator_id
on conflict do nothing;

insert into public.xp_events (user_id, kind, ref, points, created_at)
select c.user_id, 'arrive', c.event_id::text, 50, e.starts_at
  from public.event_checkins c join public.events e on e.id = c.event_id
 where c.status = 'arrived'
on conflict do nothing;

insert into public.xp_events (user_id, kind, ref, points, created_at)
select e.creator_id, 'host', c.event_id || ':' || c.user_id, 15, e.starts_at
  from public.event_checkins c join public.events e on e.id = c.event_id
 where c.status = 'arrived' and c.user_id <> e.creator_id
on conflict do nothing;

insert into public.xp_events (user_id, kind, ref, points, created_at)
select e.creator_id, 'hype_received', h.event_id || ':' || h.user_id, 2, h.created_at
  from public.event_hypes h join public.events e on e.id = h.event_id
 where h.user_id <> e.creator_id
on conflict do nothing;

alter table public.profiles enable trigger profiles_notify_level_up;

-- ---------------------------------------------------------------------
-- Privileges
-- ---------------------------------------------------------------------
revoke execute on function
  public.award_xp(uuid, text, text, integer),
  public.revoke_xp(uuid, text, text),
  public.sync_profile_xp(),
  public.notify_level_up(),
  public.xp_on_checkin(),
  public.xp_on_hype(),
  public.xp_on_comment(),
  public.city_leaderboard(text, text, timestamptz, integer)
from public, anon, authenticated;

grant execute on function public.city_leaderboard(text, text, timestamptz, integer) to authenticated;
