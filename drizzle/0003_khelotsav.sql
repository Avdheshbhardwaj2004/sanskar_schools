CREATE TABLE IF NOT EXISTS khelotsav_registrations (
  id TEXT PRIMARY KEY NOT NULL,
  reference TEXT NOT NULL UNIQUE,
  category TEXT NOT NULL,
  visitor TEXT NOT NULL,
  phone TEXT NOT NULL,
  email TEXT NOT NULL DEFAULT '',
  school TEXT NOT NULL DEFAULT '',
  companion TEXT NOT NULL DEFAULT '',
  message TEXT NOT NULL DEFAULT '',
  attendees INTEGER NOT NULL DEFAULT 1,
  selfie_key TEXT NOT NULL,
  id_key TEXT NOT NULL DEFAULT '',
  payload_hash TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'new',
  consent_at INTEGER NOT NULL,
  created_at INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_khelotsav_created ON khelotsav_registrations(created_at);
