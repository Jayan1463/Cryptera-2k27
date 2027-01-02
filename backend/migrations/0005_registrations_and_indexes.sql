-- 1. Add missing Online category + per-form status & pass price settings
INSERT OR IGNORE INTO categories (name, slug, sort_order) VALUES ('Online', 'online', 6);

INSERT OR IGNORE INTO settings (key, value) VALUES
  ('form_status_tech', 'soon'),
  ('form_status_nontech', 'soon'),
  ('form_status_general', 'soon'),
  ('form_status_workshop', 'soon'),
  ('form_status_online', 'soon'),
  ('form_status_flagship', 'soon'),
  ('price_tech', '249'),
  ('price_nontech', '149'),
  ('price_general', '279');

-- 2. Participants table (1 unique row & Cryptera ID per student)
CREATE TABLE IF NOT EXISTS participants (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  cryptera_id TEXT UNIQUE,
  name TEXT NOT NULL,
  email TEXT NOT NULL UNIQUE,
  phone TEXT NOT NULL,
  college TEXT NOT NULL DEFAULT '',
  department TEXT NOT NULL DEFAULT '',
  year_of_study TEXT NOT NULL DEFAULT '',
  heard_from TEXT NOT NULL DEFAULT '[]',
  referral_code TEXT NOT NULL DEFAULT '',
  checked_in INTEGER NOT NULL DEFAULT 0,
  checked_in_by INTEGER REFERENCES users(id),
  checked_in_at TEXT,
  checkin_note TEXT NOT NULL DEFAULT '',
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);

-- 3. Registrations table (1 row per pass / workshop / flagship order)
CREATE TABLE IF NOT EXISTS registrations (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  order_code TEXT UNIQUE,
  participant_id INTEGER NOT NULL REFERENCES participants(id),
  track TEXT NOT NULL CHECK (track IN ('tech', 'nontech', 'general', 'workshop', 'online', 'flagship')),
  pass_name TEXT NOT NULL DEFAULT '',
  selected_events_json TEXT NOT NULL DEFAULT '[]',
  team_name TEXT NOT NULL DEFAULT '',
  team_members_json TEXT NOT NULL DEFAULT '[]',
  expected_amount INTEGER NOT NULL DEFAULT 0,
  txn_id_raw TEXT NOT NULL DEFAULT '',
  txn_id_norm TEXT NOT NULL DEFAULT '',
  is_duplicate_txn INTEGER NOT NULL DEFAULT 0,
  qr_account_id INTEGER REFERENCES qr_accounts(id),
  receipt_url TEXT NOT NULL DEFAULT '',
  receipt_key TEXT NOT NULL DEFAULT '',
  payment_status TEXT NOT NULL DEFAULT 'pending' CHECK (payment_status IN ('pending', 'verified', 'rejected')),
  payment_verified_by INTEGER REFERENCES users(id),
  payment_verified_at TEXT,
  payment_review_note TEXT NOT NULL DEFAULT '',
  email_status TEXT NOT NULL DEFAULT 'not_responded' CHECK (email_status IN ('not_responded', 'exported', 'sent', 'failed')),
  email_marked_by INTEGER REFERENCES users(id),
  email_marked_at TEXT,
  version INTEGER NOT NULL DEFAULT 1,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);

