-- pgTAP suite for the PickUp schema. Run with: npx supabase test db
-- Everything runs inside a transaction that is rolled back.
begin;
create extension if not exists pgtap with schema extensions;
set search_path = public, extensions;

select plan(39);

-- ---------------------------------------------------------------------
-- Fixtures: 5 confirmed users with accounts older than 24h
-- ---------------------------------------------------------------------
insert into auth.users (id, instance_id, aud, role, email, email_confirmed_at, raw_user_meta_data, created_at, updated_at)
select ('00000000-0000-4000-8000-00000000000' || n)::uuid, '00000000-0000-0000-0000-000000000000',
       'authenticated', 'authenticated', 'p' || n || '@test.local', now() - interval '3 days',
       jsonb_build_object('avatar_url', 'https://lh3.googleusercontent.com/p' || n), now() - interval '3 days', now()
  from generate_series(1, 5) as n;

-- p5 is brand new (not eligible to report)
update auth.users set created_at = now() - interval '1 hour' where id = '00000000-0000-4000-8000-000000000005';

select is((select count(*)::int from profiles), 5, 'a profile is created for every new auth user');
select is((select avatar_url from profiles where id = '00000000-0000-4000-8000-000000000001'),
          'https://lh3.googleusercontent.com/p1', 'OAuth avatar is copied into the profile');

update profiles set username = 'p' || right(id::text, 1), city = 'São Paulo', state = 'SP', onboarding_completed = true;
insert into push_subscriptions (user_id, endpoint, p256dh, auth)
select id, 'https://push.test/' || id, 'BNcRdreALRFXTkOOUHK1EtK2wtaz5Ry4YfYCA', 'tBHItJI5svbpez7KI4CCXg' from profiles;

-- ---------------------------------------------------------------------
-- Profiles: privilege escalation guard
-- ---------------------------------------------------------------------
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-4000-8000-000000000002","role":"authenticated"}', true);

select throws_ok(
  $$ update profiles set is_admin = true where id = '00000000-0000-4000-8000-000000000002' $$,
  '42501', null, 'players cannot make themselves admin');
select lives_ok(
  $$ update profiles set notify_new_events = true where id = '00000000-0000-4000-8000-000000000002' $$,
  'players can opt in to new-racha alerts');

-- ---------------------------------------------------------------------
-- Events: creation, counters, alerts
-- ---------------------------------------------------------------------
select set_config('request.jwt.claims', '{"sub":"00000000-0000-4000-8000-000000000001","role":"authenticated"}', true);
select lives_ok(
  $$ insert into events (creator_id, title, city, state, location_name, address, starts_at, duration_minutes, max_players)
     values ('00000000-0000-4000-8000-000000000001', 'Jogo dos Amigos', 'São Paulo', 'SP', 'Praça Roosevelt',
             'Praça Roosevelt, Consolação', now() + interval '10 minutes', 90, 2) $$,
  'a player creates a racha with the columns the app sends');
-- Pin a known id for the rest of the suite (players cannot choose ids).
reset role;
update events set id = '10000000-0000-4000-8000-000000000001' where title = 'Jogo dos Amigos';
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-4000-8000-000000000001","role":"authenticated"}', true);

select is((select ends_at - starts_at from events where id = '10000000-0000-4000-8000-000000000001'),
          interval '90 minutes', 'ends_at is derived from starts_at + duration');
select throws_ok(
  $$ update events set hype_count = 999 where id = '10000000-0000-4000-8000-000000000001' $$,
  '42501', null, 'clients cannot write hype_count');

reset role;
select is((select count(*)::int from notification_outbox
            where user_id = '00000000-0000-4000-8000-000000000002' and payload->>'tag' like 'new-%'),
          1, 'opted-in players of the same city get a new-racha alert');
select is((select count(*)::int from notification_outbox
            where user_id = '00000000-0000-4000-8000-000000000003' and payload->>'tag' like 'new-%'),
          0, 'players who did not opt in get no alert');
set local role authenticated;

-- ---------------------------------------------------------------------
-- Hype: once per player
-- ---------------------------------------------------------------------
select set_config('request.jwt.claims', '{"sub":"00000000-0000-4000-8000-000000000002","role":"authenticated"}', true);
select lives_ok(
  $$ insert into event_hypes (event_id, user_id) values ('10000000-0000-4000-8000-000000000001', '00000000-0000-4000-8000-000000000002') $$,
  'a player can hype a racha');
