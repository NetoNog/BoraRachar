-- pgTAP: racha wall (comments + reports) and following players.
begin;
create extension if not exists pgtap with schema extensions;
set search_path = public, extensions;

select plan(19);

-- s1 organizer, s2..s5 players (s5 is a brand-new account)
insert into auth.users (id, instance_id, aud, role, email, email_confirmed_at, created_at, updated_at)
select ('00000000-0000-4000-a000-00000000000' || n)::uuid, '00000000-0000-0000-0000-000000000000',
       'authenticated', 'authenticated', 's' || n || '@test.local', now() - interval '3 days',
       now() - interval '3 days', now()
  from generate_series(1, 5) as n;
update auth.users set created_at = now() - interval '1 hour' where id = '00000000-0000-4000-a000-000000000005';

update profiles set username = 's' || right(id::text, 1), city = 'Recife', state = 'PE', onboarding_completed = true;
insert into push_subscriptions (user_id, endpoint, p256dh, auth)
select id, 'https://push.test/' || id, 'BNcRdreALRFXTkOOUHK1EtK2wtaz5Ry4YfYCA', 'tBHItJI5svbpez7KI4CCXg' from profiles;

insert into events (id, creator_id, title, city, state, location_name, address, starts_at)
values ('20000000-0000-4000-a000-000000000001', '00000000-0000-4000-a000-000000000001', 'Racha da Jaqueira',
        'Recife', 'PE', 'Parque da Jaqueira', 'Av. Rui Barbosa', now() + interval '1 day');

-- ---------------------------------------------------------------------
-- Follows
-- ---------------------------------------------------------------------
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-4000-a000-000000000002","role":"authenticated"}', true);
select lives_ok(
  $$ insert into follows (followee_id) values ('00000000-0000-4000-a000-000000000003') $$,
  'a player follows another (follower defaults to the caller)');
select throws_ok(
  $$ insert into follows (followee_id) values ('00000000-0000-4000-a000-000000000002') $$,
  '23514', null, 'a player cannot follow themselves');
select throws_ok(
  $$ insert into follows (follower_id, followee_id)
     values ('00000000-0000-4000-a000-000000000004', '00000000-0000-4000-a000-000000000003') $$,
  '42501', null, 'a player cannot follow on behalf of someone else');

select set_config('request.jwt.claims', '{"sub":"00000000-0000-4000-a000-000000000004","role":"authenticated"}', true);
insert into follows (followee_id) values ('00000000-0000-4000-a000-000000000003');
-- s4 is already in the racha: must not be told that s3 joined.
insert into event_checkins (event_id, user_id) values ('20000000-0000-4000-a000-000000000001', '00000000-0000-4000-a000-000000000004');

select set_config('request.jwt.claims', '{"sub":"00000000-0000-4000-a000-000000000003","role":"authenticated"}', true);
insert into event_checkins (event_id, user_id) values ('20000000-0000-4000-a000-000000000001', '00000000-0000-4000-a000-000000000003');

reset role;
select is((select payload->>'title' from notification_outbox
            where user_id = '00000000-0000-4000-a000-000000000002' and payload->>'tag' like 'follow-%'),
          '👀 s3 vai colar', 'followers get a push when the player confirms');
select is((select count(*)::int from notification_outbox
            where user_id = '00000000-0000-4000-a000-000000000004' and payload->>'tag' like 'follow-%'),
          0, 'followers already in the racha are not notified');

-- A weekly series created by a followed organizer alerts once.
insert into follows (follower_id, followee_id) values ('00000000-0000-4000-a000-000000000005', '00000000-0000-4000-a000-000000000001');
insert into events (id, creator_id, series_id, title, city, state, location_name, address, starts_at)
select ('30000000-0000-4000-a000-00000000000' || w)::uuid, '00000000-0000-4000-a000-000000000001',
       '40000000-0000-4000-a000-000000000001', 'Racha fixo', 'Recife', 'PE', 'Quadra X', 'Rua Y',
       now() + (w || ' weeks')::interval
  from generate_series(1, 3) as w;
insert into event_checkins (event_id, user_id)
select id, '00000000-0000-4000-a000-000000000001' from events where series_id = '40000000-0000-4000-a000-000000000001';
select is((select count(*)::int from notification_outbox
            where user_id = '00000000-0000-4000-a000-000000000005' and payload->>'tag' like 'follow-%'),
          1, 'a whole series joined at once sends one push');
