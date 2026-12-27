import { html } from 'hono/html';
import { formatRupees } from '../lib/format';
import type { CategoryRow, OrderItem, OrderRow, ProductRow } from '../types';

export function renderAdminLogin(error?: string) {
  return html`
    <div style="max-width:380px;margin:48px auto">
      <div class="card">
        <h2>Shop Admin Login</h2>
        ${error ? html`<div class="alert alert-error">${error}</div>` : ''}
        <form method="post" action="/admin/login">
          <div class="form-group">
            <label class="form-label" for="password">Admin Password</label>
            <input class="input" id="password" name="password" type="password" required autofocus />
          </div>
          <button type="submit" class="btn btn-primary btn-block">Sign In</button>
        </form>
      </div>
    </div>
  `;
}

export function renderAdminProductRow(p: ProductRow) {
  return html`
    <div class="admin-row" id="admin-prod-${p.id}">
      <div class="admin-row-left">
        ${p.image_key
          ? html`<img class="admin-thumb" src="/images/${encodeURIComponent(p.image_key)}" alt="${p.title}" />`
          : html`<div class="admin-thumb"></div>`}
        <div style="min-width:0">
          <div style="font-weight:650;white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${p.title}</div>
          <div style="font-size:0.82rem;color:var(--muted)">
            ${p.category_name || ''} &bull; ${formatRupees(p.price_paise)}
            &bull;
            <span class="badge ${p.in_stock === 1 ? 'badge-ok' : 'badge-off'}">
              ${p.in_stock === 1 ? 'In Stock' : 'Out of Stock'}
            </span>
          </div>
        </div>
      </div>
      <div style="display:flex;gap:6px;flex-shrink:0">
        <button
          type="button"
          class="btn btn-secondary btn-sm"
          hx-post="/admin/products/${p.id}/toggle"
          hx-target="#admin-prod-${p.id}"
          hx-swap="outerHTML"
        >
          ${p.in_stock === 1 ? 'Mark Out' : 'Restock'}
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

export function renderAdminDashboard(params: {
  categories: CategoryRow[];
  products: ProductRow[];
  orders: OrderRow[];
  notice?: string;
}) {
  return html`
    <div style="display:flex;justify-content:space-between;align-items:center;padding-top:16px">
      <h1 style="margin:0;font-size:1.35rem">Shop Admin</h1>
      <form method="post" action="/admin/logout">
        <button type="submit" class="btn btn-secondary btn-sm">Log Out</button>
      </form>
    </div>

    ${params.notice ? html`<div class="alert alert-success" style="margin-top:12px">${params.notice}</div>` : ''}

    <div class="admin-grid">
      <section class="card">
        <h3>Add New Product</h3>
        <form method="post" action="/admin/products" enctype="multipart/form-data">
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
              <input class="input" id="priceRupees" name="priceRupees" type="number" min="1" required placeholder="799" />
            </div>
            <div class="form-group">
              <label class="form-label" for="compareRupees">MRP (₹, optional)</label>
              <input class="input" id="compareRupees" name="compareRupees" type="number" min="1" placeholder="1199" />
            </div>
          </div>
          <div class="form-group">
            <label class="form-label" for="image">Product Photo</label>
            <input class="input" id="image" name="image" type="file" accept="image/*" />
          </div>
          <div class="form-group">
            <label class="form-label" for="description">Description</label>
            <textarea class="textarea" id="description" name="description" rows="2" placeholder="Fabric, size, color details..."></textarea>
          </div>
          <button type="submit" class="btn btn-primary btn-block">Publish Product</button>
        </form>
      </section>

      <div style="display:flex;flex-direction:column;gap:20px">
        <section class="card">
          <h3>Products (${params.products.length})</h3>
          <div class="admin-list">
            ${params.products.length === 0
              ? html`<p class="empty-state">No products yet. Add your first item on the left.</p>`
              : params.products.map((p) => renderAdminProductRow(p))}
          </div>
        </section>

        <section class="card">
          <h3>Recent Orders (${params.orders.length})</h3>
          <div class="admin-list">
            ${params.orders.length === 0
              ? html`<p class="empty-state">No orders yet.</p>`
              : params.orders.map((ord) => {
                  let items: OrderItem[] = [];
                  try {
                    items = JSON.parse(ord.items_json) as OrderItem[];
                  } catch {
                    items = [];
                  }
                  return html`
                    <div class="admin-row" style="flex-direction:column;align-items:stretch">
                      <div style="display:flex;justify-content:space-between;align-items:center;gap:8px">
                        <strong>${ord.order_code} &mdash; ${formatRupees(ord.total_paise)}</strong>
                        <form hx-post="/admin/orders/${ord.id}/status" hx-swap="none">
                          <select class="select" name="status" style="padding:4px 8px;font-size:0.82rem" onchange="this.form.requestSubmit()">
                            ${['new', 'confirmed', 'shipped', 'cancelled'].map(
                              (s) => html`<option value="${s}" ${ord.status === s ? 'selected' : ''}>${s}</option>`
                            )}
                          </select>
                        </form>
                      </div>
                      <div style="font-size:0.85rem;color:var(--muted)">
                        ${ord.customer_name} (${ord.customer_phone}) &bull; ${ord.customer_address}
                      </div>
                      <div style="font-size:0.85rem">
                        ${items.map((i) => `${i.title} × ${i.qty}`).join(', ')}
                      </div>
                    </div>
                  `;
                })}
          </div>
        </section>
      </div>
    </div>
  `;
}

