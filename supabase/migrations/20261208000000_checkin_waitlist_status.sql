-- Run on its own: a new enum value cannot be used in the same transaction
-- that adds it, and the next migration relies on 'waitlisted'.
alter type public.checkin_status add value if not exists 'waitlisted';
