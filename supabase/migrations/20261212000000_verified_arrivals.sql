-- =====================================================================
-- "Cheguei!" checked on the server. Players can no longer set
-- status = 'arrived' directly: they call mark_arrival() with their GPS
-- position, which must be within 500 m of a court that has coordinates.
-- Only verified arrivals earn arrival / host / streak XP.
-- =====================================================================

alter table public.event_checkins add column verified_arrival boolean not null default false;

-- Arrivals now go through mark_arrival(); status changes by players are gone.
revoke update on public.event_checkins from anon, authenticated;

-- Great-circle distance in meters (mirrored in src/lib/ranking.ts distanceKm).
create or replace function public.distance_m(
  p_lat1 double precision, p_lon1 double precision, p_lat2 double precision, p_lon2 double precision
)
returns double precision
language sql
immutable
set search_path = ''
as $$
  select 2 * 6371000 * asin(sqrt(
    power(sin(radians(p_lat2 - p_lat1) / 2), 2)
    + cos(radians(p_lat1)) * cos(radians(p_lat2)) * power(sin(radians(p_lon2 - p_lon1) / 2), 2)
  ));
$$;

-- Returns true when the arrival was verified by GPS.
create or replace function public.mark_arrival(
  p_event uuid,
  p_latitude double precision default null,
  p_longitude double precision default null,
  p_accuracy double precision default null
)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user     uuid := auth.uid();
  v_event    public.events%rowtype;
  v_verified boolean := false;
begin
  if v_user is null then
    raise exception 'forbidden' using errcode = 'P0001';
  end if;

  select * into v_event from public.events where id = p_event;
  if not found then
    raise exception 'event_not_found' using errcode = 'P0001';
  end if;
  if v_event.cancelled_at is not null
     or now() < v_event.starts_at - interval '30 minutes'
     or now() > v_event.ends_at then
    raise exception 'arrival_window_closed' using errcode = 'P0001';
  end if;

  if not exists (
    select 1 from public.event_checkins c
     where c.event_id = p_event and c.user_id = v_user and c.status = 'going'
  ) then
    raise exception 'not_going' using errcode = 'P0001';
  end if;

  if v_event.latitude is not null then
    if p_latitude is null or p_longitude is null
       or p_latitude not between -90 and 90 or p_longitude not between -180 and 180 then
      raise exception 'location_required' using errcode = 'P0001';
    end if;
    if p_accuracy is not null and p_accuracy > 200 then
      raise exception 'location_inaccurate' using errcode = 'P0001';
    end if;
    if public.distance_m(v_event.latitude, v_event.longitude, p_latitude, p_longitude) > 500 then
      raise exception 'too_far_from_court' using errcode = 'P0001';
    end if;
    v_verified := true;
  end if;

  update public.event_checkins
     set status = 'arrived', verified_arrival = v_verified
   where event_id = p_event and user_id = v_user and status = 'going';
  return v_verified;
end;
$$;

-- Same rules as before, but arrival XP (and the host's and streak bonuses)
-- only for GPS-verified arrivals.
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

  if new.status = 'arrived' and new.verified_arrival and (tg_op = 'INSERT' or old.status <> 'arrived') then
    perform public.award_xp(new.user_id, 'arrive', new.event_id::text, 50);
    if new.user_id <> v_creator then
      perform public.award_xp(v_creator, 'host', new.event_id || ':' || new.user_id, 15);
    end if;

    v_week := date_trunc('week', v_starts at time zone 'America/Sao_Paulo');
    if exists (
      select 1 from public.event_checkins c
        join public.events e on e.id = c.event_id
       where c.user_id = new.user_id and c.status = 'arrived' and c.verified_arrival
         and c.event_id <> new.event_id
         and date_trunc('week', e.starts_at at time zone 'America/Sao_Paulo') = v_week - interval '7 days'
    ) then
      perform public.award_xp(new.user_id, 'streak', to_char(v_week, 'IYYY-IW'), 25);
    end if;
  end if;
  return null;
end;
$$;

-- Arrivals made before this migration were checked by the app: keep them verified.
update public.event_checkins set verified_arrival = true where status = 'arrived';

revoke execute on function public.mark_arrival(uuid, double precision, double precision, double precision)
  from public, anon;
grant execute on function public.mark_arrival(uuid, double precision, double precision, double precision)
  to authenticated;
revoke execute on function public.xp_on_checkin() from public, anon, authenticated;
