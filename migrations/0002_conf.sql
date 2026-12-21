-- settings the server makes for itself, such as its reminder (VAPID) key pair
CREATE TABLE IF NOT EXISTS conf (k TEXT PRIMARY KEY, v TEXT NOT NULL);
