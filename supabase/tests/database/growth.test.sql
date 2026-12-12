-- pgTAP: privacy, account deletion, weekly missions, invites, seasons, streak push.
begin;
create extension if not exists pgtap with schema extensions;
set search_path = public, extensions;

select plan(21);

-- g1..g4 have 10-day-old profiles; g5 just signed up.
insert into auth.users (id, instance_id, aud, role, email, email_confirmed_at, created_at, updated_at)
select ('00000000-0000-4000-c000-00000000000' || n)::uuid, '00000000-0000-0000-0000-000000000000',
       'authenticated', 'authenticated', 'g' || n || '@test.local', now(), now() - interval '3 days', now()
  from generate_series(1, 5) as n;
update profiles set username = 'g' || right(id::text, 1), city = 'Fortaleza', state = 'CE', onboarding_completed = true;
update profiles set created_at = now() - interval '10 days' where id <> '00000000-0000-4000-c000-000000000005';
insert into push_subscriptions (user_id, endpoint, p256dh, auth)
select id, 'https://push.test/' || id, 'BNcRdreALRFXTkOOUHK1EtK2wtaz5Ry4YfYCA', 'tBHItJI5svbpez7KI4CCXg' from profiles;

insert into events (id, creator_id, title, city, state, location_name, address, latitude, longitude, starts_at)
values
  ('80000000-0000-4000-c000-000000000001', '00000000-0000-4000-c000-000000000001', 'Racha 1', 'Fortaleza', 'CE',
   'Quadra Beira-Mar', 'Av. Beira Mar', -3.7250, -38.4950, now() + interval '10 minutes'),
  ('80000000-0000-4000-c000-000000000002', '00000000-0000-4000-c000-000000000001', 'Racha 2', 'Fortaleza', 'CE',
   'Quadra do Cocó', 'Parque do Cocó', -3.7450, -38.4800, now() + interval '20 minutes');

-- ---------------------------------------------------------------------
-- Privacy
-- ---------------------------------------------------------------------
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-4000-c000-000000000002","role":"authenticated"}', true);
insert into follows (followee_id) values ('00000000-0000-4000-c000-000000000003');
update profiles set hide_follows = true, hide_from_ranking = true where id = '00000000-0000-4000-c000-000000000002';

select set_config('request.jwt.claims', '{"sub":"00000000-0000-4000-c000-000000000004","role":"authenticated"}', true);
select is((select count(*)::int from follows where follower_id = '00000000-0000-4000-c000-000000000002'), 0,
          'others cannot see who a player with hidden follows follows');
select set_config('request.jwt.claims', '{"sub":"00000000-0000-4000-c000-000000000003","role":"authenticated"}', true);
select is((select count(*)::int from follows where follower_id = '00000000-0000-4000-c000-000000000002'), 1,
          'the followed player still sees the follow');

reset role;
select award_xp('00000000-0000-4000-c000-000000000002', 'join', 'test', 40);
select award_xp('00000000-0000-4000-c000-000000000004', 'join', 'test', 30);
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-4000-c000-000000000004","role":"authenticated"}', true);
select is((select count(*)::int from city_leaderboard('Fortaleza', 'CE', now() - interval '1 day')
            where user_id = '00000000-0000-4000-c000-000000000002'), 0,
          'players who opted out are left out of the ranking');
select set_config('request.jwt.claims', '{"sub":"00000000-0000-4000-c000-000000000002","role":"authenticated"}', true);
select is((select count(*)::int from city_leaderboard('Fortaleza', 'CE', now() - interval '1 day')
            where user_id = '00000000-0000-4000-c000-000000000002'), 1,
          'they still see their own position');

-- ---------------------------------------------------------------------
-- Invites
-- ---------------------------------------------------------------------
select set_config('request.jwt.claims', '{"sub":"00000000-0000-4000-c000-000000000004","role":"authenticated"}', true);
select is(claim_referral((select invite_code from profiles where id = '00000000-0000-4000-c000-000000000001')), false,
          'accounts older than 7 days cannot claim an invite');