select is((select payload->>'title' from notification_outbox
            where user_id = '00000000-0000-4000-a000-000000000005' and payload->>'tag' like 'follow-%'),
          '🏀 s1 marcou um racha', 'the organizer''s own racha reads as a new racha');

-- Daily cap of 5 follow pushes per follower.
insert into events (id, creator_id, title, city, state, location_name, address, starts_at)
select ('50000000-0000-4000-a000-00000000000' || n)::uuid, '00000000-0000-4000-a000-000000000001', 'Extra ' || n,
       'Recife', 'PE', 'Quadra ' || n, 'Rua ' || n, now() + interval '2 days'
  from generate_series(1, 6) as n;
insert into event_checkins (event_id, user_id)
select id, '00000000-0000-4000-a000-000000000001' from events where title like 'Extra %';
select is((select count(*)::int from notification_outbox
            where user_id = '00000000-0000-4000-a000-000000000005' and payload->>'tag' like 'follow-%'),
          5, 'at most 5 follow pushes per follower per day');

-- ---------------------------------------------------------------------
-- Wall
-- ---------------------------------------------------------------------
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-4000-a000-000000000002","role":"authenticated"}', true);
select lives_ok(
  $$ insert into event_comments (id, event_id, body)
     values ('60000000-0000-4000-a000-000000000001', '20000000-0000-4000-a000-000000000001', '  Levo a bola  ') $$,
  'a player posts on the wall');
select is((select body from event_comments where id = '60000000-0000-4000-a000-000000000001'),
          'Levo a bola', 'comments are trimmed');
select throws_ok(
  $$ insert into event_comments (event_id, body) values ('20000000-0000-4000-a000-000000000001', '   ') $$,
  '23514', null, 'blank comments are rejected');
select throws_ok(
  $$ update event_comments set hidden_at = null $$,
  '42501', null, 'players cannot unhide or edit comments');

select set_config('request.jwt.claims', '{"sub":"00000000-0000-4000-a000-000000000003","role":"authenticated"}', true);
insert into event_comments (id, event_id, body)
values ('60000000-0000-4000-a000-000000000002', '20000000-0000-4000-a000-000000000001', 'comentário ofensivo');
delete from event_comments where id = '60000000-0000-4000-a000-000000000001';
select is((select count(*)::int from event_comments where id = '60000000-0000-4000-a000-000000000001'),
          1, 'players cannot delete other players'' comments');

select throws_ok(
  $$ insert into comment_reports (comment_id, reason) values ('60000000-0000-4000-a000-000000000002', 'offensive') $$,
  'P0001', 'own_comment', 'players cannot report their own comment');

select set_config('request.jwt.claims', '{"sub":"00000000-0000-4000-a000-000000000005","role":"authenticated"}', true);
select throws_ok(
  $$ insert into comment_reports (comment_id, reason) values ('60000000-0000-4000-a000-000000000002', 'offensive') $$,
  'P0001', 'reporter_not_eligible', 'brand-new accounts cannot report');

select set_config('request.jwt.claims', '{"sub":"00000000-0000-4000-a000-000000000002","role":"authenticated"}', true);
insert into comment_reports (comment_id, reason) values ('60000000-0000-4000-a000-000000000002', 'offensive');
select set_config('request.jwt.claims', '{"sub":"00000000-0000-4000-a000-000000000004","role":"authenticated"}', true);
insert into comment_reports (comment_id, reason) values ('60000000-0000-4000-a000-000000000002', 'offensive');
select is((select count(*)::int from event_comments where id = '60000000-0000-4000-a000-000000000002'),
          1, 'two reports keep the comment visible');
select set_config('request.jwt.claims', '{"sub":"00000000-0000-4000-a000-000000000001","role":"authenticated"}', true);
insert into comment_reports (comment_id, reason) values ('60000000-0000-4000-a000-000000000002', 'offensive');
select is((select count(*)::int from event_comments where id = '60000000-0000-4000-a000-000000000002'),
          0, 'the third report hides the comment');

-- The organizer moderates their own racha.
delete from event_comments where id = '60000000-0000-4000-a000-000000000001';
select is((select count(*)::int from event_comments where event_id = '20000000-0000-4000-a000-000000000001'),
          0, 'the organizer can delete any comment in their racha');

reset role;
update events set cancelled_at = now() where id = '20000000-0000-4000-a000-000000000001';
set local role authenticated;
select throws_ok(
  $$ insert into event_comments (event_id, body) values ('20000000-0000-4000-a000-000000000001', 'oi') $$,
  'P0001', 'event_cancelled', 'cancelled rachas take no comments');

select * from finish();
rollback;
