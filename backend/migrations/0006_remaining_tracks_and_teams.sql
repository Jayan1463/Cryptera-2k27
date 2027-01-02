ALTER TABLE registrations ADD COLUMN extra_data_json TEXT NOT NULL DEFAULT '{}';

CREATE TABLE IF NOT EXISTS registration_members (
  registration_id INTEGER NOT NULL REFERENCES registrations(id) ON DELETE CASCADE,
  participant_id INTEGER NOT NULL REFERENCES participants(id) ON DELETE CASCADE,
  is_leader INTEGER NOT NULL DEFAULT 0,
  PRIMARY KEY (registration_id, participant_id)
);

CREATE INDEX IF NOT EXISTS idx_reg_members_part ON registration_members(participant_id);

INSERT OR IGNORE INTO registration_members (registration_id, participant_id, is_leader)
SELECT id, participant_id, 1 FROM registrations;

INSERT OR IGNORE INTO settings (key, value) VALUES
  ('price_workshop_1', '150'),
  ('price_workshop_2', '250'),
  ('price_workshop_3', '350'),
  ('price_workshop_4', '450'),
  ('price_online', '99');

-- Seed 10 Flagship events (fees/team sizes editable anytime in /admin)
INSERT OR IGNORE INTO events (category_id, title, slug, fee, fee_type, min_team_size, max_team_size, event_date, venue) VALUES
  ((SELECT id FROM categories WHERE slug = 'flagship'), 'Cryptera Coding Contest', 'cryptera-coding-contest', 150, 'per_team', 1, 2, 'Jan 29, 10:30 AM-12:30 PM', 'IT442, IT443, IT444'),
  ((SELECT id FROM categories WHERE slug = 'flagship'), 'Project Expo (Hackathon)', 'project-expo-hackathon', 299, 'per_team', 1, 4, 'TBA', 'TBA'),
  ((SELECT id FROM categories WHERE slug = 'flagship'), 'Paper Presentation', 'paper-presentation', 200, 'per_team', 1, 4, 'TBA', 'TBA'),
  ((SELECT id FROM categories WHERE slug = 'flagship'), 'PC Building', 'pc-building', 150, 'per_team', 1, 2, 'Jan 29, 9:15-10:15 AM', 'IT214'),
  ((SELECT id FROM categories WHERE slug = 'flagship'), 'IPL Auction', 'ipl-auction', 250, 'per_team', 1, 5, 'Jan 30, 2-3:30 PM', 'L102'),
  ((SELECT id FROM categories WHERE slug = 'flagship'), 'Escape Room', 'escape-room', 150, 'per_team', 1, 2, 'TBA', 'TBA'),
  ((SELECT id FROM categories WHERE slug = 'flagship'), 'Chess', 'chess', 100, 'per_person', 1, 1, 'Jan 29, 2-4 PM', 'L102'),
  ((SELECT id FROM categories WHERE slug = 'flagship'), 'Free Fire (Online)', 'free-fire-online', 200, 'per_team', 4, 4, 'TBA', 'Online'),
  ((SELECT id FROM categories WHERE slug = 'flagship'), 'BGMI (Online)', 'bgmi-online', 200, 'per_team', 4, 4, 'TBA', 'Online'),
  ((SELECT id FROM categories WHERE slug = 'flagship'), 'Carrom Clash', 'carrom-clash', 100, 'per_team', 1, 2, 'Jan 30, 9:15 AM-12:15 PM', 'L102');

-- Seed 5 Online events
INSERT OR IGNORE INTO events (category_id, title, slug, fee, fee_type, min_team_size, max_team_size, event_date, venue) VALUES
  ((SELECT id FROM categories WHERE slug = 'online'), 'Music Mania', 'music-mania', 0, 'per_person', 1, 1, 'TBA', 'Online'),
  ((SELECT id FROM categories WHERE slug = 'online'), 'Artistic Auras', 'artistic-auras', 0, 'per_person', 1, 1, 'TBA', 'Online'),
  ((SELECT id FROM categories WHERE slug = 'online'), 'Rhyme and Rhythm', 'rhyme-and-rhythm', 0, 'per_person', 1, 1, 'TBA', 'Online'),
  ((SELECT id FROM categories WHERE slug = 'online'), 'Cinematic Snippets', 'cinematic-snippets', 0, 'per_person', 1, 1, 'TBA', 'Online'),
  ((SELECT id FROM categories WHERE slug = 'online'), 'Shutterbug Showcase', 'shutterbug-showcase', 0, 'per_person', 1, 1, 'TBA', 'Online');

-- Seed 4 Placeholder Workshops (titles editable in /admin once confirmed)
INSERT OR IGNORE INTO events (category_id, title, slug, fee, fee_type, min_team_size, max_team_size, event_date, venue) VALUES
  ((SELECT id FROM categories WHERE slug = 'workshops'), 'Workshop 1 (TBA)', 'workshop-1', 150, 'per_person', 1, 1, 'TBA', 'TBA'),
  ((SELECT id FROM categories WHERE slug = 'workshops'), 'Workshop 2 (TBA)', 'workshop-2', 150, 'per_person', 1, 1, 'TBA', 'TBA'),
  ((SELECT id FROM categories WHERE slug = 'workshops'), 'Workshop 3 (TBA)', 'workshop-3', 150, 'per_person', 1, 1, 'TBA', 'TBA'),
  ((SELECT id FROM categories WHERE slug = 'workshops'), 'Workshop 4 (TBA)', 'workshop-4', 150, 'per_person', 1, 1, 'TBA', 'TBA');