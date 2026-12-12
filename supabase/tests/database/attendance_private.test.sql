-- pgTAP: attendance ("veio" / "furou") and private games.
begin;
create extension if not exists pgtap with schema extensions;
set search_path = public, extensions;

select plan(22);

-- d1 organizes; d2 and d3 play; d4 follows d1; d5 wants alerts for new games in the city.
insert into auth.users (id, instance_id, aud, role, email, email_confirmed_at, created_at, updated_at)
select ('00000000-0000-4000-d000-00000000000' || n)::uuid, '00000000-0000-0000-0000-000000000000',
       'authenticated', 'authenticated', 'd' || n || '@test.local', now(), now(), now()
  from generate_series(1, 5) as n;
update profiles set username = 'd' || right(id::text, 1), city = 'Recife', state = 'PE', onboarding_completed = true;
update profiles set notify_new_events = true where id = '00000000-0000-4000-d000-000000000005';
insert into push_subscriptions (user_id, endpoint, p256dh, auth)
select id, 'https://push.test/' || id, 'BNcRdreALRFXTkOOUHK1EtK2wtaz5Ry4YfYCA', 'tBHItJI5svbpez7KI4CCXg' from profiles;
insert into follows (follower_id, followee_id)
values ('00000000-0000-4000-d000-000000000004', '00000000-0000-4000-d000-000000000001');

-- ---------------------------------------------------------------------
-- Attendance
-- ---------------------------------------------------------------------
-- A: started 30 min ago (still running). B: ended 4 days ago.
insert into events (id, creator_id, title, city, state, location_name, address, latitude, longitude, starts_at)
values
  ('90000000-0000-4000-d000-000000000001', '00000000-0000-4000-d000-000000000001', 'Racha A', 'Recife', 'PE',
   'Quadra do Derby', 'Praça do Derby', -8.0570, -34.8990, now() - interval '30 minutes'),
  ('90000000-0000-4000-d000-000000000002', '00000000-0000-4000-d000-000000000001', 'Racha B', 'Recife', 'PE',
   'Quadra do Derby', 'Praça do Derby', -8.0570, -34.8990, now() - interval '4 days');
insert into event_checkins (event_id, user_id) values
  ('90000000-0000-4000-d000-000000000001', '00000000-0000-4000-d000-000000000001'),
  ('90000000-0000-4000-d000-000000000001', '00000000-0000-4000-d000-000000000002'),
  ('90000000-0000-4000-d000-000000000001', '00000000-0000-4000-d000-000000000003');

set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-4000-d000-000000000003","role":"authenticated"}', true);
select mark_arrival('90000000-0000-4000-d000-000000000001', -8.0571, -34.8991, 10);

select set_config('request.jwt.claims', '{"sub":"00000000-0000-4000-d000-000000000002","role":"authenticated"}', true);
select throws_ok(
  $$delete from event_checkins where event_id = '90000000-0000-4000-d000-000000000001'
      and user_id = '00000000-0000-4000-d000-000000000002'$$,
  'P0001', 'event_started', 'confirmed players cannot leave after kick-off');
select throws_ok(
  $$select mark_attendance('90000000-0000-4000-d000-000000000001', '00000000-0000-4000-d000-000000000003', false)$$,
  'P0001', 'forbidden', 'only the organizer marks presence');

select set_config('request.jwt.claims', '{"sub":"00000000-0000-4000-d000-000000000001","role":"authenticated"}', true);
select throws_ok(
  $$select mark_attendance('90000000-0000-4000-d000-000000000001', '00000000-0000-4000-d000-000000000003', false)$$,
  'P0001', 'arrival_verified', 'a GPS-verified arrival cannot be marked as a no-show');
select throws_ok(
  $$select mark_attendance('90000000-0000-4000-d000-000000000001', '00000000-0000-4000-d000-000000000001', true)$$,
  'P0001', 'cannot_mark_self', 'the organizer does not mark themselves');
select throws_ok(
  $$select mark_attendance('90000000-0000-4000-d000-000000000002', '00000000-0000-4000-d000-000000000002', false)$$,
  'P0001', 'attendance_window_closed', 'marks close 48 h after the end');
select throws_ok(
  $$select mark_attendance('90000000-0000-4000-d000-000000000001', '00000000-0000-4000-d000-000000000004', false)$$,
  'P0001', 'player_not_confirmed', 'only confirmed players can be marked');

select lives_ok(
  $$select mark_attendance('90000000-0000-4000-d000-000000000001', '00000000-0000-4000-d000-000000000002', false)$$,
  'the organizer marks a no-show');
