-- Videos & phone clips stored in R2
CREATE TABLE IF NOT EXISTS videos (
  id TEXT PRIMARY KEY,
  title TEXT NOT NULL,
  caption TEXT NOT NULL DEFAULT '',
  recorded_at TEXT NOT NULL,
  location TEXT NOT NULL DEFAULT '',
  tags TEXT NOT NULL DEFAULT '[]',
  r2_key TEXT NOT NULL,
  thumb_key TEXT,
  mime_type TEXT NOT NULL,
  size_bytes INTEGER NOT NULL DEFAULT 0,
  duration_sec REAL NOT NULL DEFAULT 0,
  is_favorite INTEGER NOT NULL DEFAULT 0,
  uploaded_by TEXT NOT NULL,
  created_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_videos_recorded_at ON videos(recorded_at DESC);
CREATE INDEX IF NOT EXISTS idx_videos_favorite ON videos(is_favorite, recorded_at DESC);

-- Love notes & quick letters
CREATE TABLE IF NOT EXISTS notes (
  id TEXT PRIMARY KEY,
  title TEXT NOT NULL,
  body TEXT NOT NULL,
  author TEXT NOT NULL,
  is_pinned INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_notes_created_at ON notes(is_pinned DESC, created_at DESC);

-- Shared bucket list / date ideas
CREATE TABLE IF NOT EXISTS bucket_items (
  id TEXT PRIMARY KEY,
  text TEXT NOT NULL,
  category TEXT NOT NULL DEFAULT 'Date',
  completed INTEGER NOT NULL DEFAULT 0,
  added_by TEXT NOT NULL,
  created_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_bucket_created_at ON bucket_items(completed ASC, created_at DESC);

