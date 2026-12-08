-- Fix: reject_blocked_media() referenced new.banner_url while firing on
-- profiles (and new.avatar_url on events). PL/pgSQL does not short-circuit
-- `tg_table_name = 'events' and ...`, so every profile insert failed with
-- `record "new" has no field "banner_url"` — breaking sign-up.
-- Split into one function per table so each only touches its own columns.

create or replace function public.reject_blocked_banner()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if public.is_media_blocked(new.banner_url) then
    raise exception 'media_blocked' using errcode = 'P0001';
  end if;
  return new;
end;
$$;

create or replace function public.reject_blocked_avatar()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if public.is_media_blocked(new.avatar_url) then
    raise exception 'media_blocked' using errcode = 'P0001';
  end if;
  return new;
end;
$$;

drop trigger if exists events_reject_blocked_banner on public.events;
create trigger events_reject_blocked_banner
  before insert or update of banner_url on public.events
  for each row execute function public.reject_blocked_banner();

drop trigger if exists profiles_reject_blocked_avatar on public.profiles;
create trigger profiles_reject_blocked_avatar
  before insert or update of avatar_url on public.profiles
  for each row execute function public.reject_blocked_avatar();

drop function if exists public.reject_blocked_media();

revoke execute on function public.reject_blocked_banner(), public.reject_blocked_avatar()
  from public, anon, authenticated;
