ALTER TABLE users ADD COLUMN can_verify_payment INTEGER NOT NULL DEFAULT 0;
ALTER TABLE users ADD COLUMN can_checkin INTEGER NOT NULL DEFAULT 0;
ALTER TABLE users ADD COLUMN vault_password_hash TEXT;

UPDATE users SET can_verify_payment = 1, can_checkin = 1
WHERE email IN ('su@cryptera.in', 'vp@cryptera.in', 'pres@cryptera.in', 'sec@cryptera.in', 'jsec@cryptera.in');

UPDATE users SET can_checkin = 1
WHERE email IN ('tech@cryptera.in', 'jtech@cryptera.in', 'nontech@cryptera.in', 'coord@cryptera.in');

UPDATE users
SET vault_password_hash = (SELECT value FROM settings WHERE key = 'payment_verify_pw')
WHERE vault_password_hash IS NULL;

INSERT OR IGNORE INTO settings (key, value) VALUES
  ('registrations_open', '0'),
  ('maintenance_mode', '0'),
  ('spot_booking_only', '0'),
  ('global_payment_verify_locked', '0'),
  ('global_checkin_locked', '0');

CREATE TABLE IF NOT EXISTS support_tickets (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  ticket_code TEXT NOT NULL UNIQUE,
  raised_by_type TEXT NOT NULL CHECK (raised_by_type IN ('admin', 'participant')),
  raised_by_user_id INTEGER REFERENCES users(id),
  cryptera_id TEXT DEFAULT '',
  category TEXT NOT NULL CHECK (category IN ('duplicate_txn', 'uncheck_payment', 'uncheck_checkin', 'edit_txn', 'general')),
  subject TEXT NOT NULL,
  description TEXT NOT NULL,
  related_ref TEXT NOT NULL DEFAULT '',
  status TEXT NOT NULL DEFAULT 'open' CHECK (status IN ('open', 'in_progress', 'resolved', 'rejected')),
  resolution_note TEXT NOT NULL DEFAULT '',
  resolved_by INTEGER REFERENCES users(id),
  resolved_at TEXT,
  is_seen_by_su INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS categories (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT NOT NULL UNIQUE,
  slug TEXT NOT NULL UNIQUE,
  sort_order INTEGER NOT NULL DEFAULT 0,
  is_active INTEGER NOT NULL DEFAULT 1,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS events (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  category_id INTEGER NOT NULL REFERENCES categories(id),
  title TEXT NOT NULL,
  slug TEXT NOT NULL UNIQUE,
  description TEXT NOT NULL DEFAULT '',
  rules TEXT NOT NULL DEFAULT '',
  fee INTEGER NOT NULL DEFAULT 0,
  fee_type TEXT NOT NULL DEFAULT 'per_person' CHECK (fee_type IN ('per_person', 'per_team')),
  min_team_size INTEGER NOT NULL DEFAULT 1,
  max_team_size INTEGER NOT NULL DEFAULT 1,
  capacity INTEGER,
  waitlist_enabled INTEGER NOT NULL DEFAULT 0,
  is_open INTEGER NOT NULL DEFAULT 1,
  is_archived INTEGER NOT NULL DEFAULT 0,
  event_date TEXT NOT NULL DEFAULT '',
  venue TEXT NOT NULL DEFAULT '',
  metadata_json TEXT NOT NULL DEFAULT '{}',
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS packages (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT NOT NULL,
  slug TEXT NOT NULL UNIQUE,
  description TEXT NOT NULL DEFAULT '',
  price INTEGER NOT NULL DEFAULT 0,
  original_price INTEGER NOT NULL DEFAULT 0,
  is_open INTEGER NOT NULL DEFAULT 1,
  is_archived INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS package_events (
  package_id INTEGER NOT NULL REFERENCES packages(id) ON DELETE CASCADE,
  event_id INTEGER NOT NULL REFERENCES events(id) ON DELETE CASCADE,
  PRIMARY KEY (package_id, event_id)
);

INSERT OR IGNORE INTO categories (name, slug, sort_order) VALUES
  ('Technical', 'technical', 1),
  ('Non-Technical', 'non-technical', 2),
  ('Workshops', 'workshops', 3),
  ('Sports', 'sports', 4),
  ('Flagship', 'flagship', 5);

CREATE INDEX IF NOT EXISTS idx_tickets_status_seen ON support_tickets(status, is_seen_by_su);
CREATE INDEX IF NOT EXISTS idx_tickets_user ON support_tickets(raised_by_user_id);
CREATE INDEX IF NOT EXISTS idx_events_cat_arch ON events(category_id, is_archived);
CREATE INDEX IF NOT EXISTS idx_packages_arch ON packages(is_archived);