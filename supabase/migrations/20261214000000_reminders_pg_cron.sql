-- =====================================================================
-- Reminders dispatcher scheduled by the database (free on every plan):
-- every 5 minutes pg_cron calls GET <app_url>/api/cron/reminders through
-- pg_net, authenticated with the same CRON_SECRET the app checks.
--
-- Both values live in Vault and are read when the job runs, never stored
-- in this file. Create them once per project (Dashboard > Vault):
--   app_url      e.g. https://bora-rachar-ten.vercel.app (no trailing slash)
--   cron_secret  same value as the app's CRON_SECRET env var
-- =====================================================================

create extension if not exists pg_cron;
create extension if not exists pg_net;

-- Idempotent: replace the job if it already exists.
select cron.unschedule(jobid) from cron.job where jobname = 'dispatch-reminders';

select cron.schedule(
  'dispatch-reminders',
  '*/5 * * * *',
  $job$
  select net.http_get(
    url := (select decrypted_secret from vault.decrypted_secrets where name = 'app_url') || '/api/cron/reminders',
    headers := jsonb_build_object(
      'Authorization',
      'Bearer ' || (select decrypted_secret from vault.decrypted_secrets where name = 'cron_secret')
    ),
    timeout_milliseconds := 30000
  );
  $job$
);
