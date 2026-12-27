-- Migration 001 gave all existing tenants the same created_at.
-- This sets it to the time of the first event, for tenants that have an older event.
-- Run it one time in the Supabase SQL editor. It is safe to run it again.

UPDATE tenants
SET created_at = first_event.time
FROM (
  SELECT client_id, to_timestamp(min(time) / 1000.0) AS time
  FROM events
  GROUP BY client_id
) AS first_event
WHERE first_event.client_id = tenants.id AND first_event.time < tenants.created_at;

-- Check the result:
SELECT id, name, created_at FROM tenants ORDER BY created_at;
