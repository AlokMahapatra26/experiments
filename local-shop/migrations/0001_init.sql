-- Initial schema for local-shop (D1 / SQLite)

CREATE TABLE IF NOT EXISTS categories (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  slug TEXT NOT NULL UNIQUE,
  sort_order INTEGER NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS products (
  id TEXT PRIMARY KEY,
  category_id TEXT NOT NULL,
  title TEXT NOT NULL,
  slug TEXT NOT NULL UNIQUE,
  description TEXT NOT NULL DEFAULT '',
  price_paise INTEGER NOT NULL,
  compare_at_paise INTEGER,
  image_key TEXT,
  in_stock INTEGER NOT NULL DEFAULT 1,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  FOREIGN KEY (category_id) REFERENCES categories(id) ON DELETE RESTRICT
);

CREATE INDEX IF NOT EXISTS idx_products_category ON products(category_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_products_stock ON products(in_stock, created_at DESC);

CREATE TABLE IF NOT EXISTS orders (
  id TEXT PRIMARY KEY,
  order_code TEXT NOT NULL UNIQUE,
  customer_name TEXT NOT NULL,
  customer_phone TEXT NOT NULL,
  customer_address TEXT NOT NULL,
  items_json TEXT NOT NULL,
  total_paise INTEGER NOT NULL,
  status TEXT NOT NULL DEFAULT 'new',
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE INDEX IF NOT EXISTS idx_orders_created ON orders(created_at DESC);

-- Seed starter categories
INSERT OR IGNORE INTO categories (id, name, slug, sort_order) VALUES
  ('cat-sarees', 'Sarees', 'sarees', 1),
  ('cat-earrings', 'Earrings', 'earrings', 2),
  ('cat-headbands', 'Headbands', 'headbands', 3),
  ('cat-bangles', 'Bangles & Sets', 'bangles', 4);

-- Seed sample products (edit or delete anytime in /admin)
INSERT OR IGNORE INTO products (id, category_id, title, slug, description, price_paise, compare_at_paise, image_key, in_stock) VALUES
  ('prod-1', 'cat-sarees', 'Banarasi Silk Zari Saree - Crimson', 'banarasi-silk-zari-saree-crimson', 'Soft festive Banarasi silk saree with woven gold zari border and unstitched blouse piece.', 189900, 249900, NULL, 1),
  ('prod-2', 'cat-earrings', 'Kundan Pearl Jhumka Earrings', 'kundan-pearl-jhumka-earrings', 'Lightweight gold-toned kundan jhumkas with pearl drops, comfortable for all-day wear.', 34900, 49900, NULL, 1),
  ('prod-3', 'cat-headbands', 'Velvet Pearl Padded Headband', 'velvet-pearl-padded-headband', 'Soft maroon velvet headband hand-embellished with faux pearls.', 19900, 29900, NULL, 1),
  ('prod-4', 'cat-bangles', 'Antique Gold Temple Bangle Set (4 pcs)', 'antique-gold-temple-bangle-set', 'Classic matte gold finish bangles suitable for festive and daily ethnic wear.', 44900, 59900, NULL, 1);

