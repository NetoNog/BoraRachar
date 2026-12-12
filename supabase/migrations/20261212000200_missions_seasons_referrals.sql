-- =====================================================================
-- Weekly missions, monthly seasons (city top 3), invites and the
-- "don't lose your streak" push. All XP still comes only from the database.
-- Requires 20261212000000_verified_arrivals.sql and
-- 20261212000100_privacy_and_account_deletion.sql.
-- =====================================================================

alter table public.xp_events drop constraint xp_events_kind_check;
alter table public.xp_events add constraint xp_events_kind_check
  check (kind in ('join', 'arrive', 'host', 'streak', 'hype_received', 'comment', 'mission', 'season', 'referral'));

-- Monday 00:00 in São Paulo of the week containing p_at.
create or replace function public.week_start(p_at timestamptz)
returns timestamptz
language sql
stable
set search_path = ''
as $$
  select date_trunc('week', p_at at time zone 'America/Sao_Paulo') at time zone 'America/Sao_Paulo';
$$;

-- =====================================================================
-- Weekly missions
-- "arrive2" every week + 2 others rotating by week number.
-- =====================================================================
create or replace function public.mission_progress(p_user uuid, p_at timestamptz default now())
returns table (mission text, label text, progress integer, target integer, reward integer)
language plpgsql
stable
security invoker
set search_path = ''
as $$
declare
  v_start timestamptz := public.week_start(p_at);
  v_end   timestamptz := v_start + interval '7 days';
  v_week  integer := floor(extract(epoch from v_start) / 604800)::integer;
  v_pool  text[] := array['courts2', 'host', 'hype10', 'talk3', 'join3'];
  v_active text[];
begin
  v_active := array['arrive2', v_pool[1 + (v_week % 5)], v_pool[1 + ((v_week + 2) % 5)]];

  return query
  with arrivals as (
    select e.latitude, e.longitude
      from public.event_checkins c join public.events e on e.id = c.event_id
     where c.user_id = p_user and c.status = 'arrived' and c.verified_arrival
       and e.starts_at >= v_start and e.starts_at < v_end
  ), defs (mission, label, target, reward, progress) as (
    values
      ('arrive2', 'Faça o “Cheguei!” em 2 rachas', 2, 100,
        (select count(*) from arrivals)::integer),
      ('courts2', 'Jogue em 2 quadras diferentes', 2, 75,
        (select count(distinct round(latitude::numeric, 3) || ',' || round(longitude::numeric, 3)) from arrivals)::integer),
      ('host', 'Organize um racha com 4 jogadores na quadra', 1, 100,
        (select count(*) from public.events e
          where e.creator_id = p_user and e.cancelled_at is null
            and e.starts_at >= v_start and e.starts_at < v_end
            and (select count(*) from public.event_checkins c
                  where c.event_id = e.id and c.status = 'arrived' and c.verified_arrival and c.user_id <> p_user) >= 4
        )::integer),
      ('hype10', 'Receba 10 hypes nos seus rachas', 10, 50,
        (select count(*) from public.event_hypes h join public.events e on e.id = h.event_id
          where e.creator_id = p_user and h.user_id <> p_user
            and h.created_at >= v_start and h.created_at < v_end)::integer),
      ('talk3', 'Mande 3 recados no mural', 3, 30,
        (select count(*) from public.event_comments m
          where m.user_id = p_user and m.created_at >= v_start and m.created_at < v_end)::integer),
      ('join3', 'Confirme presença em 3 rachas', 3, 50,
        (select count(*) from public.event_checkins c join public.events e on e.id = c.event_id
          where c.user_id = p_user and c.status in ('going', 'arrived') and e.creator_id <> p_user
            and e.cancelled_at is null and e.starts_at >= v_start and e.starts_at < v_end)::integer)
  )
  select d.mission, d.label, least(d.progress, d.target), d.target, d.reward
    from defs d
   where d.mission = any (v_active)
   order by array_position(v_active, d.mission);
end;
$$;

