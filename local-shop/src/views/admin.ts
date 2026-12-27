import { html, raw } from 'hono/html';
import { formatRupees } from '../lib/format';
import type {
  CategoryRow,
  OrderItem,
  OrderRow,
  ProductImageRow,
  ProductRow,
  ShopSettingsRow,
} from '../types';

export type AdminTab = 'products' | 'add' | 'orders' | 'settings';

export function renderAdminLogin(error?: string) {
  return html`
    <div style="max-width:380px;margin:56px auto">
      <div class="card">
        <h2 style="margin-bottom:4px">Admin Sign In</h2>
        <p style="margin:0 0 16px;font-size:0.84rem;color:var(--muted)">Manage products, orders, and shop settings.</p>
        ${error ? html`<div class="alert alert-error">${error}</div>` : ''}
        <form method="post" action="/admin/login">
          <div class="form-group">
            <label class="form-label" for="password">Password</label>
            <input class="input" id="password" name="password" type="password" required autofocus />
          </div>
          <button type="submit" class="btn btn-dark btn-block">Sign In</button>
        </form>
      </div>
    </div>
  `;
}

export function renderAdminProductRow(p: ProductRow) {
  return html`
    <div class="admin-row-item" id="admin-prod-${p.id}">
      <div class="admin-item-top">
        ${p.image_key
          ? html`<img class="admin-thumb" src="/images/${encodeURIComponent(p.image_key)}" alt="${p.title}" />`
          : html`<div class="admin-thumb">No Img</div>`}
        <div class="admin-item-meta">
          <div class="admin-item-title">${p.title}</div>
          <div class="admin-item-sub">
            <span>${p.category_name || ''}</span>
            <span>&bull;</span>
            <strong style="color:#09090b">${formatRupees(p.price_paise)}</strong>
            <span>&bull;</span>
            <span class="stock-dot ${p.in_stock === 1 ? 'in' : 'out'}">
              ${p.in_stock === 1 ? 'In stock' : 'Out of stock'}
            </span>
          </div>
        </div>
      </div>

      <div class="admin-item-actions">
        <a href="/admin/products/${p.id}/edit" class="btn btn-ghost btn-sm">Edit</a>
        <button
          type="button"
          class="btn btn-ghost btn-sm"
          hx-post="/admin/products/${p.id}/toggle"
          hx-target="#admin-prod-${p.id}"
          hx-swap="outerHTML"
        >
          ${p.in_stock === 1 ? 'Set Out' : 'Restock'}
        </button>
        <button
          type="button"
          class="btn btn-danger btn-sm"
          hx-delete="/admin/products/${p.id}"
          hx-target="#admin-prod-${p.id}"
          hx-swap="outerHTML"
          hx-confirm="Delete ${p.title}?"
        >
          Delete
        </button>
      </div>
    </div>
  `;
}

