import { Hono } from 'hono';
import {
  clearAdminSession,
  createAdminSession,
  isAdminAuthenticated,
  timingSafeMatch,
} from './lib/auth';
import { buildWhatsAppUrl, generateOrderCode, slugify } from './lib/format';
import type {
  CategoryRow,
  OrderItem,
  OrderRow,
  ProductImageRow,
  ProductReviewRow,
  ProductRow,
  ShopSettingsRow,
} from './types';
import {
  type AdminTab,
  renderAdminDashboard,
  renderAdminEditProduct,
  renderAdminLogin,
  renderAdminProductRow,
} from './views/admin';
import { renderLayout } from './views/layout';
import { renderProductDetail, renderProductGrid, renderStorefront } from './views/storefront';

const app = new Hono<{ Bindings: Env }>();

function logEvent(event: string, meta: Record<string, unknown> = {}): void {
  console.log(JSON.stringify({ event, ...meta, ts: new Date().toISOString() }));
}

async function queryProducts(
  db: D1Database,
  opts: { category?: string; query?: string } = {}
): Promise<ProductRow[]> {
  const conditions: string[] = [];
  const params: unknown[] = [];

  if (opts.category && opts.category !== 'all') {
    conditions.push('c.slug = ?');
    params.push(opts.category);
  }
  if (opts.query && opts.query.trim()) {
    conditions.push('(p.title LIKE ? OR p.description LIKE ?)');
    const like = `%${opts.query.trim()}%`;
    params.push(like, like);
  }

  const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';
  const sql = `
    SELECT p.*, c.name AS category_name, c.slug AS category_slug
    FROM products p
    JOIN categories c ON c.id = p.category_id
    ${whereClause}
    ORDER BY p.in_stock DESC, p.created_at DESC
  `;

  const res = await db.prepare(sql).bind(...params).all<ProductRow>();
  return res.results;
}

async function getShopSettings(db: D1Database, env: Env): Promise<ShopSettingsRow> {
  const row = await db.prepare('SELECT * FROM shop_settings WHERE id = 1').first<ShopSettingsRow>();
  if (row) return row;
  return {
    id: 1,
    shop_name: env.SHOP_NAME,
    shop_tagline: env.SHOP_TAGLINE,
    whatsapp_number: env.WHATSAPP_NUMBER,
    upi_id: env.UPI_ID,
  };
}

async function queryCategories(db: D1Database): Promise<CategoryRow[]> {
  const res = await db
    .prepare('SELECT id, name, slug, sort_order FROM categories ORDER BY sort_order ASC')
    .all<CategoryRow>();
  return res.results;
}

// Storefront home
app.get('/', async (c) => {
  const category = c.req.query('category') || 'all';
  const q = c.req.query('q') || '';
  const [settings, categories, products] = await Promise.all([
    getShopSettings(c.env.DB, c.env),
    queryCategories(c.env.DB),
    queryProducts(c.env.DB, { category, query: q }),
  ]);

  return c.html(
    renderLayout({
      title: `${settings.shop_name} — ${settings.shop_tagline}`,
      shopName: settings.shop_name,
      shopTagline: settings.shop_tagline,
      description: settings.shop_tagline,
      body: renderStorefront({ categories, products, activeCategory: category, query: q }),
    })
  );
});

// HTMX partial for instant category & search filtering
app.get('/products/partial', async (c) => {
  const category = c.req.query('category') || 'all';
  const q = c.req.query('q') || '';
  const products = await queryProducts(c.env.DB, { category, query: q });
  return c.html(renderProductGrid(products));
});

