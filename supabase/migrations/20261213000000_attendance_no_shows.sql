-- =====================================================================
-- Attendance: the organizer marks who showed up ("veio") and who did
-- not ("furou"), from kick-off until 48 h after the end. A GPS-verified
-- "Cheguei!" already proves presence and cannot be marked as a no-show.
-- A no-show loses the join XP; it comes back if the mark is corrected.
-- Players can no longer leave a confirmed spot once the game started,
-- so a no-show cannot be erased by leaving the list afterwards.
-- =====================================================================

create table public.event_attendance (
  event_id  uuid not null references public.events (id) on delete cascade,
  user_id   uuid not null references public.profiles (id) on delete cascade,
  present   boolean not null,
  marked_at timestamptz not null default now(),
  primary key (event_id, user_id)
);
create index event_attendance_user_idx on public.event_attendance (user_id);

alter table public.event_attendance enable row level security;

-- Only the organizer of the game and the player themselves see a mark.
create policy "organizers and players read attendance"
  on public.event_attendance for select to authenticated
  using (
    (select auth.uid()) = user_id
    or exists (
      select 1 from public.events e
       where e.id = event_attendance.event_id and e.creator_id = (select auth.uid())
    )
  );
revoke insert, update, delete on public.event_attendance from anon, authenticated;

-- p_present: true = "veio", false = "furou", null = clear the mark.
create or replace function public.mark_attendance(p_event uuid, p_user uuid, p_present boolean)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_event   public.events%rowtype;
  v_checkin public.event_checkins%rowtype;
  v_was     boolean;
begin
  select * into v_event from public.events where id = p_event;
  if not found or v_event.creator_id is distinct from auth.uid() then
    raise exception 'forbidden' using errcode = 'P0001';
  end if;
  if v_event.cancelled_at is not null then
    raise exception 'event_cancelled' using errcode = 'P0001';
  end if;
  if now() < v_event.starts_at or now() > v_event.ends_at + interval '48 hours' then
    raise exception 'attendance_window_closed' using errcode = 'P0001';
  end if;
  if p_user = v_event.creator_id then
    raise exception 'cannot_mark_self' using errcode = 'P0001';
  end if;

  select * into v_checkin from public.event_checkins where event_id = p_event and user_id = p_user;
  if not found or v_checkin.status = 'waitlisted' then
    raise exception 'player_not_confirmed' using errcode = 'P0001';
  end if;
  if v_checkin.verified_arrival and p_present is distinct from true then
    raise exception 'arrival_verified' using errcode = 'P0001';
  end if;

  select present into v_was from public.event_attendance where event_id = p_event and user_id = p_user;

  if p_present is null then
    delete from public.event_attendance where event_id = p_event and user_id = p_user;
  else
    insert into public.event_attendance (event_id, user_id, present)
    values (p_event, p_user, p_present)
    on conflict (event_id, user_id) do update set present = excluded.present, marked_at = now();
  end if;

  if p_present is false then
    perform public.revoke_xp(p_user, 'join', p_event::text);
  elsif v_was is false then
    perform public.award_xp(p_user, 'join', p_event::text, 10);
  end if;
end;
$$;

-- Games with a known outcome (organizer mark or GPS arrival) and how many were no-shows.
-- Counts only: safe to expose for any player, private games included.
create or replace function public.player_reliability(p_user uuid)
returns table (counted integer, no_shows integer)
language sql
stable
security definer
set search_path = ''
as $$
  with outcomes as (
    select a.present
      from public.event_attendance a
      join public.events e on e.id = a.event_id
     where a.user_id = p_user and e.creator_id <> p_user and e.cancelled_at is null
    union all
    select true
      from public.event_checkins c
      join public.events e on e.id = c.event_id
     where c.user_id = p_user and c.verified_arrival
       and e.creator_id <> p_user and e.cancelled_at is null
       and not exists (
         select 1 from public.event_attendance a where a.event_id = c.event_id and a.user_id = p_user
       )
  )
  select count(*)::integer, (count(*) filter (where not present))::integer from outcomes;
$$;

-- Confirmed players cannot leave once the game started (the waitlist can).
-- Not SECURITY DEFINER on purpose: account deletion and cascades run as the
-- table owner and pass through.
create or replace function public.guard_checkin_leave()
returns trigger
language plpgsql
set search_path = ''
as $$
declare
  v_starts timestamptz;
begin
  if current_user not in ('authenticated', 'anon') or old.status = 'waitlisted' then
    return old;
  end if;
  select starts_at into v_starts from public.events where id = old.event_id;
  if found and now() >= v_starts then
    raise exception 'event_started' using errcode = 'P0001';
  end if;
  return old;
end;
$$;

create trigger event_checkins_guard_leave
  before delete on public.event_checkins
  for each row execute function public.guard_checkin_leave();

revoke execute on function public.mark_attendance(uuid, uuid, boolean) from public, anon;
grant execute on function public.mark_attendance(uuid, uuid, boolean) to authenticated;
revoke execute on function public.player_reliability(uuid) from public, anon;
grant execute on function public.player_reliability(uuid) to authenticated;
revoke execute on function public.guard_checkin_leave() from public, anon, authenticated;
