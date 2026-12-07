-- Trigger functions run as SECURITY DEFINER but are never meant to be called
-- through the API (/rest/v1/rpc/*). Postgres checks EXECUTE only when a trigger
-- is created, not when it fires, so revoking it keeps every trigger working.
-- claim_push_subscription stays callable by signed-in users on purpose.

revoke execute on function
  public.handle_new_user(),
  public.guard_event_hype(),
  public.guard_event_checkin(),
  public.sync_event_hype_count(),
  public.sync_event_checkin_count(),
  public.set_reminder_time(),
  public.reschedule_event_reminders(),
  public.set_event_ends_at(),
  public.touch_updated_at()
from public, anon, authenticated;