select is((select count(*)::int from event_attendance where event_id = '90000000-0000-4000-d000-000000000001'), 1,
          'the organizer sees the marks of their game');

reset role;
select is((select count(*)::int from xp_events
            where user_id = '00000000-0000-4000-d000-000000000002' and kind = 'join'
              and ref = '90000000-0000-4000-d000-000000000001'), 0,
          'a no-show loses the join XP');
set local role authenticated;

select set_config('request.jwt.claims', '{"sub":"00000000-0000-4000-d000-000000000002","role":"authenticated"}', true);
select is((select present from event_attendance where user_id = '00000000-0000-4000-d000-000000000002'), false,
          'the player sees their own mark');
select set_config('request.jwt.claims', '{"sub":"00000000-0000-4000-d000-000000000003","role":"authenticated"}', true);
select is((select count(*)::int from event_attendance), 0, 'other players do not see marks');

select is((select row(counted, no_shows)::text from player_reliability('00000000-0000-4000-d000-000000000002')), '(1,1)',
          'reliability counts the no-show');
select is((select row(counted, no_shows)::text from player_reliability('00000000-0000-4000-d000-000000000003')), '(1,0)',
          'a GPS arrival counts as present without a mark');

select set_config('request.jwt.claims', '{"sub":"00000000-0000-4000-d000-000000000001","role":"authenticated"}', true);
select mark_attendance('90000000-0000-4000-d000-000000000001', '00000000-0000-4000-d000-000000000002', true);
reset role;
select is((select count(*)::int from xp_events
            where user_id = '00000000-0000-4000-d000-000000000002' and kind = 'join'
              and ref = '90000000-0000-4000-d000-000000000001'), 1,
          'correcting the mark gives the join XP back');

-- ---------------------------------------------------------------------
-- Private games
-- ---------------------------------------------------------------------
-- C and D: a private weekly series. E: a public game.
delete from notification_outbox;
insert into events (id, creator_id, series_id, visibility, title, city, state, location_name, address, starts_at)
values
  ('90000000-0000-4000-d000-000000000003', '00000000-0000-4000-d000-000000000001', '90000000-0000-4000-d000-0000000000ff',
   'private', 'Racha da turma', 'Recife', 'PE', 'Quadra do Derby', 'Praça do Derby', now() + interval '1 day'),
  ('90000000-0000-4000-d000-000000000004', '00000000-0000-4000-d000-000000000001', '90000000-0000-4000-d000-0000000000ff',
   'private', 'Racha da turma', 'Recife', 'PE', 'Quadra do Derby', 'Praça do Derby', now() + interval '8 days');
insert into event_checkins (event_id, user_id) values
  ('90000000-0000-4000-d000-000000000003', '00000000-0000-4000-d000-000000000001');
insert into events (id, creator_id, title, city, state, location_name, address, starts_at)
values ('90000000-0000-4000-d000-000000000005', '00000000-0000-4000-d000-000000000001', 'Racha aberto', 'Recife', 'PE',
        'Quadra do Derby', 'Praça do Derby', now() + interval '2 days');

select is((select count(*)::int from notification_outbox where payload->>'tag' in
            ('new-90000000-0000-4000-d000-000000000003', 'new-90000000-0000-4000-d000-000000000004')), 0,
          'private games do not alert the city');
select is((select count(*)::int from notification_outbox where payload->>'tag' = 'new-90000000-0000-4000-d000-000000000005'), 1,
          'public games still alert the city');
select is((select count(*)::int from notification_outbox where payload->>'tag' = 'follow-90000000-0000-4000-d000-000000000003'), 0,
          'followers are not told about private games');

set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-4000-d000-000000000004","role":"authenticated"}', true);
select is((select count(*)::int from events where series_id = '90000000-0000-4000-d000-0000000000ff'), 0,
          'a private game is hidden from people without the link');
select is((select count(*)::int from event_checkins where event_id = '90000000-0000-4000-d000-000000000003'), 0,
          'and so is its player list');

select is(grant_event_access('90000000-0000-4000-d000-000000000003'), true, 'opening the link grants access');
select is((select count(*)::int from events where series_id = '90000000-0000-4000-d000-0000000000ff'), 2,
          'access to one game opens the whole weekly series');

select set_config('request.jwt.claims', '{"sub":"00000000-0000-4000-d000-000000000005","role":"authenticated"}', true);
select is((select visibility::text from get_public_event('90000000-0000-4000-d000-000000000003')), 'private',
          'the share preview says the game is private');

select * from finish();
rollback;
