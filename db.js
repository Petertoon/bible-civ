// db.js - database connection and table setup for Biblical Civilization
// Tables are created automatically the first time the server starts.

const { Pool } = require('pg');

const url = process.env.DATABASE_URL;
if (!url) {
  console.error('DATABASE_URL is not set. Add it in Render > Environment.');
  process.exit(1);
}

// Render's Internal Database URL needs no SSL; the External one (ends in render.com) does.
const pool = new Pool({
  connectionString: url,
  ssl: /\.render\.com/.test(url) ? { rejectUnauthorized: false } : false,
});

const SCHEMA = `
CREATE TABLE IF NOT EXISTS users (
  id            SERIAL PRIMARY KEY,
  username      TEXT UNIQUE NOT NULL,          -- always stored lowercase
  display_name  TEXT NOT NULL,
  email         TEXT UNIQUE,                   -- adults only; children have none
  backup_email  TEXT,
  password_hash TEXT NOT NULL,
  account_type  TEXT NOT NULL DEFAULT 'adult', -- 'adult' or 'child'
  parent_id     INTEGER REFERENCES users(id) ON DELETE CASCADE,
  friend_code   TEXT UNIQUE NOT NULL,
  theme         TEXT NOT NULL DEFAULT 'ranch', -- 'ranch' or 'dark'
  bible_version TEXT NOT NULL DEFAULT 'KJV',   -- 'KJV' or 'WEB'
  is_admin      BOOLEAN NOT NULL DEFAULT false,
  created_at    TIMESTAMPTZ NOT NULL DEFAULT now(),
  last_login    TIMESTAMPTZ
);

CREATE TABLE IF NOT EXISTS password_resets (
  token_hash  TEXT PRIMARY KEY,
  user_id     INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  expires_at  TIMESTAMPTZ NOT NULL,
  used        BOOLEAN NOT NULL DEFAULT false
);

-- One-time support access codes: the account owner (or a child's parent)
-- makes a code and reads it to the admin, who needs it to open the account.
CREATE TABLE IF NOT EXISTS support_codes (
  id          SERIAL PRIMARY KEY,
  user_id     INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  code_hash   TEXT NOT NULL,
  expires_at  TIMESTAMPTZ NOT NULL,
  used        BOOLEAN NOT NULL DEFAULT false,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Each player's settlement. Filled in by later steps (map, buildings, crops).
CREATE TABLE IF NOT EXISTS settlements (
  id            SERIAL PRIMARY KEY,
  user_id       INTEGER UNIQUE NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  name          TEXT NOT NULL,
  era           TEXT NOT NULL DEFAULT 'genesis',
  save_version  INTEGER NOT NULL DEFAULT 1,
  data          JSONB NOT NULL DEFAULT '{}'::jsonb,
  updated_at    TIMESTAMPTZ NOT NULL DEFAULT now()
);
`;

async function init() {
  await pool.query(SCHEMA);
  // Whoever signs up with ADMIN_EMAIL is the admin.
  if (process.env.ADMIN_EMAIL) {
    await pool.query(
      // COALESCE: child accounts have no email, so the match would be empty (null).
      'UPDATE users SET is_admin = COALESCE(lower(email) = lower($1), false)',
      [process.env.ADMIN_EMAIL]
    );
  }
  console.log('Database ready');
}

module.exports = { pool, init };