export function renderAdminEditProduct(params: {
  product: ProductRow;
  categories: CategoryRow[];
  images: ProductImageRow[];
}) {
  const { product, categories, images } = params;
  const priceRupees = Math.round(product.price_paise / 100);
  const compareRupees = product.compare_at_paise ? Math.round(product.compare_at_paise / 100) : '';

  return html`
    <div class="admin-shell" style="max-width:640px">
      <div style="margin-bottom:14px">
        <a href="/admin?tab=products" class="btn btn-ghost btn-sm">&larr; Back to Products</a>
      </div>
      <section class="card">
        <h2>Edit Product</h2>
        ${images.length > 0
          ? html`<div class="form-group">
              <span class="form-label">Current Photos (${images.length})</span>
              <div style="display:flex;gap:8px;flex-wrap:wrap">
                ${images.map(
                  (img) => html`
                    <div id="edit-img-${img.id}" style="width:76px">
                      <img
                        src="/images/${encodeURIComponent(img.image_key)}"
                        alt="${product.title}"
                        style="width:76px;height:88px;object-fit:cover;border-radius:7px;border:1px solid #e4e4e7"
                      />
                      <button
                        type="button"
                        class="btn btn-danger btn-sm"
                        style="width:100%;margin-top:4px;min-height:26px;padding:2px 6px;font-size:0.72rem"
                        hx-delete="/admin/product-images/${img.id}"
                        hx-target="#edit-img-${img.id}"
                        hx-swap="outerHTML"
                        hx-confirm="Remove this photo?"
                      >
                        Remove
                      </button>
                    </div>
                  `
                )}
              </div>
            </div>`
          : ''}
        <form method="post" action="/admin/products/${product.id}" enctype="multipart/form-data">
          <div class="form-group">
            <label class="form-label" for="categoryId">Category</label>
            <select class="select" id="categoryId" name="categoryId" required>
              ${categories.map(
                (c) => html`<option value="${c.id}" ${c.id === product.category_id ? 'selected' : ''}>${c.name}</option>`
              )}
            </select>
          </div>
          <div class="form-group">
            <label class="form-label" for="title">Product Title</label>
            <input class="input" id="title" name="title" value="${product.title}" required />
          </div>
          <div style="display:grid;grid-template-columns:1fr 1fr;gap:10px">
            <div class="form-group">
              <label class="form-label" for="priceRupees">Price (₹)</label>
              <input class="input" id="priceRupees" name="priceRupees" type="number" min="1" value="${priceRupees}" required />
            </div>
            <div class="form-group">
              <label class="form-label" for="compareRupees">MRP (₹, optional)</label>
              <input class="input" id="compareRupees" name="compareRupees" type="number" min="1" value="${compareRupees}" />
            </div>
          </div>
          <div class="form-group">
            <span class="form-label">Add More Photos</span>
            <label class="upload-box" for="images">
              <span id="edit-upload-label" style="font-size:0.85rem;font-weight:600;color:#09090b">Tap to select 1 or more photos</span>
              <input
                id="images"
                name="images"
                type="file"
                accept="image/*"
                multiple
                style="display:none"
                onchange="if(this.files.length){document.getElementById('edit-upload-label').textContent=this.files.length+' photo(s) selected';}"
              />
            </label>
          </div>
          <div class="form-group">
            <label class="form-label" for="description">Description</label>
            <textarea class="textarea" id="description" name="description" rows="3">${product.description}</textarea>
          </div>
          <button type="submit" class="btn btn-dark btn-block">Save Changes</button>
        </form>
      </section>
    </div>
  `;
}

