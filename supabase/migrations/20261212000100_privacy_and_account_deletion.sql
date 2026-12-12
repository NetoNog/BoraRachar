-- =====================================================================
-- LGPD: privacy choices, self-service account deletion and listing one's
-- own files (needed to delete and export them).
-- =====================================================================

alter table public.profiles
  add column hide_from_ranking boolean not null default false,
  add column hide_follows boolean not null default false;

grant update (hide_from_ranking, hide_follows) on public.profiles to authenticated;

-- ---------------------------------------------------------------------
-- "Esconder quem eu sigo": only the two players involved see the row.
-- ---------------------------------------------------------------------
drop policy "follows are readable by authenticated users" on public.follows;
create policy "follows are readable unless the follower hides them"
  on public.follows for select to authenticated
  using (
    (select auth.uid()) in (follower_id, followee_id)
    or not exists (select 1 from public.profiles p where p.id = follower_id and p.hide_follows)
  );

-- ---------------------------------------------------------------------
-- Ranking without the players who opted out (they still see themselves).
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
      -- Season prizes (see the seasons migration) don't count towards the next ranking.
      join public.xp_events x on x.user_id = p.id and x.created_at >= p_since and x.kind <> 'season'
     where p.city = p_city and p.state = p_state and p.onboarding_completed
       and (not p.hide_from_ranking or p.id = (select auth.uid()))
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
-- Own files: list (for deletion/export) in both buckets.
-- ---------------------------------------------------------------------
create policy "users list their own files"
  on storage.objects for select to authenticated
  using (
    bucket_id in ('avatars', 'event-banners')
    and (storage.foldername(name))[1] = (select auth.uid())::text
  );

-- ---------------------------------------------------------------------
-- Account deletion: removes the auth user; everything owned by the
-- profile goes with it (on delete cascade). Storage files are removed by
-- the app before calling this (direct deletes on storage tables are blocked).
-- ---------------------------------------------------------------------
create or replace function public.delete_my_account()
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user uuid := auth.uid();
begin
  if v_user is null then
    raise exception 'forbidden' using errcode = 'P0001';
  end if;
  delete from auth.users where id = v_user;
end;
$$;

revoke execute on function public.delete_my_account() from public, anon;
grant execute on function public.delete_my_account() to authenticated;
revoke execute on function public.city_leaderboard(text, text, timestamptz, integer) from public, anon;
grant execute on function public.city_leaderboard(text, text, timestamptz, integer) to authenticated;
