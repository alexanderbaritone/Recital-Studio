-- accounts: email + username + password, and/or Google; two-step verification (TOTP) is required for every account
CREATE TABLE IF NOT EXISTS users (
  id TEXT PRIMARY KEY,
  email TEXT NOT NULL UNIQUE,          -- lower case
  username TEXT UNIQUE,                -- as typed; NULL until a Google user picks one
  username_lc TEXT UNIQUE,             -- lower case, for sign-in and uniqueness
  pw TEXT,                             -- pbkdf2-sha256$iterations$salt$hash, NULL for Google-only accounts
  google_sub TEXT UNIQUE,              -- Google account id
  totp TEXT,                           -- base32 secret once two-step verification is on
  totp_pending TEXT,                   -- secret being set up
  totp_last INTEGER NOT NULL DEFAULT 0,-- last time step used, so a code works only once
  created INTEGER NOT NULL
);
-- sign-in sessions; only a hash of the cookie's token is kept
CREATE TABLE IF NOT EXISTS sessions (
  h TEXT PRIMARY KEY,
  user_id TEXT NOT NULL,
  created INTEGER NOT NULL,
  expires INTEGER NOT NULL,
  mfa INTEGER NOT NULL DEFAULT 0,      -- 1 once the second step is done
  tries INTEGER NOT NULL DEFAULT 0     -- wrong codes in this session
);
CREATE INDEX IF NOT EXISTS sessions_user ON sessions (user_id);
CREATE INDEX IF NOT EXISTS sessions_exp ON sessions (expires);
-- one-time recovery codes (hashed)
CREATE TABLE IF NOT EXISTS recovery (user_id TEXT NOT NULL, h TEXT NOT NULL, PRIMARY KEY (user_id, h));
-- failed attempts, for slowing down password and code guessing
CREATE TABLE IF NOT EXISTS attempts (k TEXT PRIMARY KEY, n INTEGER NOT NULL, until INTEGER NOT NULL);