// Product detail page (with OpenGraph tags for WhatsApp sharing)
app.get('/p/:slug', async (c) => {
  const slug = c.req.param('slug');
  const [settings, product] = await Promise.all([
    getShopSettings(c.env.DB, c.env),
    c.env.DB.prepare(
      `SELECT p.*, c.name AS category_name, c.slug AS category_slug
       FROM products p
       JOIN categories c ON c.id = p.category_id
       WHERE p.slug = ?
       LIMIT 1`
    )
      .bind(slug)
      .first<ProductRow>(),
  ]);

  if (!product) {
    return c.text('Product not found', 404);
  }

  const [imagesRes, reviewsRes, relatedRes] = await Promise.all([
    c.env.DB.prepare('SELECT * FROM product_images WHERE product_id = ? ORDER BY sort_order ASC')
      .bind(product.id)
      .all<ProductImageRow>(),
    c.env.DB.prepare('SELECT * FROM product_reviews WHERE product_id = ? ORDER BY created_at DESC LIMIT 30')
      .bind(product.id)
      .all<ProductReviewRow>(),
    c.env.DB.prepare(
      `SELECT p.*, c.name AS category_name, c.slug AS category_slug
       FROM products p
       JOIN categories c ON c.id = p.category_id
       WHERE p.category_id = ? AND p.id != ? AND p.in_stock = 1
       ORDER BY p.created_at DESC
       LIMIT 4`
    )
      .bind(product.category_id, product.id)
      .all<ProductRow>(),
  ]);

  const origin = new URL(c.req.url).origin;
  const firstKey = imagesRes.results[0]?.image_key || product.image_key;
  const ogImageUrl = firstKey ? `${origin}/images/${encodeURIComponent(firstKey)}` : undefined;

  return c.html(
    renderLayout({
      title: `${product.title} — ${settings.shop_name}`,
      shopName: settings.shop_name,
      description: product.description || settings.shop_tagline,
      ogImageUrl,
      body: renderProductDetail({
        product,
        images: imagesRes.results,
        reviews: reviewsRes.results,
        related: relatedRes.results,
        whatsappNumber: settings.whatsapp_number,
        shopName: settings.shop_name,
        reviewNotice: c.req.query('reviewed') ? 'Thank you for your review!' : undefined,
      }),
    })
  );
});

app.post('/p/:slug/reviews', async (c) => {
  const slug = c.req.param('slug');
  const product = await c.env.DB.prepare('SELECT id FROM products WHERE slug = ? LIMIT 1')
    .bind(slug)
    .first<{ id: string }>();

  if (!product) {
    return c.text('Product not found', 404);
  }

  const form = await c.req.parseBody();
  const reviewerName = String(form.reviewerName || '').trim().slice(0, 60);
  const comment = String(form.comment || '').trim().slice(0, 500);
  const rating = Math.max(1, Math.min(5, Math.floor(Number(form.rating) || 5)));

  if (!reviewerName || !comment) {
    return c.redirect(`/p/${slug}#reviews`);
  }

  const id = `rev-${crypto.randomUUID().slice(0, 8)}`;
  await c.env.DB.prepare(
    `INSERT INTO product_reviews (id, product_id, reviewer_name, rating, comment) VALUES (?, ?, ?, ?, ?)`
  )
    .bind(id, product.id, reviewerName, rating, comment)
    .run();

  logEvent('review_created', { productId: product.id, rating });
  return c.redirect(`/p/${slug}?reviewed=1#reviews`);
});

// Stream product images from R2 with Cloudflare Edge Cache API
app.get('/images/:key', async (c) => {
  const key = c.req.param('key');
  const cache = caches.default;
  const cached = await cache.match(c.req.raw);
  if (cached) {
    return cached;
  }

  const object = await c.env.IMAGES.get(key);
  if (!object || !object.body) {
    return c.text('Image not found', 404);
  }

  const headers = new Headers();
  object.writeHttpMetadata(headers);
  headers.set('etag', object.httpEtag);
  headers.set('cache-control', 'public, max-age=31536000, immutable');

  const response = new Response(object.body, { headers });
  c.executionCtx.waitUntil(cache.put(c.req.raw, response.clone()));
  return response;
});

