-- Devices that turned on reminders, and the reminders they scheduled.
CREATE TABLE IF NOT EXISTS subs (
  id TEXT PRIMARY KEY,          -- random id made by the device
  keyhash TEXT NOT NULL,        -- SHA-256 of the device's secret; only that device can change its reminders
  sub TEXT NOT NULL,            -- the browser's push subscription (endpoint and keys)
  created INTEGER NOT NULL
);
CREATE TABLE IF NOT EXISTS items (
  sub_id TEXT NOT NULL,
  at INTEGER NOT NULL,          -- when to remind, in ms since 1970 (UTC)
  body TEXT NOT NULL,
  tag TEXT NOT NULL DEFAULT '',
  url TEXT NOT NULL DEFAULT './',
  sent INTEGER                  -- when the push went out; the device collects the text, then it's deleted
);
CREATE INDEX IF NOT EXISTS items_due ON items (sent, at);
CREATE INDEX IF NOT EXISTS items_sub ON items (sub_id);
-- AI requests per visitor per day (visitor = hash of the IP address), to cap spending.
CREATE TABLE IF NOT EXISTS usage (
  k TEXT PRIMARY KEY,           -- "YYYY-MM-DD:hash"
  n INTEGER NOT NULL
);
