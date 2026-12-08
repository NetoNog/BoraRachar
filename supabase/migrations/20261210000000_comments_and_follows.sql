-- =====================================================================
-- Racha wall (short comments, realtime, moderated by reports and by the
-- organizer) and following players (push when they join a racha).
-- =====================================================================

-- ---------------------------------------------------------------------
-- Wall
-- ---------------------------------------------------------------------
create table public.event_comments (
  id         uuid primary key default gen_random_uuid(),
  event_id   uuid not null references public.events (id) on delete cascade,
  user_id    uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  body       text not null check (char_length(btrim(body)) between 1 and 280),
  created_at timestamptz not null default now(),
  hidden_at  timestamptz
);
create index event_comments_event_idx on public.event_comments (event_id, created_at);
create index event_comments_user_idx on public.event_comments (user_id, created_at);

alter table public.event_comments enable row level security;

create policy "visible comments are readable by authenticated users"
  on public.event_comments for select to authenticated
  using (hidden_at is null);
create policy "users comment as themselves"
  on public.event_comments for insert to authenticated
  with check ((select auth.uid()) = user_id);
create policy "authors and organizers delete comments"
  on public.event_comments for delete to authenticated
  using (
    (select auth.uid()) = user_id
    or exists (
      select 1 from public.events e
       where e.id = event_comments.event_id and e.creator_id = (select auth.uid())
    )
  );

-- hidden_at is set only by the report trigger.
revoke update on public.event_comments from anon, authenticated;

-- Open rachas only (until 24h after the end), max 20 comments per hour.
create or replace function public.guard_event_comment()
returns trigger
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_ends_at   timestamptz;
  v_cancelled timestamptz;
begin
  select ends_at, cancelled_at into v_ends_at, v_cancelled from public.events where id = new.event_id;
  if not found or v_ends_at < now() - interval '24 hours' then
    raise exception 'event_closed' using errcode = 'P0001';
  end if;
  if v_cancelled is not null then
    raise exception 'event_cancelled' using errcode = 'P0001';
  end if;
  if (select count(*) from public.event_comments c
       where c.user_id = new.user_id and c.created_at > now() - interval '1 hour') >= 20 then
    raise exception 'comment_rate_limited' using errcode = 'P0001';
  end if;
  new.body := btrim(new.body);
  return new;
end;
$$;

create trigger event_comments_guard_insert
  before insert on public.event_comments
  for each row execute function public.guard_event_comment();

-- ---------------------------------------------------------------------
-- Comment reports: 3 reports from different players hide the comment
-- ---------------------------------------------------------------------
create table public.comment_reports (
  comment_id  uuid not null references public.event_comments (id) on delete cascade,
  reporter_id uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  reason      public.report_reason not null,
  created_at  timestamptz not null default now(),
  primary key (comment_id, reporter_id)
);
create index comment_reports_reporter_idx on public.comment_reports (reporter_id, created_at);

alter table public.comment_reports enable row level security;

create policy "users read their comment reports"
  on public.comment_reports for select to authenticated
  using ((select auth.uid()) = reporter_id);
create policy "users report comments as themselves"
  on public.comment_reports for insert to authenticated
  with check ((select auth.uid()) = reporter_id);

revoke update, delete on public.comment_reports from anon, authenticated;

-- Same anti-brigading rules as photo reports.
create or replace function public.guard_comment_report()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_confirmed timestamptz;
  v_created   timestamptz;
  v_author    uuid;
begin
  select email_confirmed_at, created_at into v_confirmed, v_created from auth.users where id = new.reporter_id;
  if v_confirmed is null or v_created > now() - interval '24 hours' then
    raise exception 'reporter_not_eligible' using errcode = 'P0001';
  end if;
  if (select count(*) from public.comment_reports
       where reporter_id = new.reporter_id and created_at > now() - interval '24 hours') >= 10 then
    raise exception 'rate_limited' using errcode = 'P0001';
  end if;
  select user_id into v_author from public.event_comments where id = new.comment_id and hidden_at is null;
  if not found then
    raise exception 'comment_not_found' using errcode = 'P0001';
  end if;
  if v_author = new.reporter_id then
    raise exception 'own_comment' using errcode = 'P0001';
  end if;
  return new;
end;
$$;

create trigger comment_reports_guard_insert
  before insert on public.comment_reports
  for each row execute function public.guard_comment_report();

create or replace function public.apply_comment_report()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if (select count(*) from public.comment_reports where comment_id = new.comment_id) >= 3 then
    update public.event_comments set hidden_at = now() where id = new.comment_id and hidden_at is null;
  end if;
  return new;
end;
$$;

create trigger comment_reports_apply
  after insert on public.comment_reports
  for each row execute function public.apply_comment_report();

-- ---------------------------------------------------------------------
-- Following players
-- ---------------------------------------------------------------------
create table public.follows (
  follower_id uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  followee_id uuid not null references public.profiles (id) on delete cascade,
  created_at  timestamptz not null default now(),
  primary key (follower_id, followee_id),
  constraint follows_not_self check (follower_id <> followee_id)
);
create index follows_followee_idx on public.follows (followee_id);

alter table public.follows enable row level security;

-- Like hypes, the follow graph is visible to signed-in players (follower counts).
create policy "follows are readable by authenticated users"
  on public.follows for select to authenticated using (true);
create policy "users follow as themselves"
  on public.follows for insert to authenticated
  with check ((select auth.uid()) = follower_id);
create policy "users unfollow as themselves"
  on public.follows for delete to authenticated
  using ((select auth.uid()) = follower_id);

revoke update on public.follows from anon, authenticated;

create or replace function public.guard_follow_insert()
returns trigger
language plpgsql
security invoker
set search_path = ''
as $$
begin
  if (select count(*) from public.follows f where f.follower_id = new.follower_id) >= 500 then
    raise exception 'follows_limit' using errcode = 'P0001';
  end if;
  return new;
end;
$$;

create trigger follows_guard_insert
  before insert on public.follows
  for each row execute function public.guard_follow_insert();

-- Push followers when a player confirms (or organizes) an upcoming racha.
-- At most 5 of these pushes per follower per day; nothing if the follower is already in.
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

  select e.id, e.creator_id, e.title, e.starts_at, e.location_name, e.series_id, e.cancelled_at
    into v_event from public.events e where e.id = new.event_id;
  if not found or v_event.cancelled_at is not null or v_event.starts_at < now() then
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

create trigger event_checkins_notify_followers
  after insert on public.event_checkins
  for each row execute function public.notify_followers_on_checkin();

-- ---------------------------------------------------------------------
-- Realtime + function privileges
-- ---------------------------------------------------------------------
alter publication supabase_realtime add table public.event_comments;

revoke execute on function
  public.guard_event_comment(),
  public.guard_comment_report(),
  public.apply_comment_report(),
  public.guard_follow_insert(),
  public.notify_followers_on_checkin()
from public, anon, authenticated;