// Create order + return WhatsApp URL
app.post('/api/orders', async (c) => {
  const body = await c.req.json<{
    customerName?: string;
    customerPhone?: string;
    customerAddress?: string;
    items?: Array<{ id: string; qty: number }>;
  }>();

  const customerName = (body.customerName || '').trim();
  const customerPhone = (body.customerPhone || '').trim();
  const customerAddress = (body.customerAddress || '').trim();
  const reqItems = Array.isArray(body.items) ? body.items : [];

  if (!customerName || !customerPhone || !customerAddress || reqItems.length === 0) {
    return c.json({ error: 'Please fill name, phone, address, and at least one item.' }, 400);
  }

  const ids = reqItems.map((i) => i.id).filter(Boolean);
  if (ids.length === 0) {
    return c.json({ error: 'No valid items selected.' }, 400);
  }

  const placeholders = ids.map(() => '?').join(',');
  const dbProducts = await c.env.DB.prepare(
    `SELECT id, title, price_paise, in_stock FROM products WHERE id IN (${placeholders})`
  )
    .bind(...ids)
    .all<Pick<ProductRow, 'id' | 'title' | 'price_paise' | 'in_stock'>>();

  const productMap = new Map(dbProducts.results.map((p) => [p.id, p]));
  const orderItems: OrderItem[] = [];
  let totalPaise = 0;

  for (const reqItem of reqItems) {
    const prod = productMap.get(reqItem.id);
    const qty = Math.max(1, Math.min(99, Math.floor(Number(reqItem.qty) || 0)));
    if (!prod || prod.in_stock !== 1) continue;
    orderItems.push({ id: prod.id, title: prod.title, qty, pricePaise: prod.price_paise });
    totalPaise += prod.price_paise * qty;
  }

  if (orderItems.length === 0) {
    return c.json({ error: 'Selected items are out of stock.' }, 400);
  }

  const orderId = crypto.randomUUID();
  const orderCode = generateOrderCode();

  await c.env.DB.prepare(
    `INSERT INTO orders (id, order_code, customer_name, customer_phone, customer_address, items_json, total_paise)
     VALUES (?, ?, ?, ?, ?, ?, ?)`
  )
    .bind(
      orderId,
      orderCode,
      customerName,
      customerPhone,
      customerAddress,
      JSON.stringify(orderItems),
      totalPaise
    )
    .run();

  logEvent('order_created', { orderId, orderCode, totalPaise, itemCount: orderItems.length });

  const settings = await getShopSettings(c.env.DB, c.env);
  const whatsappUrl = buildWhatsAppUrl({
    whatsappNumber: settings.whatsapp_number,
    shopName: settings.shop_name,
    orderCode,
    customerName,
    customerPhone,
    customerAddress,
    items: orderItems,
    totalPaise,
  });

  return c.json({ orderId, orderCode, whatsappUrl });
});

// Admin auth routes
app.get('/admin/login', async (c) => {
  if (await isAdminAuthenticated(c)) {
    return c.redirect('/admin');
  }
  return c.html(
    renderLayout({
      title: `Admin Login — ${c.env.SHOP_NAME}`,
      shopName: c.env.SHOP_NAME,
      showCart: false,
      body: renderAdminLogin(),
    })
  );
});

app.post('/admin/login', async (c) => {
  const form = await c.req.parseBody();
  const password = String(form.password || '');
  const valid = await timingSafeMatch(password, c.env.ADMIN_PASSWORD);

  if (!valid) {
    logEvent('admin_login_failed');
    return c.html(
      renderLayout({
        title: `Admin Login — ${c.env.SHOP_NAME}`,
        shopName: c.env.SHOP_NAME,
        showCart: false,
        body: renderAdminLogin('Incorrect password. Please try again.'),
      }),
      401
    );
  }

  await createAdminSession(c);
  logEvent('admin_login_success');
  return c.redirect('/admin');
});

app.post('/admin/logout', (c) => {
  clearAdminSession(c);
  return c.redirect('/admin/login');
});

// Protect all /admin/* routes below
app.use('/admin/*', async (c, next) => {
  if (c.req.path === '/admin/login' || c.req.path === '/admin/logout') {
    return next();
  }
  if (!(await isAdminAuthenticated(c))) {
    return c.redirect('/admin/login');
  }
  return next();
});