select set_config('request.jwt.claims', '{"sub":"00000000-0000-4000-c000-000000000005","role":"authenticated"}', true);
select is(claim_referral((select invite_code from profiles where id = '00000000-0000-4000-c000-000000000005')), false,
          'nobody invites themselves');
select is(claim_referral((select invite_code from profiles where id = '00000000-0000-4000-c000-000000000001')), true,
          'a new player links the friend who invited them');
select is(claim_referral((select invite_code from profiles where id = '00000000-0000-4000-c000-000000000003')), false,
          'the inviter cannot be changed afterwards');

-- g5 plays twice this week (verified): referral bonus + "arrive2" mission.
insert into event_checkins (event_id, user_id) values
  ('80000000-0000-4000-c000-000000000001', '00000000-0000-4000-c000-000000000005'),
  ('80000000-0000-4000-c000-000000000002', '00000000-0000-4000-c000-000000000005');
select mark_arrival('80000000-0000-4000-c000-000000000001', -3.7251, -38.4951, 10);

select is((select progress from mission_progress('00000000-0000-4000-c000-000000000005') where mission = 'arrive2'), 1,
          'mission progress counts verified arrivals of the week');
select is((select count(*)::int from mission_progress('00000000-0000-4000-c000-000000000005')), 3,
          'three missions are active each week');

select mark_arrival('80000000-0000-4000-c000-000000000002', -3.7451, -38.4801, 10);

reset role;
select is((select points from xp_events
            where user_id = '00000000-0000-4000-c000-000000000001' and kind = 'referral'), 100,
          'the inviter gets +100 XP when the friend first checks in at a court');
select is((select count(*)::int from notification_outbox
            where user_id = '00000000-0000-4000-c000-000000000001' and payload->>'tag' like 'referral-%'), 1,
          'the inviter is notified once');
select is((select points from xp_events
            where user_id = '00000000-0000-4000-c000-000000000005' and kind = 'mission' and ref like '%:arrive2'), 100,
          'completing a weekly mission awards its XP');
select is((select count(*)::int from notification_outbox
            where user_id = '00000000-0000-4000-c000-000000000005' and payload->>'tag' like 'mission-%:arrive2'), 1,
          'and sends a push');

-- ---------------------------------------------------------------------
-- Seasons (close the current month as if it were already next month)
-- ---------------------------------------------------------------------
select ok(close_seasons(now() + interval '1 month') > 0, 'closing a season awards the city top 3');
select is((select count(*)::int from season_awards where user_id = '00000000-0000-4000-c000-000000000002'), 0,
          'players hidden from the ranking get no trophy');
select is(close_seasons(now() + interval '1 month'), 0, 'a season is closed only once');

-- ---------------------------------------------------------------------
-- "Don't lose your streak" (g3 played last week, not yet this week)
-- ---------------------------------------------------------------------
insert into events (id, creator_id, title, city, state, location_name, address, latitude, longitude, starts_at)
values ('80000000-0000-4000-c000-000000000003', '00000000-0000-4000-c000-000000000001', 'Semana passada', 'Fortaleza', 'CE',
        'Quadra Beira-Mar', 'Av. Beira Mar', -3.7250, -38.4950, week_start(now()) - interval '3 days');
set local session_replication_role = replica;
insert into event_checkins (event_id, user_id, status, verified_arrival)
values ('80000000-0000-4000-c000-000000000003', '00000000-0000-4000-c000-000000000003', 'arrived', true);
set local session_replication_role = origin;

select is(enqueue_streak_reminders(week_start(now()) + interval '2 days 11 hours'), 0, 'no streak push outside Saturdays');
select is(enqueue_streak_reminders(week_start(now()) + interval '5 days 11 hours'), 1,
          'on Saturday, players who played last week but not this week get one push');

-- ---------------------------------------------------------------------
-- Account deletion
-- ---------------------------------------------------------------------
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-4000-c000-000000000004","role":"authenticated"}', true);
select lives_ok($$ select delete_my_account() $$, 'a player deletes their own account');
reset role;
select is((select count(*)::int from auth.users where id = '00000000-0000-4000-c000-000000000004')
          + (select count(*)::int from profiles where id = '00000000-0000-4000-c000-000000000004'), 0,
          'the auth user and the profile are gone');

select * from finish();
rollback;
