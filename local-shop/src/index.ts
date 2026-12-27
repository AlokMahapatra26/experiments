import { Hono } from 'hono';
import {
  clearAdminSession,
  createAdminSession,
  isAdminAuthenticated,
  timingSafeMatch,
} from './lib/auth';
import { buildWhatsAppUrl, generateOrderCode, slugify } from './lib/format';
import type { CategoryRow, OrderItem, OrderRow, ProductRow } from './types';
import { renderAdminDashboard, renderAdminLogin, renderAdminProductRow } from './views/admin';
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
  const [categories, products] = await Promise.all([
    queryCategories(c.env.DB),
    queryProducts(c.env.DB, { category, query: q }),
  ]);

  return c.html(
    renderLayout({
      title: `${c.env.SHOP_NAME} — ${c.env.SHOP_TAGLINE}`,
      shopName: c.env.SHOP_NAME,
      shopTagline: c.env.SHOP_TAGLINE,
      description: c.env.SHOP_TAGLINE,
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
  const product = await c.env.DB.prepare(
    `SELECT p.*, c.name AS category_name, c.slug AS category_slug
     FROM products p
     JOIN categories c ON c.id = p.category_id
     WHERE p.slug = ?
     LIMIT 1`
  )
    .bind(slug)
    .first<ProductRow>();

  if (!product) {
    return c.text('Product not found', 404);
  }

  const origin = new URL(c.req.url).origin;
  const ogImageUrl = product.image_key
    ? `${origin}/images/${encodeURIComponent(product.image_key)}`
    : undefined;

  return c.html(
    renderLayout({
      title: `${product.title} — ${c.env.SHOP_NAME}`,
      shopName: c.env.SHOP_NAME,
      description: product.description || c.env.SHOP_TAGLINE,
      ogImageUrl,
      body: renderProductDetail(product),
    })
  );
});

// Stream product images from R2
app.get('/images/:key', async (c) => {
  const key = c.req.param('key');
  const object = await c.env.IMAGES.get(key);
  if (!object || !object.body) {
    return c.text('Image not found', 404);
  }

  const headers = new Headers();
  object.writeHttpMetadata(headers);
  headers.set('etag', object.httpEtag);
  headers.set('cache-control', 'public, max-age=31536000, immutable');

  return new Response(object.body, { headers });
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

  const whatsappUrl = buildWhatsAppUrl({
    whatsappNumber: c.env.WHATSAPP_NUMBER,
    shopName: c.env.SHOP_NAME,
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

  const [categories, products, ordersRes] = await Promise.all([
    queryCategories(c.env.DB),
    queryProducts(c.env.DB),
    c.env.DB.prepare('SELECT * FROM orders ORDER BY created_at DESC LIMIT 30').all<OrderRow>(),
  ]);

  const notice = c.req.query('notice');
  return c.html(
    renderLayout({
      title: `Admin — ${c.env.SHOP_NAME}`,
      shopName: c.env.SHOP_NAME,
      showCart: false,
      body: renderAdminDashboard({
        categories,
        products,
        orders: ordersRes.results,
        notice,
      }),
    })
  );
});

app.post('/admin/products', async (c) => {
  const form = await c.req.parseBody();
  const categoryId = String(form.categoryId || '').trim();
  const title = String(form.title || '').trim();
  const description = String(form.description || '').trim();
  const priceRupees = Number(form.priceRupees || 0);
  const compareRupeesRaw = String(form.compareRupees || '').trim();

  if (!categoryId || !title || !Number.isFinite(priceRupees) || priceRupees <= 0) {
    return c.redirect('/admin?notice=Invalid+product+details');
  }

  const pricePaise = Math.round(priceRupees * 100);
  const compareAtPaise =
    compareRupeesRaw && Number(compareRupeesRaw) > priceRupees
      ? Math.round(Number(compareRupeesRaw) * 100)
      : null;

  let imageKey: string | null = null;
  const imageFile = form.image;
  if (imageFile && typeof imageFile === 'object' && 'size' in imageFile && imageFile.size > 0) {
    const ext = (imageFile.name?.split('.').pop() || 'jpg').toLowerCase().replace(/[^a-z0-9]/g, '');
    imageKey = `prod-${crypto.randomUUID()}.${ext || 'jpg'}`;
    await c.env.IMAGES.put(imageKey, imageFile.stream(), {
      httpMetadata: {
        contentType: imageFile.type || 'image/jpeg',
      },
    });
  }

  const id = `prod-${crypto.randomUUID().slice(0, 8)}`;
  const slug = slugify(title);

  await c.env.DB.prepare(
    `INSERT INTO products (id, category_id, title, slug, description, price_paise, compare_at_paise, image_key, in_stock)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, 1)`
  )
    .bind(id, categoryId, title, slug, description, pricePaise, compareAtPaise, imageKey)
    .run();

  logEvent('product_created', { id, categoryId, hasImage: Boolean(imageKey) });
  return c.redirect('/admin?notice=Product+published');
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
  const existing = await c.env.DB.prepare('SELECT image_key FROM products WHERE id = ?')
    .bind(id)
    .first<{ image_key: string | null }>();

  await c.env.DB.prepare('DELETE FROM products WHERE id = ?').bind(id).run();
  if (existing?.image_key) {
    c.executionCtx.waitUntil(c.env.IMAGES.delete(existing.image_key));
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