app.get('/admin', async (c) => {
  if (!(await isAdminAuthenticated(c))) {
    return c.redirect('/admin/login');
  }

  const [settings, categories, products, ordersRes] = await Promise.all([
    getShopSettings(c.env.DB, c.env),
    queryCategories(c.env.DB),
    queryProducts(c.env.DB),
    c.env.DB.prepare('SELECT * FROM orders ORDER BY created_at DESC LIMIT 30').all<OrderRow>(),
  ]);

  const rawTab = c.req.query('tab') || 'products';
  const activeTab: AdminTab = ['products', 'add', 'orders', 'settings'].includes(rawTab)
    ? (rawTab as AdminTab)
    : 'products';
  const notice = c.req.query('notice');
  return c.html(
    renderLayout({
      title: `Admin — ${settings.shop_name}`,
      shopName: settings.shop_name,
      showCart: false,
      hideHeader: true,
      body: renderAdminDashboard({
        settings,
        categories,
        products,
        orders: ordersRes.results,
        activeTab,
        notice,
      }),
    })
  );
});

app.post('/admin/settings', async (c) => {
  const form = await c.req.parseBody();
  const shopName = String(form.shopName || '').trim();
  const shopTagline = String(form.shopTagline || '').trim();
  const whatsappNumber = String(form.whatsappNumber || '').trim();
  const upiId = String(form.upiId || '').trim();

  if (!shopName || !whatsappNumber) {
    return c.redirect('/admin?notice=Shop+name+and+WhatsApp+are+required');
  }

  await c.env.DB.prepare(
    `INSERT INTO shop_settings (id, shop_name, shop_tagline, whatsapp_number, upi_id)
     VALUES (1, ?, ?, ?, ?)
     ON CONFLICT(id) DO UPDATE SET
       shop_name = excluded.shop_name,
       shop_tagline = excluded.shop_tagline,
       whatsapp_number = excluded.whatsapp_number,
       upi_id = excluded.upi_id`
  )
    .bind(shopName, shopTagline, whatsappNumber, upiId)
    .run();

  logEvent('shop_settings_updated', { shopName });
  return c.redirect('/admin?tab=settings&notice=Shop+settings+saved');
});

app.post('/admin/categories', async (c) => {
  const form = await c.req.parseBody();
  const name = String(form.name || '').trim();
  if (!name) {
    return c.redirect('/admin?notice=Category+name+is+required');
  }

  const slugBase = name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
  const slug = slugBase || `cat-${crypto.randomUUID().slice(0, 6)}`;
  const id = `cat-${crypto.randomUUID().slice(0, 8)}`;

  const maxRow = await c.env.DB.prepare('SELECT COALESCE(MAX(sort_order), 0) AS max_order FROM categories').first<{
    max_order: number;
  }>();
  const nextOrder = (maxRow?.max_order || 0) + 1;

  await c.env.DB.prepare(
    `INSERT OR IGNORE INTO categories (id, name, slug, sort_order) VALUES (?, ?, ?, ?)`
  )
    .bind(id, name, slug, nextOrder)
    .run();

  logEvent('category_created', { id, name, slug });
  return c.redirect('/admin?tab=settings&notice=Category+added');
});

app.delete('/admin/categories/:id', async (c) => {
  const id = c.req.param('id');
  const countRow = await c.env.DB.prepare('SELECT COUNT(*) AS cnt FROM products WHERE category_id = ?')
    .bind(id)
    .first<{ cnt: number }>();

  if ((countRow?.cnt || 0) > 0) {
    return c.text('Category has products; move or delete them first.', 400);
  }

  await c.env.DB.prepare('DELETE FROM categories WHERE id = ?').bind(id).run();
  logEvent('category_deleted', { id });
  return c.body('', 200);
});

async function uploadProductFiles(
  c: { env: Env },
  productId: string,
  files: unknown,
  startOrder: number
): Promise<string[]> {
  const list = Array.isArray(files) ? files : files ? [files] : [];
  const uploadedKeys: string[] = [];
  let order = startOrder;

  for (const item of list) {
    if (!item || typeof item !== 'object' || !('size' in item) || !(item as File).size) continue;
    const file = item as File;
    const ext = (file.name?.split('.').pop() || 'jpg').toLowerCase().replace(/[^a-z0-9]/g, '');
    const key = `prod-${crypto.randomUUID()}.${ext || 'jpg'}`;
    await c.env.IMAGES.put(key, file.stream(), {
      httpMetadata: {
        contentType: file.type || 'image/jpeg',
      },
    });
    const imgId = `img-${crypto.randomUUID().slice(0, 8)}`;
    await c.env.DB.prepare(
      `INSERT INTO product_images (id, product_id, image_key, sort_order) VALUES (?, ?, ?, ?)`
    )
      .bind(imgId, productId, key, order++)
      .run();
    uploadedKeys.push(key);
  }

  return uploadedKeys;
}