select throws_ok(
  $$ insert into event_hypes (event_id, user_id) values ('10000000-0000-4000-8000-000000000001', '00000000-0000-4000-8000-000000000002') $$,
  '23505', null, 'a player cannot hype the same racha twice');
select throws_ok(
  $$ insert into event_hypes (event_id, user_id) values ('10000000-0000-4000-8000-000000000001', '00000000-0000-4000-8000-000000000003') $$,
  '42501', null, 'a player cannot hype on behalf of someone else');
select is((select hype_count from events where id = '10000000-0000-4000-8000-000000000001'), 1, 'hype_count follows the hypes');

-- ---------------------------------------------------------------------
-- Check-in + waitlist (max_players = 2)
-- ---------------------------------------------------------------------
select set_config('request.jwt.claims', '{"sub":"00000000-0000-4000-8000-000000000001","role":"authenticated"}', true);
insert into event_checkins (event_id, user_id) values ('10000000-0000-4000-8000-000000000001', '00000000-0000-4000-8000-000000000001');
select set_config('request.jwt.claims', '{"sub":"00000000-0000-4000-8000-000000000002","role":"authenticated"}', true);
insert into event_checkins (event_id, user_id, status) values ('10000000-0000-4000-8000-000000000001', '00000000-0000-4000-8000-000000000002', 'arrived');
select is((select status::text from event_checkins where user_id = '00000000-0000-4000-8000-000000000002'), 'going',
          'the server decides the check-in status (client value ignored)');

select set_config('request.jwt.claims', '{"sub":"00000000-0000-4000-8000-000000000003","role":"authenticated"}', true);
insert into event_checkins (event_id, user_id) values ('10000000-0000-4000-8000-000000000001', '00000000-0000-4000-8000-000000000003');
select is((select status::text from event_checkins where user_id = '00000000-0000-4000-8000-000000000003'), 'waitlisted',
          'joining a full racha puts the player on the waitlist');
select is((select checkin_count from events where id = '10000000-0000-4000-8000-000000000001'), 2,
          'the waitlist does not count as confirmed');

select throws_ok(
  $$ update event_checkins set status = 'going' where user_id = '00000000-0000-4000-8000-000000000003' $$,
  'P0001', 'invalid_status_change', 'players cannot skip the waitlist');

select set_config('request.jwt.claims', '{"sub":"00000000-0000-4000-8000-000000000004","role":"authenticated"}', true);
insert into event_checkins (event_id, user_id) values ('10000000-0000-4000-8000-000000000001', '00000000-0000-4000-8000-000000000004');

-- p2 leaves: p3 (first in line) is promoted, p4 keeps waiting
select set_config('request.jwt.claims', '{"sub":"00000000-0000-4000-8000-000000000002","role":"authenticated"}', true);
delete from event_checkins where event_id = '10000000-0000-4000-8000-000000000001' and user_id = '00000000-0000-4000-8000-000000000002';
select is((select status::text from event_checkins where user_id = '00000000-0000-4000-8000-000000000003'), 'going',
          'the first player on the waitlist is promoted when a spot opens');
select is((select status::text from event_checkins where user_id = '00000000-0000-4000-8000-000000000004'), 'waitlisted',
          'the next player stays on the waitlist');
select is((select checkin_count from events where id = '10000000-0000-4000-8000-000000000001'), 2,
          'checkin_count stays consistent after promotion');
reset role;
select is((select count(*)::int from notification_outbox
            where user_id = '00000000-0000-4000-8000-000000000003' and payload->>'tag' like 'waitlist-%'),
          1, 'the promoted player is notified');
set local role authenticated;

-- Organizer opens one more spot: p4 is promoted
select set_config('request.jwt.claims', '{"sub":"00000000-0000-4000-8000-000000000001","role":"authenticated"}', true);
update events set max_players = 3 where id = '10000000-0000-4000-8000-000000000001';
select is((select status::text from event_checkins where user_id = '00000000-0000-4000-8000-000000000004'), 'going',
          'raising max_players pulls people from the waitlist');

