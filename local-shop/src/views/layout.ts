import { html, raw } from 'hono/html';

export interface LayoutOptions {
  title: string;
  shopName: string;
  shopTagline?: string;
  description?: string;
  ogImageUrl?: string;
  showCart?: boolean;
  hideHeader?: boolean;
  body: ReturnType<typeof html>;
}

export function renderLayout(opts: LayoutOptions) {
  const showCart = opts.showCart !== false;
  const hideHeader = opts.hideHeader === true;
  return html`<!doctype html>
<html lang="en">
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1" />
    <title>${opts.title}</title>
    ${opts.description ? html`<meta name="description" content="${opts.description}" />` : ''}
    <meta property="og:title" content="${opts.title}" />
    ${opts.description ? html`<meta property="og:description" content="${opts.description}" />` : ''}
    ${opts.ogImageUrl ? html`<meta property="og:image" content="${opts.ogImageUrl}" />` : ''}
    <link rel="stylesheet" href="/styles.css" />
    <script src="https://unpkg.com/htmx.org@2.0.4/dist/htmx.min.js" defer></script>
    ${showCart ? html`<script src="/cart.js" defer></script>` : ''}
    ${hideHeader ? html`<script src="/admin-upload.js" defer></script>` : ''}
  </head>
  <body class="${hideHeader ? 'admin-body' : 'store-body'}">
    ${hideHeader
      ? ''
      : html`<div class="announce-bar">Direct WhatsApp Ordering &bull; UPI &amp; Cash on Delivery</div>
        <header class="site-header">
          <div class="container header-inner">
            <a href="/" class="brand">
              <span class="brand-name">${opts.shopName}</span>
              ${opts.shopTagline ? html`<span class="brand-tagline">${opts.shopTagline}</span>` : ''}
            </a>
            <div class="header-actions">
              ${showCart
                ? html`<button type="button" id="header-cart-btn" class="bag-btn">
                    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true">
                      <path d="M6 2 3 6v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V6l-3-4Z"/><path d="M3 6h18"/><path d="M16 10a4 4 0 0 1-8 0"/>
                    </svg>
                    <span>Bag (<span id="header-cart-count">0</span>)</span>
                  </button>`
                : html`<a href="/" class="btn btn-secondary btn-sm">View Shop</a>`}
            </div>
          </div>
        </header>`}

    <main class="${hideHeader ? '' : 'container'}">${opts.body}</main>

    ${hideHeader
      ? ''
      : html`<footer class="site-footer">
          <div class="container footer-inner">
            <div>
              <strong style="color:var(--text)">${opts.shopName}</strong>
              ${opts.shopTagline ? html` &mdash; ${opts.shopTagline}` : ''}
            </div>
            <div>
              <a href="/admin" style="text-decoration:underline">Shop Owner Login</a>
            </div>
          </div>
        </footer>`}

    ${showCart
      ? raw(`
      <div id="cart-bar" class="cart-bar">
        <div id="cart-bar-summary">0 items • ₹0</div>
        <button type="button" id="open-cart-btn" class="btn btn-primary btn-sm">View Bag &amp; Order</button>
      </div>

      <div id="cart-modal" class="modal-backdrop" role="dialog" aria-modal="true" aria-label="Shopping Bag">
        <div class="modal-sheet">
          <div class="modal-header">
            <h2 style="margin:0;font-size:1.15rem">Your Bag</h2>
            <button type="button" id="close-cart-btn" class="btn btn-secondary btn-sm">Close</button>
          </div>
          <div id="cart-items-list"></div>
          <div style="display:flex;justify-content:space-between;align-items:center;padding:12px 0;font-size:1.05rem;font-weight:750">
            <span>Total</span>
            <span id="cart-modal-total">₹0</span>
          </div>
          <div id="checkout-error" class="alert alert-error" style="display:none"></div>
          <form id="checkout-form">
            <div class="form-group">
              <label class="form-label" for="customerName">Your Name</label>
              <input class="input" id="customerName" name="customerName" required placeholder="e.g. Priya Sharma" />
            </div>
            <div class="form-group">
              <label class="form-label" for="customerPhone">WhatsApp / Phone Number</label>
              <input class="input" id="customerPhone" name="customerPhone" type="tel" required placeholder="e.g. 9876543210" />
            </div>
            <div class="form-group">
              <label class="form-label" for="customerAddress">Delivery Address</label>
              <textarea class="textarea" id="customerAddress" name="customerAddress" rows="2" required placeholder="House/Flat, Street, Area, Landmark"></textarea>
            </div>
            <button type="submit" class="btn btn-whatsapp btn-block">Order on WhatsApp</button>
          </form>
        </div>
      </div>
    `)
      : ''}
  </body>
</html>`;
}

