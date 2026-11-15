-- Initial schema for Full-Stack Astro + Cloudflare D1 Portfolio CMS

CREATE TABLE IF NOT EXISTS site_profile (
  id INTEGER PRIMARY KEY CHECK (id = 1),
  wordmark TEXT NOT NULL,
  description TEXT NOT NULL,
  footer_domain TEXT NOT NULL,
  avatar TEXT NOT NULL DEFAULT '',
  initials TEXT NOT NULL DEFAULT 'YN',
  greeting TEXT NOT NULL,
  bio TEXT NOT NULL,
  github_username TEXT NOT NULL DEFAULT '',
  home_music_count INTEGER NOT NULL DEFAULT 1,
  home_posts_count INTEGER NOT NULL DEFAULT 2,
  home_projects_count INTEGER NOT NULL DEFAULT 3,
  chips_json TEXT NOT NULL DEFAULT '[]',
  socials_json TEXT NOT NULL DEFAULT '[]',
  footer_links_json TEXT NOT NULL DEFAULT '[]',
  updated_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS posts (
  id TEXT PRIMARY KEY,
  slug TEXT NOT NULL UNIQUE,
  title TEXT NOT NULL,
  description TEXT NOT NULL,
  body TEXT NOT NULL,
  pub_date TEXT NOT NULL,
  draft INTEGER NOT NULL DEFAULT 0,
  reading_time INTEGER,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_posts_pub_date ON posts (draft, pub_date DESC);

CREATE TABLE IF NOT EXISTS songs (
  id TEXT PRIMARY KEY,
  title TEXT NOT NULL,
  artist TEXT NOT NULL,
  duration_seconds INTEGER NOT NULL,
  url TEXT NOT NULL,
  cover TEXT NOT NULL DEFAULT '',
  position INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_songs_position ON songs (position ASC, created_at ASC);

CREATE TABLE IF NOT EXISTS devices (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  software TEXT NOT NULL,
  kind TEXT NOT NULL CHECK (kind IN ('phone', 'tablet', 'computer')),
  image TEXT NOT NULL DEFAULT '',
  position INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_devices_position ON devices (position ASC, created_at ASC);

CREATE TABLE IF NOT EXISTS projects (
  id TEXT PRIMARY KEY,
  title TEXT NOT NULL,
  summary TEXT NOT NULL,
  tags_json TEXT NOT NULL DEFAULT '[]',
  status TEXT NOT NULL DEFAULT 'Active',
  repo_url TEXT NOT NULL DEFAULT '',
  live_url TEXT NOT NULL DEFAULT '',
  featured INTEGER NOT NULL DEFAULT 1,
  position INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_projects_position ON projects (position ASC, created_at ASC);