app.post('/admin/products', async (c) => {
  const form = await c.req.parseBody({ all: true });
  const categoryId = String(form.categoryId || '').trim();
  const title = String(form.title || '').trim();
  const description = String(form.description || '').trim();
  const priceRupees = Number(form.priceRupees || 0);
  const compareRupeesRaw = String(form.compareRupees || '').trim();

  if (!categoryId || !title || !Number.isFinite(priceRupees) || priceRupees <= 0) {
    return c.redirect('/admin?tab=add&notice=Invalid+product+details');
  }

  const pricePaise = Math.round(priceRupees * 100);
  const compareAtPaise =
    compareRupeesRaw && Number(compareRupeesRaw) > priceRupees
      ? Math.round(Number(compareRupeesRaw) * 100)
      : null;

  const id = `prod-${crypto.randomUUID().slice(0, 8)}`;
  const slug = slugify(title);

  await c.env.DB.prepare(
    `INSERT INTO products (id, category_id, title, slug, description, price_paise, compare_at_paise, image_key, in_stock)
     VALUES (?, ?, ?, ?, ?, ?, ?, NULL, 1)`
  )
    .bind(id, categoryId, title, slug, description, pricePaise, compareAtPaise)
    .run();

  const uploadedKeys = await uploadProductFiles(c, id, form.images ?? form.image, 0);
  if (uploadedKeys[0]) {
    await c.env.DB.prepare('UPDATE products SET image_key = ? WHERE id = ?')
      .bind(uploadedKeys[0], id)
      .run();
  }

  logEvent('product_created', { id, categoryId, imageCount: uploadedKeys.length });
  return c.redirect('/admin?tab=products&notice=Product+published');
});

app.get('/admin/products/:id/edit', async (c) => {
  const id = c.req.param('id');
  const [settings, categories, product, imagesRes] = await Promise.all([
    getShopSettings(c.env.DB, c.env),
    queryCategories(c.env.DB),
    c.env.DB.prepare('SELECT * FROM products WHERE id = ?').bind(id).first<ProductRow>(),
    c.env.DB.prepare('SELECT * FROM product_images WHERE product_id = ? ORDER BY sort_order ASC')
      .bind(id)
      .all<ProductImageRow>(),
  ]);

  if (!product) {
    return c.text('Product not found', 404);
  }

  return c.html(
    renderLayout({
      title: `Edit ${product.title} — ${settings.shop_name}`,
      shopName: settings.shop_name,
      showCart: false,
      hideHeader: true,
      body: renderAdminEditProduct({ product, categories, images: imagesRes.results }),
    })
  );
});

app.post('/admin/products/:id', async (c) => {
  const id = c.req.param('id');
  const existing = await c.env.DB.prepare('SELECT image_key FROM products WHERE id = ?')
    .bind(id)
    .first<{ image_key: string | null }>();

  if (!existing) {
    return c.text('Product not found', 404);
  }

  const form = await c.req.parseBody({ all: true });
  const categoryId = String(form.categoryId || '').trim();
  const title = String(form.title || '').trim();
  const description = String(form.description || '').trim();
  const priceRupees = Number(form.priceRupees || 0);
  const compareRupeesRaw = String(form.compareRupees || '').trim();

  if (!categoryId || !title || !Number.isFinite(priceRupees) || priceRupees <= 0) {
    return c.redirect(`/admin/products/${id}/edit`);
  }

  const pricePaise = Math.round(priceRupees * 100);
  const compareAtPaise =
    compareRupeesRaw && Number(compareRupeesRaw) > priceRupees
      ? Math.round(Number(compareRupeesRaw) * 100)
      : null;

  const maxOrderRow = await c.env.DB.prepare(
    'SELECT COALESCE(MAX(sort_order), -1) AS max_order FROM product_images WHERE product_id = ?'
  )
    .bind(id)
    .first<{ max_order: number }>();

  const uploadedKeys = await uploadProductFiles(
    c,
    id,
    form.images ?? form.image,
    (maxOrderRow?.max_order ?? -1) + 1
  );

  const primaryKey = existing.image_key || uploadedKeys[0] || null;

  await c.env.DB.prepare(
    `UPDATE products
     SET category_id = ?, title = ?, description = ?, price_paise = ?, compare_at_paise = ?, image_key = ?
     WHERE id = ?`
  )
    .bind(categoryId, title, description, pricePaise, compareAtPaise, primaryKey, id)
    .run();

  logEvent('product_updated', { id, categoryId, addedImages: uploadedKeys.length });
  return c.redirect('/admin?tab=products&notice=Product+updated');
});

