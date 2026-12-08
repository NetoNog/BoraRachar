-- =====================================================================
-- Personalization: recommended level per racha and favorite courts with
-- a push when a new racha is created at one of them.
-- =====================================================================

-- ---------------------------------------------------------------------
-- Recommended level (informational, null = open to everyone)
-- ---------------------------------------------------------------------
alter table public.events add column skill_level public.skill_level;

grant insert (skill_level) on public.events to authenticated;
grant update (skill_level) on public.events to authenticated;

-- ---------------------------------------------------------------------
-- Favorite courts
-- ---------------------------------------------------------------------
create table public.favorite_courts (
  id         uuid primary key default gen_random_uuid(),
  user_id    uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  name       text not null check (char_length(name) between 2 and 80),
  city       text not null check (char_length(city) between 2 and 80),
  state      text not null check (char_length(state) = 2),
  latitude   double precision check (latitude between -90 and 90),
  longitude  double precision check (longitude between -180 and 180),
  created_at timestamptz not null default now(),
  constraint favorite_courts_coordinates_pair check ((latitude is null) = (longitude is null))
);
create unique index favorite_courts_unique_idx
  on public.favorite_courts (user_id, state, city, lower(name));
create index favorite_courts_city_idx on public.favorite_courts (state, city);

alter table public.favorite_courts enable row level security;

create policy "users read their favorite courts"
  on public.favorite_courts for select to authenticated
  using ((select auth.uid()) = user_id);
create policy "users add their favorite courts"
  on public.favorite_courts for insert to authenticated
  with check ((select auth.uid()) = user_id);
create policy "users remove their favorite courts"
  on public.favorite_courts for delete to authenticated
  using ((select auth.uid()) = user_id);

revoke update on public.favorite_courts from anon, authenticated;

-- At most 20 favorites per player.
create or replace function public.guard_favorite_court_insert()
returns trigger
language plpgsql
security invoker
set search_path = ''
as $$
begin
  if (select count(*) from public.favorite_courts f where f.user_id = new.user_id) >= 20 then
    raise exception 'favorites_limit' using errcode = 'P0001';
  end if;
  return new;
end;
$$;

create trigger favorite_courts_guard_insert
  before insert on public.favorite_courts
  for each row execute function public.guard_favorite_court_insert();

-- Same court: within 150 m when both have coordinates, otherwise same name.
-- Mirrored in src/lib/courts.ts (isSameCourt).
create or replace function public.court_matches(
  p_fav_name text, p_fav_lat double precision, p_fav_lon double precision,
  p_name text, p_lat double precision, p_lon double precision
)
returns boolean
language sql
immutable
set search_path = ''
as $$
  select case
    when p_fav_lat is not null and p_lat is not null then
      6371000 * sqrt(
        power(radians(p_lat - p_fav_lat), 2)
        + power(radians(p_lon - p_fav_lon) * cos(radians((p_lat + p_fav_lat) / 2)), 2)
      ) <= 150
    else lower(trim(p_fav_name)) = lower(trim(p_name))
  end;
$$;

-- ---------------------------------------------------------------------
-- New racha alert: favorite-court holders first, then city opt-ins
-- (each player gets at most one push per new racha / series).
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

revoke execute on function
  public.guard_favorite_court_insert(),
  public.court_matches(text, double precision, double precision, text, double precision, double precision),
  public.notify_new_event()
from public, anon, authenticated;
