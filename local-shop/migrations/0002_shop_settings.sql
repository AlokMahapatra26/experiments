CREATE TABLE IF NOT EXISTS shop_settings (
  id INTEGER PRIMARY KEY CHECK (id = 1),
  shop_name TEXT NOT NULL,
  shop_tagline TEXT NOT NULL,
  whatsapp_number TEXT NOT NULL,
  upi_id TEXT NOT NULL DEFAULT ''
);

INSERT OR IGNORE INTO shop_settings (id, shop_name, shop_tagline, whatsapp_number, upi_id)
VALUES (1, 'Nari Boutique', 'Handpicked Sarees, Earrings & Hair Accessories', '919999999999', 'shop@upi');