-- 4. Seed the 10 Technical + 10 Non-Technical Cryptera 2K27 events
INSERT OR IGNORE INTO events (category_id, title, slug, event_date, venue) VALUES
  ((SELECT id FROM categories WHERE slug = 'technical'), 'Prompt Engineering', 'prompt-engineering', 'Jan 30, 9-10 AM', 'L103, L308, L303, L210'),
  ((SELECT id FROM categories WHERE slug = 'technical'), 'Reverse Coding', 'reverse-coding', 'Jan 29, 10-11 AM', 'L210, L308, L303'),
  ((SELECT id FROM categories WHERE slug = 'technical'), 'Vibe Coding Contest', 'vibe-coding-contest', 'Jan 29, 9-10 AM', 'L103, L303, L308'),
  ((SELECT id FROM categories WHERE slug = 'technical'), 'Code in Chaos', 'code-in-chaos', 'Jan 30, 10 AM-12 PM', 'L103, L210'),
  ((SELECT id FROM categories WHERE slug = 'technical'), '0xDebug', '0xdebug', 'Jan 30, 3-5 PM', 'IT442, IT443'),
  ((SELECT id FROM categories WHERE slug = 'technical'), 'CP Royale', 'cp-royale', 'Jan 29, 11 AM-1 PM', 'IT442, IT443'),
  ((SELECT id FROM categories WHERE slug = 'technical'), 'Tech Bid', 'tech-bid', 'Jan 29, 3-5 PM', 'IT442, IT443'),
  ((SELECT id FROM categories WHERE slug = 'technical'), 'WordSprint', 'wordsprint', 'Jan 29, 2-3 PM', 'L303, L210'),
  ((SELECT id FROM categories WHERE slug = 'technical'), 'CyberQuest CTF', 'cyberquest-ctf', 'Jan 30, 2-3 PM', 'L103, L210'),
  ((SELECT id FROM categories WHERE slug = 'technical'), 'AI Imposter', 'ai-imposter', 'Jan 30, 12-1 PM', 'L303, L308'),
  ((SELECT id FROM categories WHERE slug = 'non-technical'), 'Marvel/DC Quiz', 'marvel-dc-quiz', 'Jan 30, 12:15-1 PM', 'LBCH'),
  ((SELECT id FROM categories WHERE slug = 'non-technical'), 'Treasure Hunt', 'treasure-hunt', 'Jan 29, 9 AM-3 PM', 'Main Block / L102'),
  ((SELECT id FROM categories WHERE slug = 'non-technical'), 'Movie Mania', 'movie-mania', 'Jan 30, 4-5 PM', 'LBCH'),
  ((SELECT id FROM categories WHERE slug = 'non-technical'), 'Sherlock Holmes', 'sherlock-holmes', 'Jan 30, 2-3 PM', 'L109, L110'),
  ((SELECT id FROM categories WHERE slug = 'non-technical'), 'Type Sprint', 'type-sprint', 'Jan 30, 3-3:45 PM', 'L303, L308, L210'),
  ((SELECT id FROM categories WHERE slug = 'non-technical'), 'Blink & Think', 'blink-and-think', 'Jan 30, 9-10:30 AM', 'L109, L110'),
  ((SELECT id FROM categories WHERE slug = 'non-technical'), 'Audio Arena', 'audio-arena', 'Jan 30, 10:30 AM-12:15 PM', 'LBCH'),
  ((SELECT id FROM categories WHERE slug = 'non-technical'), 'Poster Design', 'poster-design', 'Jan 29, 11:30 AM-12:30 PM', 'L103, IT310, L210'),
  ((SELECT id FROM categories WHERE slug = 'non-technical'), 'Selling Showdown', 'selling-showdown', 'Jan 29, 10:15-11:15 AM', 'L110'),
  ((SELECT id FROM categories WHERE slug = 'non-technical'), 'Attack on Anime', 'attack-on-anime', 'Jan 29, 3-4:30 PM', 'IT306, IT307');

-- 5. Indexes (fixes all 4 audit-flagged scans + speeds up search, check-in, and duplicate UTR checks)
CREATE INDEX IF NOT EXISTS idx_events_archived ON events(is_archived);
CREATE INDEX IF NOT EXISTS idx_tickets_created ON support_tickets(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_audit_actor ON audit_logs(actor_id);
CREATE INDEX IF NOT EXISTS idx_users_role ON users(role);
CREATE INDEX IF NOT EXISTS idx_part_email_phone ON participants(email, phone);
CREATE INDEX IF NOT EXISTS idx_part_checked_in ON participants(checked_in);
CREATE INDEX IF NOT EXISTS idx_reg_participant ON registrations(participant_id);
CREATE INDEX IF NOT EXISTS idx_reg_track_status ON registrations(track, payment_status);
CREATE INDEX IF NOT EXISTS idx_reg_txn_norm ON registrations(txn_id_norm);
CREATE UNIQUE INDEX IF NOT EXISTS uq_reg_verified_txn ON registrations(txn_id_norm)
  WHERE payment_status = 'verified' AND txn_id_norm != '';