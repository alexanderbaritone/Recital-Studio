-- One-time codes that carry a Google sign-in from the phone's browser back into the Recital Studio app.
-- Only a hash of each code is kept; a code works once, within three minutes, and only together with the
-- secret the app made when it started the sign-in (challenge is that secret's hash).
CREATE TABLE IF NOT EXISTS handoff (
  h TEXT PRIMARY KEY,
  user_id TEXT NOT NULL,
  challenge TEXT NOT NULL,
  expires INTEGER NOT NULL
);