export function renderAdminDashboard(params: {
  settings: ShopSettingsRow;
  categories: CategoryRow[];
  products: ProductRow[];
  orders: OrderRow[];
  activeTab: AdminTab;
  notice?: string;
}) {
  const newOrderCount = params.orders.filter((o) => o.status === 'new').length;
  const tab = params.activeTab;

  return html`
    <header class="admin-header">
      <div class="admin-header-inner">
        <div class="admin-brand">
          <h1 class="admin-brand-title">${params.settings.shop_name}</h1>
          <span class="admin-pill">Admin</span>
        </div>
        <div class="admin-topbar-actions">
          <a href="/" class="btn btn-ghost btn-sm">Storefront</a>
          <form method="post" action="/admin/logout" style="margin:0">
            <button type="submit" class="btn btn-ghost btn-sm">Log Out</button>
          </form>
        </div>
      </div>
    </header>

    <nav class="admin-nav-strip" aria-label="Admin Navigation">
      <div class="admin-nav-strip-inner">
        <a href="/admin?tab=products" class="top-tab ${tab === 'products' ? 'active' : ''}">Products</a>
        <a href="/admin?tab=add" class="top-tab ${tab === 'add' ? 'active' : ''}">Add Product</a>
        <a href="/admin?tab=orders" class="top-tab ${tab === 'orders' ? 'active' : ''}">
          Orders${newOrderCount > 0 ? ` (${newOrderCount})` : ''}
        </a>
        <a href="/admin?tab=settings" class="top-tab ${tab === 'settings' ? 'active' : ''}">Shop Settings</a>
      </div>
    </nav>

    <div class="admin-shell">
      <div class="admin-stats">
        <div class="stat-tile">
          <div class="stat-num">${params.products.length}</div>
          <div class="stat-label">Products</div>
        </div>
        <div class="stat-tile">
          <div class="stat-num">${params.orders.length}</div>
          <div class="stat-label">Total Orders</div>
        </div>
        <div class="stat-tile">
          <div class="stat-num" style="color:${newOrderCount > 0 ? '#b45309' : '#09090b'}">${newOrderCount}</div>
          <div class="stat-label">Pending Orders</div>
        </div>
      </div>

      ${params.notice ? html`<div class="alert alert-success">${params.notice}</div>` : ''}

      ${tab === 'products'
        ? html`
            <section class="panel">
              <div class="panel-header">
                <h2 class="panel-title">Products (${params.products.length})</h2>
                <a href="/admin?tab=add" class="btn btn-dark btn-sm">+ Add Product</a>
              </div>
              <div class="admin-list">
                ${params.products.length === 0
                  ? html`<div style="padding:36px 16px;text-align:center;color:#71717a">
                      No products yet. Click <strong>+ Add Product</strong> to publish your first item.
                    </div>`
                  : params.products.map((p) => renderAdminProductRow(p))}
              </div>
            </section>
          `
        : ''}

      ${tab === 'add'
        ? html`
            <section class="card" style="max-width:600px">
              <h2>Add New Product</h2>
              <form method="post" action="/admin/products" enctype="multipart/form-data">
                <div class="form-group">
                  <label class="form-label" for="images">Photos (select 1 or more)</label>
                  <label class="upload-box" for="images">
                    <img id="add-preview" style="display:none" alt="Preview" />
                    <span id="add-upload-label" style="font-size:0.86rem;font-weight:600;color:#09090b">
                      Tap to upload 1 or more photos
                    </span>
                    <input
                      id="images"
                      name="images"
                      type="file"
                      accept="image/*"
                      multiple
                      style="display:none"
                      onchange="if(this.files.length){const img=document.getElementById('add-preview');img.src=URL.createObjectURL(this.files[0]);img.style.display='block';document.getElementById('add-upload-label').textContent=this.files.length+' photo(s) selected';}"
                    />
                  </label>
                </div>

                <div class="form-group">
                  <label class="form-label" for="categoryId">Category</label>
                  <select class="select" id="categoryId" name="categoryId" required>
                    ${params.categories.map((c) => html`<option value="${c.id}">${c.name}</option>`)}
                  </select>
                </div>

                <div class="form-group">
                  <label class="form-label" for="title">Product Title</label>
                  <input class="input" id="title" name="title" required placeholder="e.g. Chanderi Cotton Saree" />
                </div>

                <div style="display:grid;grid-template-columns:1fr 1fr;gap:10px">
                  <div class="form-group">
                    <label class="form-label" for="priceRupees">Price (₹)</label>
                    <input class="input" id="priceRupees" name="priceRupees" type="number" min="1" inputmode="numeric" required placeholder="799" />
                  </div>
                  <div class="form-group">
                    <label class="form-label" for="compareRupees">MRP (₹, optional)</label>
                    <input class="input" id="compareRupees" name="compareRupees" type="number" min="1" inputmode="numeric" placeholder="1199" />
                  </div>
                </div>

                <div class="form-group">
                  <label class="form-label" for="description">Description</label>
                  <textarea class="textarea" id="description" name="description" rows="3" placeholder="Fabric, size, color details..."></textarea>
                </div>

                <button type="submit" class="btn btn-dark btn-block">Publish Product</button>
              </form>
            </section>
          `
        : ''}

      ${tab === 'orders'
        ? html`
            <section class="panel">
              <div class="panel-header">
                <h2 class="panel-title">Orders (${params.orders.length})</h2>
              </div>
              <div class="admin-list">
                ${params.orders.length === 0
                  ? html`<div style="padding:36px 16px;text-align:center;color:#71717a">No orders yet.</div>`
                  : params.orders.map((ord) => {
                      let items: OrderItem[] = [];
                      try {
                        items = JSON.parse(ord.items_json) as OrderItem[];
                      } catch {
                        items = [];
                      }
                      const cleanPhone = ord.customer_phone.replace(/\D/g, '');
                      const waPhone = cleanPhone.length === 10 ? `91${cleanPhone}` : cleanPhone;
                      const upiLine = params.settings.upi_id.trim()
                        ? `\nYou can pay via UPI: *${params.settings.upi_id.trim()}* or choose Cash on Delivery.`
                        : '';
                      const waReply = encodeURIComponent(
                        `Hello ${ord.customer_name}, your order *${ord.order_code}* (${formatRupees(ord.total_paise)}) from *${params.settings.shop_name}* is confirmed!${upiLine}`
                      );
                      return html`
                        <article class="order-card">
                          <div class="order-header">
                            <div style="display:flex;align-items:baseline;gap:10px">
                              <span class="order-code">${ord.order_code}</span>
                              <span class="order-total">${formatRupees(ord.total_paise)}</span>
                            </div>
                            <form hx-post="/admin/orders/${ord.id}/status" hx-swap="none" style="margin:0">
                              <select
                                class="status-select"
                                name="status"
                                data-status="${ord.status}"
                                onchange="this.dataset.status=this.value;this.form.requestSubmit()"
                              >
                                ${['new', 'confirmed', 'shipped', 'cancelled'].map(
                                  (s) => html`<option value="${s}" ${ord.status === s ? 'selected' : ''}>${s}</option>`
                                )}
                              </select>
                            </form>
                          </div>

                          <div style="font-size:0.86rem">
                            <strong>${ord.customer_name}</strong>
                            <span style="color:#71717a"> &bull; ${ord.customer_phone} &bull; ${ord.customer_address}</span>
                          </div>

                          <div class="order-items-box">
                            ${items.map((i) => `${i.title} × ${i.qty}`).join(', ')}
                          </div>

                          <div class="order-actions">
                            <a href="tel:${cleanPhone}" class="btn btn-ghost btn-sm">Call</a>
                            <a
                              href="https://wa.me/${waPhone}?text=${waReply}"
                              target="_blank"
                              rel="noopener"
                              class="btn btn-whatsapp btn-sm"
                            >
                              WhatsApp Reply
                            </a>
                          </div>
                        </article>
                      `;
                    })}
              </div>
            </section>
          `
        : ''}

      ${tab === 'settings'
        ? html`
            <div style="display:grid;grid-template-columns:1fr;gap:16px;max-width:600px">
              <section class="card">
                <h2>Shop Details</h2>
                <form method="post" action="/admin/settings">
                  <div class="form-group">
                    <label class="form-label" for="shopName">Shop Name</label>
                    <input class="input" id="shopName" name="shopName" value="${params.settings.shop_name}" required />
                  </div>
                  <div class="form-group">
                    <label class="form-label" for="shopTagline">Tagline</label>
                    <input class="input" id="shopTagline" name="shopTagline" value="${params.settings.shop_tagline}" required />
                  </div>
                  <div class="form-group">
                    <label class="form-label" for="whatsappNumber">WhatsApp Number (with 91)</label>
                    <input class="input" id="whatsappNumber" name="whatsappNumber" type="tel" value="${params.settings.whatsapp_number}" required />
                  </div>
                  <div class="form-group">
                    <label class="form-label" for="upiId">UPI ID (optional)</label>
                    <input class="input" id="upiId" name="upiId" value="${params.settings.upi_id}" />
                  </div>
                  <button type="submit" class="btn btn-dark btn-block">Save Shop Info</button>
                </form>
              </section>

              <section class="panel">
                <div class="panel-header">
                  <h2 class="panel-title">Categories (${params.categories.length})</h2>
                </div>
                <div class="panel-body">
                  <form method="post" action="/admin/categories" style="display:flex;gap:8px;margin-bottom:12px">
                    <input class="input" name="name" placeholder="e.g. Dupattas" required />
                    <button type="submit" class="btn btn-dark" style="flex-shrink:0">Add</button>
                  </form>
                  <div class="admin-list">
                    ${params.categories.map(
                      (c) => html`
                        <div class="admin-row-item" id="admin-cat-${c.id}" style="padding:10px 4px;flex-direction:row;align-items:center;justify-content:space-between">
                          <span style="font-weight:550;font-size:0.9rem">${c.name}</span>
                          <button
                            type="button"
                            class="btn btn-danger btn-sm"
                            hx-delete="/admin/categories/${c.id}"
                            hx-target="#admin-cat-${c.id}"
                            hx-swap="outerHTML"
                            hx-confirm="Remove category ${c.name}? (Only works if no products use it)"
                          >
                            Remove
                          </button>
                        </div>
                      `
                    )}
                  </div>
                </div>
              </section>
            </div>
          `
        : ''}
    </div>

    ${raw(`
      <nav class="bottom-nav" aria-label="Mobile Admin Navigation">
        <div class="bottom-nav-inner">
          <a href="/admin?tab=products" class="nav-tab ${tab === 'products' ? 'active' : ''}">
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
              <path d="M6 2 3 6v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V6l-3-4Z"/><path d="M3 6h18"/><path d="M16 10a4 4 0 0 1-8 0"/>
            </svg>
            <span>Products</span>
          </a>
          <a href="/admin?tab=add" class="nav-tab ${tab === 'add' ? 'active' : ''}">
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
              <circle cx="12" cy="12" r="10"/><path d="M8 12h8"/><path d="M12 8v8"/>
            </svg>
            <span>Add</span>
          </a>
          <a href="/admin?tab=orders" class="nav-tab ${tab === 'orders' ? 'active' : ''}">
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
              <path d="M16.5 9.4 7.55 4.24"/><path d="M21 16V8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16z"/><polyline points="3.29 7 12 12 20.71 7"/><line x1="12" x2="12" y1="22" y2="12"/>
            </svg>
            <span>Orders${newOrderCount > 0 ? ` (${newOrderCount})` : ''}</span>
          </a>
          <a href="/admin?tab=settings" class="nav-tab ${tab === 'settings' ? 'active' : ''}">
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
              <path d="M12.22 2h-.44a2 2 0 0 0-2 2v.18a2 2 0 0 1-1 1.73l-.43.25a2 2 0 0 1-2 0l-.15-.08a2 2 0 0 0-2.73.73l-.22.38a2 2 0 0 0 .73 2.73l.15.1a2 2 0 0 1 1 1.72v.51a2 2 0 0 1-1 1.74l-.15.09a2 2 0 0 0-.73 2.73l.22.38a2 2 0 0 0 2.73.73l.15-.08a2 2 0 0 1 2 0l.43.25a2 2 0 0 1 1 1.73V20a2 2 0 0 0 2 2h.44a2 2 0 0 0 2-2v-.18a2 2 0 0 1 1-1.73l.43-.25a2 2 0 0 1 2 0l.15.08a2 2 0 0 0 2.73-.73l.22-.39a2 2 0 0 0-.73-2.73l-.15-.08a2 2 0 0 1-1-1.74v-.5a2 2 0 0 1 1-1.74l.15-.09a2 2 0 0 0 .73-2.73l-.22-.38a2 2 0 0 0-2.73-.73l-.15.08a2 2 0 0 1-2 0l-.43-.25a2 2 0 0 1-1-1.73V4a2 2 0 0 0-2-2z"/><circle cx="12" cy="12" r="3"/>
            </svg>
            <span>Shop</span>
          </a>
        </div>
      </nav>
    `)}
  `;
}
