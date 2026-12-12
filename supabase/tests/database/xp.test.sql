-- pgTAP: XP ledger, levels and the city ranking.
begin;
create extension if not exists pgtap with schema extensions;
set search_path = public, extensions;

select plan(22);

insert into auth.users (id, instance_id, aud, role, email, email_confirmed_at, created_at, updated_at)
select ('00000000-0000-4000-b000-00000000000' || n)::uuid, '00000000-0000-0000-0000-000000000000',
       'authenticated', 'authenticated', 'x' || n || '@test.local', now(), now(), now()
  from generate_series(1, 3) as n;
update profiles set username = 'x' || right(id::text, 1), city = 'Natal', state = 'RN', onboarding_completed = true;
insert into push_subscriptions (user_id, endpoint, p256dh, auth)
select id, 'https://push.test/' || id, 'BNcRdreALRFXTkOOUHK1EtK2wtaz5Ry4YfYCA', 'tBHItJI5svbpez7KI4CCXg' from profiles;

-- Last week's game (x2 arrived) and today's game, both organized by x1.
insert into events (id, creator_id, title, city, state, location_name, address, latitude, longitude, starts_at)
values
  ('70000000-0000-4000-b000-000000000001', '00000000-0000-4000-b000-000000000001', 'Semana passada',
   'Natal', 'RN', 'Quadra A', 'Rua A', -5.7945, -35.2110, now() - interval '7 days'),
  ('70000000-0000-4000-b000-000000000002', '00000000-0000-4000-b000-000000000001', 'Hoje',
   'Natal', 'RN', 'Quadra A', 'Rua A', -5.7945, -35.2110, now() + interval '10 minutes'),
  ('70000000-0000-4000-b000-000000000003', '00000000-0000-4000-b000-000000000001', 'Sem localização',
   'Natal', 'RN', 'Quadra B', 'Rua B', null, null, now() + interval '15 minutes');
-- History fixture: past games can't take check-ins, so skip triggers for this row.
set local session_replication_role = replica;
insert into event_checkins (event_id, user_id, status, verified_arrival)
values ('70000000-0000-4000-b000-000000000001', '00000000-0000-4000-b000-000000000002', 'arrived', true);
set local session_replication_role = origin;
delete from xp_events;
update profiles set xp = 0;

select is(xp_level(0), 1, 'level 1 at 0 XP');
select is(xp_level(99), 1, 'still level 1 at 99 XP');
select is(xp_level(100), 2, 'level 2 at 100 XP');
select is(xp_level(4500), 10, 'level 10 at 4500 XP');

-- ---------------------------------------------------------------------
-- Clients cannot touch XP
-- ---------------------------------------------------------------------
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-4000-b000-000000000002","role":"authenticated"}', true);
select throws_ok(
  $$ update profiles set xp = 99999 where id = '00000000-0000-4000-b000-000000000002' $$,
  '42501', null, 'players cannot write their XP');
select throws_ok(
  $$ insert into xp_events (user_id, kind, ref, points) values ('00000000-0000-4000-b000-000000000002', 'arrive', 'x', 9999) $$,
  '42501', null, 'players cannot write XP events');

-- ---------------------------------------------------------------------
-- Earning
-- ---------------------------------------------------------------------
insert into event_checkins (event_id, user_id) values ('70000000-0000-4000-b000-000000000002', '00000000-0000-4000-b000-000000000002');
select is((select xp from profiles where id = '00000000-0000-4000-b000-000000000002'), 10, '+10 XP for confirming');

delete from event_checkins where event_id = '70000000-0000-4000-b000-000000000002' and user_id = '00000000-0000-4000-b000-000000000002';
select is((select xp from profiles where id = '00000000-0000-4000-b000-000000000002'), 0, 'leaving the racha takes the XP back');