app.delete('/admin/product-images/:imageId', async (c) => {
  const imageId = c.req.param('imageId');
  const img = await c.env.DB.prepare('SELECT product_id, image_key FROM product_images WHERE id = ?')
    .bind(imageId)
    .first<{ product_id: string; image_key: string }>();

  if (!img) return c.text('Not found', 404);

  await c.env.DB.prepare('DELETE FROM product_images WHERE id = ?').bind(imageId).run();
  c.executionCtx.waitUntil(c.env.IMAGES.delete(img.image_key));

  const nextImg = await c.env.DB.prepare(
    'SELECT image_key FROM product_images WHERE product_id = ? ORDER BY sort_order ASC LIMIT 1'
  )
    .bind(img.product_id)
    .first<{ image_key: string }>();

  await c.env.DB.prepare('UPDATE products SET image_key = ? WHERE id = ?')
    .bind(nextImg?.image_key || null, img.product_id)
    .run();

  return c.body('', 200);
});

app.post('/admin/products/:id/toggle', async (c) => {
  const id = c.req.param('id');
  await c.env.DB.prepare(
    `UPDATE products SET in_stock = CASE WHEN in_stock = 1 THEN 0 ELSE 1 END WHERE id = ?`
  )
    .bind(id)
    .run();

  const updated = await c.env.DB.prepare(
    `SELECT p.*, c.name AS category_name, c.slug AS category_slug
     FROM products p
     JOIN categories c ON c.id = p.category_id
     WHERE p.id = ?`
  )
    .bind(id)
    .first<ProductRow>();

  if (!updated) return c.text('Not found', 404);
  return c.html(renderAdminProductRow(updated));
});

app.delete('/admin/products/:id', async (c) => {
  const id = c.req.param('id');
  const [existing, galleryRes] = await Promise.all([
    c.env.DB.prepare('SELECT image_key FROM products WHERE id = ?')
      .bind(id)
      .first<{ image_key: string | null }>(),
    c.env.DB.prepare('SELECT image_key FROM product_images WHERE product_id = ?')
      .bind(id)
      .all<{ image_key: string }>(),
  ]);

  await c.env.DB.prepare('DELETE FROM products WHERE id = ?').bind(id).run();
  const keysToDelete = new Set<string>(galleryRes.results.map((r) => r.image_key));
  if (existing?.image_key) keysToDelete.add(existing.image_key);
  for (const key of keysToDelete) {
    c.executionCtx.waitUntil(c.env.IMAGES.delete(key));
  }
  logEvent('product_deleted', { id });
  return c.body('', 200);
});

app.post('/admin/orders/:id/status', async (c) => {
  const id = c.req.param('id');
  const form = await c.req.parseBody();
  const status = String(form.status || 'new');
  const allowed = new Set(['new', 'confirmed', 'shipped', 'cancelled']);
  if (!allowed.has(status)) {
    return c.text('Invalid status', 400);
  }
  await c.env.DB.prepare('UPDATE orders SET status = ? WHERE id = ?').bind(status, id).run();
  logEvent('order_status_updated', { id, status });
  return c.body(null, 204);
});

export default app satisfies ExportedHandler<Env>;
