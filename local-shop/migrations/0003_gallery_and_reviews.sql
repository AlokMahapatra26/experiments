-- Multi-image gallery and customer reviews

CREATE TABLE IF NOT EXISTS product_images (
  id TEXT PRIMARY KEY,
  product_id TEXT NOT NULL,
  image_key TEXT NOT NULL,
  sort_order INTEGER NOT NULL DEFAULT 0,
  FOREIGN KEY (product_id) REFERENCES products(id) ON DELETE CASCADE
);

CREATE INDEX IF NOT EXISTS idx_product_images_prod ON product_images(product_id, sort_order ASC);

-- Backfill existing single image_key into product_images
INSERT OR IGNORE INTO product_images (id, product_id, image_key, sort_order)
SELECT 'img-' || id, id, image_key, 0
FROM products
WHERE image_key IS NOT NULL AND image_key != '';

CREATE TABLE IF NOT EXISTS product_reviews (
  id TEXT PRIMARY KEY,
  product_id TEXT NOT NULL,
  reviewer_name TEXT NOT NULL,
  rating INTEGER NOT NULL CHECK (rating >= 1 AND rating <= 5),
  comment TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  FOREIGN KEY (product_id) REFERENCES products(id) ON DELETE CASCADE
);

CREATE INDEX IF NOT EXISTS idx_product_reviews_prod ON product_reviews(product_id, created_at DESC);

-- Starter reviews for sample products
INSERT OR IGNORE INTO product_reviews (id, product_id, reviewer_name, rating, comment) VALUES
  ('rev-1', 'prod-1', 'Ananya Verma', 5, 'Fabric is very soft and the zari border looks rich in person. Fast delivery!'),
  ('rev-2', 'prod-2', 'Sneha Patel', 5, 'Very lightweight jhumkas, wore them for a full wedding function without any ear pain.');