create or replace function public.award_missions(p_user uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_ref     text;
  v_mission record;
begin
  for v_mission in select * from public.mission_progress(p_user) where progress >= target loop
    v_ref := to_char(public.week_start(now()) at time zone 'America/Sao_Paulo', 'IYYY-IW') || ':' || v_mission.mission;
    if not exists (select 1 from public.xp_events where user_id = p_user and kind = 'mission' and ref = v_ref) then
      perform public.award_xp(p_user, 'mission', v_ref, v_mission.reward);
      perform public.enqueue_notification(
        p_user,
        '🎯 Missão cumprida! +' || v_mission.reward || ' XP',
        v_mission.label || '. Veja as outras missões da semana.',
        '/profile',
        'mission-' || v_ref
      );
    end if;
  end loop;
end;
$$;

-- =====================================================================
-- Invites
-- =====================================================================
alter table public.profiles
  add column invite_code text unique default substr(replace(gen_random_uuid()::text, '-', ''), 1, 10),
  add column referred_by uuid references public.profiles (id) on delete set null;
-- Neither column is in the profiles UPDATE grant: only claim_referral() sets referred_by.

-- New players (account up to 7 days old) link the friend who invited them, once.
create or replace function public.claim_referral(p_code text)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user     uuid := auth.uid();
  v_referrer uuid;
begin
  if v_user is null or p_code is null or p_code !~ '^[a-f0-9]{10}$' then
    return false;
  end if;
  select id into v_referrer from public.profiles where invite_code = p_code;
  if v_referrer is null or v_referrer = v_user then
    return false;
  end if;
  update public.profiles
     set referred_by = v_referrer
   where id = v_user and referred_by is null and created_at > now() - interval '7 days';
  return found;
end;
$$;

-- =====================================================================
-- Progress hooks: missions after any check-in change, referral bonus on
-- the invited player's first verified arrival.
-- =====================================================================
create or replace function public.progress_on_checkin()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_creator  uuid;
  v_referrer uuid;
  v_name     text;
begin
  select creator_id into v_creator from public.events where id = new.event_id;
  if not found then
    return null;
  end if;

  perform public.award_missions(new.user_id);

  if new.status = 'arrived' and new.verified_arrival then
    perform public.award_missions(v_creator);

    select referred_by, coalesce(username, 'Seu amigo') into v_referrer, v_name
      from public.profiles where id = new.user_id;
    if v_referrer is not null and not exists (
      select 1 from public.xp_events
       where user_id = v_referrer and kind = 'referral' and ref = new.user_id::text
    ) then
      perform public.award_xp(v_referrer, 'referral', new.user_id::text, 100);
      perform public.enqueue_notification(
        v_referrer,
        '🤝 ' || v_name || ' colou no primeiro racha!',
        'Valeu por chamar a galera: +100 XP pra você.',
        '/profile',
        'referral-' || new.user_id
      );
    end if;
  end if;
  return null;
end;
$$;

create trigger event_checkins_progress
  after insert or update of status on public.event_checkins
  for each row execute function public.progress_on_checkin();

create or replace function public.missions_on_hype()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform public.award_missions(e.creator_id) from public.events e where e.id = new.event_id;
  return null;
end;
$$;

create trigger event_hypes_missions
  after insert on public.event_hypes
  for each row execute function public.missions_on_hype();

create or replace function public.missions_on_comment()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform public.award_missions(new.user_id);
  return null;
end;
$$;

create trigger event_comments_missions
  after insert on public.event_comments
  for each row execute function public.missions_on_comment();

-- =====================================================================
-- Monthly seasons: when a month ends, the top 3 of each city get a
-- permanent trophy, bonus XP and a push. Called by the cron (service role).
-- =====================================================================
create table public.season_awards (
  user_id    uuid not null references public.profiles (id) on delete cascade,
  season     date not null,
  city       text not null,
  state      text not null,
  place      smallint not null check (place between 1 and 3),
  xp         integer not null,
  created_at timestamptz not null default now(),
  primary key (user_id, season)
);
create index season_awards_city_idx on public.season_awards (state, city, season);

alter table public.season_awards enable row level security;
create policy "trophies are readable by authenticated users"
  on public.season_awards for select to authenticated using (true);
revoke insert, update, delete on public.season_awards from anon, authenticated;

create table public.seasons_closed (
  season    date primary key,
  closed_at timestamptz not null default now()
);
alter table public.seasons_closed enable row level security;

create or replace function public.close_seasons(p_now timestamptz default now())
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_local   timestamp := p_now at time zone 'America/Sao_Paulo';
  v_season  date := (date_trunc('month', v_local) - interval '1 month')::date;
  v_start   timestamptz := v_season::timestamp at time zone 'America/Sao_Paulo';
  v_end     timestamptz := (v_season + interval '1 month')::timestamp at time zone 'America/Sao_Paulo';
  v_months  text[] := array['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho',
                            'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];
  v_prizes  integer[] := array[300, 200, 100];
  v_winner  record;
  v_count   integer := 0;
begin
  insert into public.seasons_closed (season) values (v_season) on conflict do nothing;
  if not found then
    return 0;
  end if;

  for v_winner in
    with scores as (
      select p.id, p.city, p.state, sum(x.points)::integer as earned
        from public.profiles p
        join public.xp_events x on x.user_id = p.id
       where x.created_at >= v_start and x.created_at < v_end and x.kind <> 'season'
         and p.city is not null and p.state is not null and not p.hide_from_ranking
       group by p.id
    )
    select s.*, rank() over (partition by s.state, s.city order by s.earned desc, s.id) as place
      from scores s
  loop
    continue when v_winner.place > 3 or v_winner.earned <= 0;
    insert into public.season_awards (user_id, season, city, state, place, xp)
    values (v_winner.id, v_season, v_winner.city, v_winner.state, v_winner.place, v_winner.earned);
    perform public.award_xp(v_winner.id, 'season', v_season::text, v_prizes[v_winner.place]);
    perform public.enqueue_notification(
      v_winner.id,
      '🏆 Você foi ' || v_winner.place || 'º em ' || v_winner.city || ' em ' || v_months[extract(month from v_season)::int] || '!',
      'Troféu da temporada no seu perfil e +' || v_prizes[v_winner.place] || ' XP. Novo mês, novo ranking: bora!',
      '/profile',
      'season-' || v_season
    );
    v_count := v_count + 1;
  end loop;
  return v_count;
end;
$$;

-- =====================================================================
-- Saturday push: "don't lose your streak" for players who arrived last
-- week but not yet this week. Called by the cron; once per week per player.
-- =====================================================================
create or replace function public.enqueue_streak_reminders(p_now timestamptz default now())
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_local  timestamp := p_now at time zone 'America/Sao_Paulo';
  v_week   timestamptz := public.week_start(p_now);
  v_tag    text := 'streak-' || to_char(v_week at time zone 'America/Sao_Paulo', 'IYYY-IW');
  v_player record;
  v_weeks  integer;
  v_cursor timestamptz;
  v_count  integer := 0;
begin
  -- Saturdays from 10:00 (São Paulo).
  if extract(isodow from v_local) <> 6 or extract(hour from v_local) < 10 then
    return 0;
  end if;

  for v_player in
    select distinct c.user_id as id
      from public.event_checkins c join public.events e on e.id = c.event_id
     where c.status = 'arrived' and c.verified_arrival
       and e.starts_at >= v_week - interval '7 days' and e.starts_at < v_week
       and not exists (
         select 1 from public.event_checkins c2 join public.events e2 on e2.id = c2.event_id
          where c2.user_id = c.user_id and c2.status = 'arrived' and c2.verified_arrival
            and e2.starts_at >= v_week
       )
       and not exists (
         select 1 from public.notification_outbox o where o.user_id = c.user_id and o.payload->>'tag' = v_tag
       )
  loop
    v_weeks := 0;
    v_cursor := v_week - interval '7 days';
    while exists (
      select 1 from public.event_checkins c join public.events e on e.id = c.event_id
       where c.user_id = v_player.id and c.status = 'arrived' and c.verified_arrival
         and e.starts_at >= v_cursor and e.starts_at < v_cursor + interval '7 days'
    ) and v_weeks < 104 loop
      v_weeks := v_weeks + 1;
      v_cursor := v_cursor - interval '7 days';
    end loop;

    perform public.enqueue_notification(
      v_player.id,
      '🔥 Não perca sua sequência!',
      case when v_weeks = 1 then 'Você jogou semana passada.' else 'Você está com ' || v_weeks || ' semanas seguidas.' end
        || ' Faça o “Cheguei!” num racha até domingo para manter.',
      '/',
      v_tag
    );
    v_count := v_count + 1;
  end loop;
  return v_count;
end;
$$;

-- =====================================================================
-- Privileges
-- =====================================================================
revoke execute on function
  public.award_missions(uuid),
  public.progress_on_checkin(),
  public.missions_on_hype(),
  public.missions_on_comment(),
  public.close_seasons(timestamptz),
  public.enqueue_streak_reminders(timestamptz),
  public.claim_referral(text)
from public, anon, authenticated;

grant execute on function public.claim_referral(text) to authenticated;
grant execute on function public.close_seasons(timestamptz), public.enqueue_streak_reminders(timestamptz) to service_role;