-- ---------------------------------------------------------------------
-- "Cheguei" window (event starts in 10 minutes -> window is open)
-- ---------------------------------------------------------------------
select set_config('request.jwt.claims', '{"sub":"00000000-0000-4000-8000-000000000003","role":"authenticated"}', true);
select lives_ok(
  $$ update event_checkins set status = 'arrived' where user_id = '00000000-0000-4000-8000-000000000003' $$,
  'a confirmed player can check in at the court around kick-off');

select set_config('request.jwt.claims', '{"sub":"00000000-0000-4000-8000-000000000001","role":"authenticated"}', true);
reset role;
insert into events (id, creator_id, title, city, state, location_name, address, starts_at, series_id)
values ('10000000-0000-4000-8000-000000000002', '00000000-0000-4000-8000-000000000001', 'Racha de Terça',
        'São Paulo', 'SP', 'Ibirapuera', 'Parque Ibirapuera, Portão 3', now() + interval '3 days', '20000000-0000-4000-8000-000000000001'),
       ('10000000-0000-4000-8000-000000000003', '00000000-0000-4000-8000-000000000001', 'Racha de Terça',
        'São Paulo', 'SP', 'Ibirapuera', 'Parque Ibirapuera, Portão 3', now() + interval '10 days', '20000000-0000-4000-8000-000000000001');
select is((select count(*)::int from notification_outbox
            where user_id = '00000000-0000-4000-8000-000000000002' and payload->>'tag' like 'new-%'),
          2, 'a weekly series sends a single new-racha alert');
set local role authenticated;

select set_config('request.jwt.claims', '{"sub":"00000000-0000-4000-8000-000000000003","role":"authenticated"}', true);
insert into event_checkins (event_id, user_id) values ('10000000-0000-4000-8000-000000000002', '00000000-0000-4000-8000-000000000003');
select throws_ok(
  $$ update event_checkins set status = 'arrived' where event_id = '10000000-0000-4000-8000-000000000002' and user_id = '00000000-0000-4000-8000-000000000003' $$,
  'P0001', 'arrival_window_closed', 'check-in at the court is closed days before the game');

-- ---------------------------------------------------------------------
-- Cancel
-- ---------------------------------------------------------------------
select set_config('request.jwt.claims', '{"sub":"00000000-0000-4000-8000-000000000003","role":"authenticated"}', true);
update events set cancelled_at = now() where id = '10000000-0000-4000-8000-000000000002';
select is((select cancelled_at from events where id = '10000000-0000-4000-8000-000000000002'), null,
          'only the organizer can cancel (RLS hides the row from others)');

select set_config('request.jwt.claims', '{"sub":"00000000-0000-4000-8000-000000000001","role":"authenticated"}', true);
update events set cancelled_at = now() where id = '10000000-0000-4000-8000-000000000002';
reset role;
select is((select count(*)::int from notification_outbox
            where user_id = '00000000-0000-4000-8000-000000000003' and payload->>'tag' like 'cancel-%'),
          1, 'players on the list are told when a racha is cancelled');
set local role authenticated;
select throws_ok(
  $$ update events set title = 'Voltou' where id = '10000000-0000-4000-8000-000000000002' $$,
  'P0001', 'event_cancelled', 'a cancelled racha cannot be edited or un-cancelled');
select set_config('request.jwt.claims', '{"sub":"00000000-0000-4000-8000-000000000004","role":"authenticated"}', true);
select throws_ok(
  $$ insert into event_hypes (event_id, user_id) values ('10000000-0000-4000-8000-000000000002', '00000000-0000-4000-8000-000000000004') $$,
  'P0001', 'event_closed', 'a cancelled racha cannot be hyped');
select throws_ok(
  $$ insert into event_checkins (event_id, user_id) values ('10000000-0000-4000-8000-000000000002', '00000000-0000-4000-8000-000000000004') $$,
  'P0001', 'event_closed', 'nobody can join a cancelled racha');

-- ---------------------------------------------------------------------
-- Photo reports
-- ---------------------------------------------------------------------
reset role;
update events set banner_url = 'https://abc.supabase.co/storage/v1/object/public/event-banners/00000000-0000-4000-8000-000000000001/a.webp'
 where id = '10000000-0000-4000-8000-000000000001';
