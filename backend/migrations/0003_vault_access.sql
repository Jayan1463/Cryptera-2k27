ALTER TABLE users ADD COLUMN can_access_vault INTEGER NOT NULL DEFAULT 0;
ALTER TABLE sessions ADD COLUMN vault_verified_until TEXT;

UPDATE users SET can_access_vault = 1
WHERE email IN ('su@cryptera.in', 'vp@cryptera.in', 'pres@cryptera.in', 'sec@cryptera.in', 'jsec@cryptera.in');