-- pgTAP: recommended level and favorite courts (+ new-racha push routing).
begin;
create extension if not exists pgtap with schema extensions;
set search_path = public, extensions;

select plan(12);

insert into auth.users (id, instance_id, aud, role, email, email_confirmed_at, created_at, updated_at)
select ('00000000-0000-4000-9000-00000000000' || n)::uuid, '00000000-0000-0000-0000-000000000000',
       'authenticated', 'authenticated', 'f' || n || '@test.local', now(), now(), now()
  from generate_series(1, 4) as n;

update profiles set username = 'f' || right(id::text, 1), city = 'São Paulo', state = 'SP', onboarding_completed = true;
-- f2 wants city alerts AND has the court as favorite: must get one push, not two.
update profiles set notify_new_events = true where id = '00000000-0000-4000-9000-000000000002';
insert into push_subscriptions (user_id, endpoint, p256dh, auth)
select id, 'https://push.test/' || id, 'BNcRdreALRFXTkOOUHK1EtK2wtaz5Ry4YfYCA', 'tBHItJI5svbpez7KI4CCXg' from profiles;

-- ---------------------------------------------------------------------
-- Favorites: own rows only, no update, limit
-- ---------------------------------------------------------------------
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-4000-9000-000000000002","role":"authenticated"}', true);
select lives_ok(
  $$ insert into favorite_courts (name, city, state, latitude, longitude)
     values ('Praça Roosevelt', 'São Paulo', 'SP', -23.5487, -46.6468) $$,
  'a player favorites a court (user_id defaults to the caller)');
select throws_ok(
  $$ insert into favorite_courts (user_id, name, city, state)
     values ('00000000-0000-4000-9000-000000000003', 'Outra', 'São Paulo', 'SP') $$,
  '42501', null, 'a player cannot add favorites for someone else');
select throws_ok(
  $$ update favorite_courts set name = 'x' $$,
  '42501', null, 'favorites cannot be edited');

select set_config('request.jwt.claims', '{"sub":"00000000-0000-4000-9000-000000000003","role":"authenticated"}', true);
insert into favorite_courts (name, city, state) values ('Quadra do Ibirapuera', 'São Paulo', 'SP');
select is((select count(*)::int from favorite_courts), 1, 'players only see their own favorites');

select set_config('request.jwt.claims', '{"sub":"00000000-0000-4000-9000-000000000004","role":"authenticated"}', true);
insert into favorite_courts (name, city, state, latitude, longitude)
values ('Longe', 'São Paulo', 'SP', -23.6000, -46.7000);
insert into favorite_courts (name, city, state)
select 'Quadra ' || n, 'São Paulo', 'SP' from generate_series(1, 19) as n;
select throws_ok(
  $$ insert into favorite_courts (name, city, state) values ('A vigésima primeira', 'São Paulo', 'SP') $$,
  'P0001', 'favorites_limit', 'a player keeps at most 20 favorites');

-- ---------------------------------------------------------------------
-- Recommended level is writable by the organizer
-- ---------------------------------------------------------------------
select set_config('request.jwt.claims', '{"sub":"00000000-0000-4000-9000-000000000001","role":"authenticated"}', true);
select lives_ok(
  $$ insert into events (creator_id, title, city, state, location_name, address, latitude, longitude, starts_at, skill_level)
     values ('00000000-0000-4000-9000-000000000001', 'Racha da Roosevelt', 'São Paulo', 'SP', 'Quadra da Roosevelt',
             'Praça Roosevelt, Consolação', -23.5490, -46.6472, now() + interval '1 day', 'competitive') $$,
  'the organizer sets a recommended level');
select lives_ok(
  $$ update events set skill_level = null where title = 'Racha da Roosevelt' $$,
  'the organizer can open the racha to every level');

-- Same name as f3's favorite, no coordinates.
insert into events (creator_id, title, city, state, location_name, address, starts_at)
values ('00000000-0000-4000-9000-000000000001', 'Racha no parque', 'São Paulo', 'SP', 'quadra do ibirapuera ',
        'Av. Pedro Álvares Cabral', now() + interval '2 days');

-- ---------------------------------------------------------------------
-- Push routing
-- ---------------------------------------------------------------------
reset role;
select is((select count(*)::int from notification_outbox
            where user_id = '00000000-0000-4000-9000-000000000002'
              and payload->>'tag' = 'new-' || (select id from events where title = 'Racha da Roosevelt')),
          1, 'a favorite holder who also wants city alerts gets one push');
select is((select payload->>'title' from notification_outbox
            where user_id = '00000000-0000-4000-9000-000000000002'
              and payload->>'tag' = 'new-' || (select id from events where title = 'Racha da Roosevelt')),
          '⭐ Racha novo na sua quadra', 'that push is the favorite-court one (court within 150 m)');
select is((select count(*)::int from notification_outbox
            where user_id = '00000000-0000-4000-9000-000000000003'
              and payload->>'tag' = 'new-' || (select id from events where title = 'Racha no parque')),
          1, 'without coordinates the court matches by name');
select is((select count(*)::int from notification_outbox where user_id = '00000000-0000-4000-9000-000000000004'),
          0, 'a favorite far away gets no push');
select is((select count(*)::int from notification_outbox where user_id = '00000000-0000-4000-9000-000000000001'),
          0, 'the organizer is never notified about their own racha');

select * from finish();
rollback;