insert into event_checkins (event_id, user_id) values ('70000000-0000-4000-b000-000000000002', '00000000-0000-4000-b000-000000000002');
select throws_ok(
  $$ select mark_arrival('70000000-0000-4000-b000-000000000002', -5.8100, -35.2110, 10) $$,
  'P0001', 'too_far_from_court', 'the server rejects a "Cheguei!" far from the court');
select throws_ok(
  $$ select mark_arrival('70000000-0000-4000-b000-000000000002') $$,
  'P0001', 'location_required', 'courts with coordinates require the player''s location');
select is(mark_arrival('70000000-0000-4000-b000-000000000002', -5.7950, -35.2112, 15), true,
          'a "Cheguei!" within 500 m is verified');
select is((select xp from profiles where id = '00000000-0000-4000-b000-000000000002'), 85,
          '+50 for arriving and +25 streak bonus (arrived last week too)');

select is((select count(*)::int from xp_events where kind <> 'mission'), 3,
          'players only see their own XP history (join, arrive, streak)');

select set_config('request.jwt.claims', '{"sub":"00000000-0000-4000-b000-000000000003","role":"authenticated"}', true);
insert into event_hypes (event_id, user_id) values ('70000000-0000-4000-b000-000000000002', '00000000-0000-4000-b000-000000000003');
insert into event_comments (event_id, body)
select '70000000-0000-4000-b000-000000000002', 'recado ' || n from generate_series(1, 7) as n;

reset role;
select is((select xp from profiles where id = '00000000-0000-4000-b000-000000000001'), 17,
          'the organizer gets +15 per player who arrives and +2 per hype');
-- Ledger without weekly missions (which ones are active depends on the week).
select is((select sum(points)::int from xp_events where user_id = '00000000-0000-4000-b000-000000000003' and kind <> 'mission'), 10,
          'comments give +2 XP each and hyping gives nothing to the one who hypes');
select is((select count(*)::int from xp_events where kind = 'comment'), 5, 'only 5 comments per day earn XP');

-- Hyping your own racha earns nothing.
insert into event_hypes (event_id, user_id) values ('70000000-0000-4000-b000-000000000002', '00000000-0000-4000-b000-000000000001');
select is((select xp from profiles where id = '00000000-0000-4000-b000-000000000001'), 17, 'no XP for hyping your own racha');

-- ---------------------------------------------------------------------
-- Level-up push
-- ---------------------------------------------------------------------
select is((select count(*)::int from notification_outbox
            where user_id = '00000000-0000-4000-b000-000000000002' and payload->>'tag' = 'level-up'), 0,
          'no level-up below 100 XP');
select award_xp('00000000-0000-4000-b000-000000000002', 'join', 'bonus-test', 20);
select is((select payload->>'title' from notification_outbox
            where user_id = '00000000-0000-4000-b000-000000000002' and payload->>'tag' = 'level-up'),
          '⬆️ Você subiu para o nível 2!', 'crossing a level threshold sends a push');

-- ---------------------------------------------------------------------
-- Ranking
-- ---------------------------------------------------------------------
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-4000-b000-000000000001","role":"authenticated"}', true);
select is((select username from city_leaderboard('Natal', 'RN', now() - interval '30 days', 1) where rank = 1), 'x2',
          'the ranking orders players by XP earned in the period');
select is((select count(*)::int from city_leaderboard('Natal', 'RN', now() - interval '30 days', 1)), 2,
          'the caller always sees their own position');

-- Courts without coordinates: the arrival counts, but earns no XP.
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-4000-b000-000000000002","role":"authenticated"}', true);
insert into event_checkins (event_id, user_id) values ('70000000-0000-4000-b000-000000000003', '00000000-0000-4000-b000-000000000002');
select mark_arrival('70000000-0000-4000-b000-000000000003');
reset role;
select is((select count(*)::int from xp_events
            where user_id = '00000000-0000-4000-b000-000000000002' and kind = 'arrive'
              and ref = '70000000-0000-4000-b000-000000000003'), 0,
          'an unverified arrival (court without coordinates) earns no arrival XP');

select * from finish();
rollback;