set local role authenticated;



select set_config('request.jwt.claims', '{"sub":"00000000-0000-4000-8000-000000000001","role":"authenticated"}', true);
select throws_ok($$ insert into media_reports (reporter_id, target_type, target_id, media_url, reason) values ('00000000-0000-4000-8000-000000000001', 'event_banner', '10000000-0000-4000-8000-000000000001', 'https://abc.supabase.co/storage/v1/object/public/event-banners/00000000-0000-4000-8000-000000000001/a.webp', 'offensive') $$,
  'P0001', 'own_media', 'nobody can report their own photo');
select set_config('request.jwt.claims', '{"sub":"00000000-0000-4000-8000-000000000005","role":"authenticated"}', true);
select throws_ok($$ insert into media_reports (reporter_id, target_type, target_id, media_url, reason) values ('00000000-0000-4000-8000-000000000005', 'event_banner', '10000000-0000-4000-8000-000000000001', 'https://abc.supabase.co/storage/v1/object/public/event-banners/00000000-0000-4000-8000-000000000001/a.webp', 'offensive') $$,
  'P0001', 'reporter_not_eligible', 'accounts younger than 24h cannot report');

select set_config('request.jwt.claims', '{"sub":"00000000-0000-4000-8000-000000000002","role":"authenticated"}', true);
insert into media_reports (reporter_id, target_type, target_id, media_url, reason) values ('00000000-0000-4000-8000-000000000002', 'event_banner', '10000000-0000-4000-8000-000000000001', 'https://abc.supabase.co/storage/v1/object/public/event-banners/00000000-0000-4000-8000-000000000001/a.webp', 'offensive');
select set_config('request.jwt.claims', '{"sub":"00000000-0000-4000-8000-000000000003","role":"authenticated"}', true);
insert into media_reports (reporter_id, target_type, target_id, media_url, reason) values ('00000000-0000-4000-8000-000000000003', 'event_banner', '10000000-0000-4000-8000-000000000001', 'https://abc.supabase.co/storage/v1/object/public/event-banners/00000000-0000-4000-8000-000000000001/a.webp', 'offensive');
select isnt((select banner_url from events where id = '10000000-0000-4000-8000-000000000001'), null,
            'two reports are not enough to take a photo down');
select set_config('request.jwt.claims', '{"sub":"00000000-0000-4000-8000-000000000004","role":"authenticated"}', true);
insert into media_reports (reporter_id, target_type, target_id, media_url, reason) values ('00000000-0000-4000-8000-000000000004', 'event_banner', '10000000-0000-4000-8000-000000000001', 'https://abc.supabase.co/storage/v1/object/public/event-banners/00000000-0000-4000-8000-000000000001/a.webp', 'offensive');
select is((select banner_url from events where id = '10000000-0000-4000-8000-000000000001'), null,
          'the third distinct report takes the photo down');

select set_config('request.jwt.claims', '{"sub":"00000000-0000-4000-8000-000000000001","role":"authenticated"}', true);
select throws_ok(
  $$ update events set banner_url = 'https://abc.supabase.co/storage/v1/object/public/event-banners/00000000-0000-4000-8000-000000000001/a.webp'
      where id = '10000000-0000-4000-8000-000000000001' $$,
  'P0001', 'media_blocked', 'a removed photo cannot be put back');
reset role;
select is((select count(*)::int from notification_outbox
            where user_id = '00000000-0000-4000-8000-000000000001' and payload->>'tag' like 'media-removed-%'),
          1, 'the owner is told their photo was removed');

-- ---------------------------------------------------------------------
-- Admin + public RPCs
-- ---------------------------------------------------------------------
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-4000-8000-000000000002","role":"authenticated"}', true);
select throws_ok($$ select * from admin_list_reported_media() $$, '42501', null, 'non-admins cannot list reports');

reset role;
update profiles set is_admin = true where id = '00000000-0000-4000-8000-000000000002';
set local role authenticated;
select is((select report_count::int from admin_list_reported_media() limit 1), 3, 'admins see the report queue');

set local role anon;
select is((select title from get_public_event('10000000-0000-4000-8000-000000000001')), 'Jogo dos Amigos',
          'anyone with the link can see the public preview');

select * from finish();
rollback;
