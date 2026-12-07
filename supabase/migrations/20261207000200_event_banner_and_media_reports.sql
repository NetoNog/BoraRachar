-- =====================================================================
-- Event banners + community moderation of player-uploaded photos.
-- A photo (event banner or avatar) reported by 3 distinct
-- players is taken down automatically and that exact URL is blocked.
-- =====================================================================

-- ---------------------------------------------------------------------
-- events.banner_url
-- ---------------------------------------------------------------------
alter table public.events add column banner_url text
  check (banner_url is null or char_length(banner_url) <= 500);

grant insert (banner_url), update (banner_url) on public.events to authenticated;

-- ---------------------------------------------------------------------
-- media_reports
-- ---------------------------------------------------------------------
create type public.media_target as enum ('event_banner', 'avatar');
create type public.report_reason as enum ('offensive', 'nudity', 'violence', 'hate', 'other');

create table public.media_reports (
  id          uuid primary key default gen_random_uuid(),
  reporter_id uuid not null references public.profiles (id) on delete cascade,
  target_type public.media_target not null,
  target_id   uuid not null,
  media_url   text not null,
  reason      public.report_reason not null,
  details     text check (details is null or char_length(details) <= 300),
  created_at  timestamptz not null default now(),
  -- One report per player per photo (a new photo can be reported again).
  unique (reporter_id, media_url)
);
create index media_reports_media_idx on public.media_reports (media_url);
create index media_reports_target_idx on public.media_reports (target_type, target_id);

-- True once enough distinct players reported this exact photo.
create or replace function public.is_media_blocked(p_url text)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select p_url is not null
     and (select count(distinct reporter_id) from public.media_reports where media_url = p_url) >= 3;
$$;

-- Validate a report: the photo must be the target's current one and not the reporter's own.
create or replace function public.guard_media_report()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_owner uuid;
  v_url   text;
begin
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

create trigger media_reports_guard
  before insert on public.media_reports
  for each row execute function public.guard_media_report();

-- Take the photo down once the threshold is reached.
create or replace function public.apply_media_report()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if public.is_media_blocked(new.media_url) then
    if new.target_type = 'event_banner' then
      update public.events set banner_url = null where id = new.target_id and banner_url = new.media_url;
    else
      update public.profiles set avatar_url = null where id = new.target_id and avatar_url = new.media_url;
    end if;
  end if;
  return new;
end;
$$;

create trigger media_reports_apply
  after insert on public.media_reports
  for each row execute function public.apply_media_report();

-- A blocked photo cannot be set again (re-upload of a new file gets a new URL
-- and starts with zero reports, but the same file URL stays out).
create or replace function public.reject_blocked_media()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if tg_table_name = 'events' and public.is_media_blocked(new.banner_url) then
    raise exception 'media_blocked' using errcode = 'P0001';
  end if;
  if tg_table_name = 'profiles' and public.is_media_blocked(new.avatar_url) then
    raise exception 'media_blocked' using errcode = 'P0001';
  end if;
  return new;
end;
$$;

create trigger events_reject_blocked_banner
  before insert or update of banner_url on public.events
  for each row execute function public.reject_blocked_media();

create trigger profiles_reject_blocked_avatar
  before insert or update of avatar_url on public.profiles
  for each row execute function public.reject_blocked_media();

-- Trigger/helper functions are not part of the public API.
revoke execute on function
  public.is_media_blocked(text),
  public.guard_media_report(),
  public.apply_media_report(),
  public.reject_blocked_media()
from public, anon, authenticated;

-- ---------------------------------------------------------------------
-- RLS: players file reports as themselves and only see their own.
-- Reviewing all reports is done with the service role (dashboard).
-- ---------------------------------------------------------------------
alter table public.media_reports enable row level security;

create policy "users read their own reports"
  on public.media_reports for select to authenticated
  using ((select auth.uid()) = reporter_id);
create policy "users report as themselves"
  on public.media_reports for insert to authenticated
  with check ((select auth.uid()) = reporter_id);

revoke update, delete on public.media_reports from anon, authenticated;

-- ---------------------------------------------------------------------
-- Storage: public event-banners bucket, each user writes only in <uid>/
-- ---------------------------------------------------------------------
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('event-banners', 'event-banners', true, 5242880, array['image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do nothing;

create policy "users upload their own event banners"
  on storage.objects for insert to authenticated
  with check (bucket_id = 'event-banners' and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy "users update their own event banners"
  on storage.objects for update to authenticated
  using (bucket_id = 'event-banners' and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy "users delete their own event banners"
  on storage.objects for delete to authenticated
  using (bucket_id = 'event-banners' and (storage.foldername(name))[1] = (select auth.uid())::text);
