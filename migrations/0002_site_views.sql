-- Persistent cumulative website view metrics (increment-only; never reset)

CREATE TABLE IF NOT EXISTS site_metrics (
  key TEXT PRIMARY KEY,
  value INTEGER NOT NULL DEFAULT 0 CHECK (value >= 0),
  updated_at TEXT NOT NULL
);

INSERT OR IGNORE INTO site_metrics (key, value, updated_at)
VALUES ('total_views', 0, '1970-01-01T00:00:00.000Z');
