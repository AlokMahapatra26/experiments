import { html } from 'hono/html';
import { formatRupees } from '../lib/format';
import type { CategoryRow, ProductImageRow, ProductReviewRow, ProductRow } from '../types';

export function renderProductGrid(products: ProductRow[]) {
  if (products.length === 0) {
    return html`<div id="product-grid" class="empty-state" style="margin-top:16px">
      No items match your search right now.
    </div>`;
  }

  return html`<div id="product-grid" class="product-grid">
    ${products.map((p) => {
      const hasDiscount = p.compare_at_paise && p.compare_at_paise > p.price_paise;
      const pct = hasDiscount
        ? Math.round(((p.compare_at_paise! - p.price_paise) / p.compare_at_paise!) * 100)
        : 0;
      return html`
        <article class="product-card">
          <div class="product-thumb">
            <a href="/p/${p.slug}" style="display:block;width:100%;height:100%">
              ${p.image_key
                ? html`<img src="/images/${encodeURIComponent(p.image_key)}" alt="${p.title}" loading="lazy" />`
                : html`<div class="product-placeholder">${p.category_name || 'Item'}</div>`}
            </a>
            ${p.in_stock === 0
              ? html`<span class="badge badge-out">Sold Out</span>`
              : pct >= 5
                ? html`<span class="badge-discount">-${pct}%</span>`
                : ''}
            ${p.in_stock === 1
              ? html`<button
                  type="button"
                  class="quick-add-btn"
                  data-add-to-cart
                  data-id="${p.id}"
                  data-title="${p.title}"
                  data-price-paise="${p.price_paise}"
                >
                  + Add
                </button>`
              : ''}
          </div>
          <a href="/p/${p.slug}" class="product-body">
            <span class="product-cat">${p.category_name || ''}</span>
            <h2 class="product-title">${p.title}</h2>
            <div class="price-row">
              <span class="price">${formatRupees(p.price_paise)}</span>
              ${hasDiscount ? html`<span class="compare-price">${formatRupees(p.compare_at_paise!)}</span>` : ''}
            </div>
          </a>
        </article>
      `;
    })}
  </div>`;
}

export function renderStorefront(params: {
  categories: CategoryRow[];
  products: ProductRow[];
  activeCategory: string;
  query: string;
}) {
  return html`
    <section class="store-toolbar">
      <div class="search-wrap">
        <svg class="search-icon" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true">
          <circle cx="11" cy="11" r="8"/><path d="m21 21-4.3-4.3"/>
        </svg>
        <input
          class="input search-input"
          type="search"
          name="q"
          value="${params.query}"
          placeholder="Search sarees, jhumkas..."
          hx-get="/products/partial"
          hx-trigger="input changed delay:250ms, search"
          hx-target="#product-grid"
          hx-swap="outerHTML"
          hx-include="#active-category-input"
        />
        <input type="hidden" id="active-category-input" name="category" value="${params.activeCategory}" />
      </div>

      <div class="category-pills">
        <button
          type="button"
          class="pill ${params.activeCategory === 'all' ? 'active' : ''}"
          hx-get="/products/partial?category=all"
          hx-target="#product-grid"
          hx-swap="outerHTML"
          onclick="document.getElementById('active-category-input').value='all';document.querySelectorAll('.pill').forEach(el=>el.classList.remove('active'));this.classList.add('active')"
        >
          All
        </button>
        ${params.categories.map(
          (cat) => html`
            <button
              type="button"
              class="pill ${params.activeCategory === cat.slug ? 'active' : ''}"
              hx-get="/products/partial?category=${cat.slug}"
              hx-target="#product-grid"
              hx-swap="outerHTML"
              onclick="document.getElementById('active-category-input').value='${cat.slug}';document.querySelectorAll('.pill').forEach(el=>el.classList.remove('active'));this.classList.add('active')"
            >
              ${cat.name}
            </button>
          `
        )}
      </div>
    </section>

    ${renderProductGrid(params.products)}
  `;
}

export function renderProductDetail(params: {
  product: ProductRow;
  images: ProductImageRow[];
  reviews: ProductReviewRow[];
  related: ProductRow[];
  whatsappNumber: string;
  shopName: string;
  reviewNotice?: string;
}) {
  const { product, images, reviews, related } = params;
  const galleryKeys = images.length > 0
    ? images.map((i) => i.image_key)
    : product.image_key
      ? [product.image_key]
      : [];

  const hasDiscount = product.compare_at_paise && product.compare_at_paise > product.price_paise;
  const discountPct = hasDiscount
    ? Math.round(((product.compare_at_paise! - product.price_paise) / product.compare_at_paise!) * 100)
    : 0;

  const avgRating = reviews.length > 0
    ? (reviews.reduce((sum, r) => sum + r.rating, 0) / reviews.length).toFixed(1)
    : null;

  const cleanWa = params.whatsappNumber.replace(/\D/g, '');
  const askWaText = encodeURIComponent(
    `Hi *${params.shopName}*, I have a question about *${product.title}* (${formatRupees(product.price_paise)}).`
  );

  return html`
    <div style="padding-top:14px">
      <a href="/" class="btn btn-secondary btn-sm">&larr; Back to Shop</a>
    </div>

    <section class="detail-wrap">
      <div class="gallery-col">
        <div class="detail-img">
          ${galleryKeys.length > 0
            ? html`<img id="main-product-img" src="/images/${encodeURIComponent(galleryKeys[0])}" alt="${product.title}" />`
            : html`<div class="product-placeholder">${product.category_name || 'Product'}</div>`}
        </div>

        ${galleryKeys.length > 1
          ? html`<div class="gallery-thumbs">
              ${galleryKeys.map(
                (key, idx) => html`
                  <button
                    type="button"
                    class="gallery-thumb-btn ${idx === 0 ? 'active' : ''}"
                    onclick="document.getElementById('main-product-img').src='/images/${encodeURIComponent(key)}';document.querySelectorAll('.gallery-thumb-btn').forEach(b=>b.classList.remove('active'));this.classList.add('active')"
                  >
                    <img src="/images/${encodeURIComponent(key)}" alt="${product.title} view ${idx + 1}" />
                  </button>
                `
              )}
            </div>`
          : ''}
      </div>

      <div class="detail-info">
        <div style="display:flex;align-items:center;justify-content:space-between;gap:8px">
          <span class="product-cat">${product.category_name || ''}</span>
          ${avgRating
            ? html`<a href="#reviews" style="font-size:0.84rem;font-weight:700;color:var(--text)">
                <span style="color:#d97706">&#9733;</span> ${avgRating} (${reviews.length})
              </a>`
            : ''}
        </div>

        <h1>${product.title}</h1>

        <div class="price-row" style="gap:10px;align-items:center">
          <span class="price" style="font-size:1.45rem">${formatRupees(product.price_paise)}</span>
          ${hasDiscount
            ? html`<span class="compare-price" style="font-size:0.95rem">${formatRupees(product.compare_at_paise!)}</span>
                <span class="discount-pill">${discountPct}% OFF</span>`
            : ''}
        </div>

        <div class="detail-actions">
          ${product.in_stock === 1
            ? html`<button
                type="button"
                class="btn btn-primary btn-block"
                data-add-to-cart
                data-id="${product.id}"
                data-title="${product.title}"
                data-price-paise="${product.price_paise}"
              >
                Add to Bag &mdash; ${formatRupees(product.price_paise)}
              </button>`
            : html`<button type="button" class="btn btn-secondary btn-block" disabled>Currently Out of Stock</button>`}

          <a
            href="https://wa.me/${cleanWa}?text=${askWaText}"
            target="_blank"
            rel="noopener"
            class="btn btn-secondary btn-block"
          >
            Ask About This Item on WhatsApp
          </a>
        </div>

        <div class="trust-strip">
          <div class="trust-item">
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true">
              <path d="M14 18V6a2 2 0 0 0-2-2H4a2 2 0 0 0-2 2v11a1 1 0 0 0 1 1h2"/><path d="M15 18H9"/><path d="M19 18h2a1 1 0 0 0 1-1v-3.65a1 1 0 0 0-.22-.624l-3.48-4.35A1 1 0 0 0 17.52 8H14"/><circle cx="17" cy="18" r="2"/><circle cx="7" cy="18" r="2"/>
            </svg>
            <span>Fast Local Delivery</span>
          </div>
          <div class="trust-item">
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true">
              <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/>
            </svg>
            <span>UPI &amp; Cash on Delivery</span>
          </div>
        </div>

        <div class="detail-box">
          <h3>Product Details</h3>
          <p class="detail-desc">${product.description || 'Handpicked quality item from our local store. Message us on WhatsApp for fabric, sizing, or live video photos.'}</p>
        </div>
      </div>
    </section>

    <section class="reviews-section" id="reviews">
      <div class="section-head">
        <h2 style="margin:0;font-size:1.15rem">
          Customer Reviews ${avgRating ? `(${avgRating} ★ · ${reviews.length})` : ''}
        </h2>
      </div>

      ${params.reviewNotice ? html`<div class="alert alert-success">${params.reviewNotice}</div>` : ''}

      <div class="reviews-grid">
        <div class="admin-list">
          ${reviews.length === 0
            ? html`<div class="empty-state">No reviews yet. Be the first to review this item!</div>`
            : reviews.map(
                (rev) => html`
                  <article class="review-card">
                    <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:4px">
                      <strong>${rev.reviewer_name}</strong>
                      <span class="review-stars" aria-label="${rev.rating} out of 5 stars">
                        ${'★'.repeat(rev.rating)}${'☆'.repeat(5 - rev.rating)}
                      </span>
                    </div>
                    <p style="margin:0;font-size:0.9rem;color:var(--muted)">${rev.comment}</p>
                  </article>
                `
              )}
        </div>

        <div class="card">
          <h3>Write a Review</h3>
          <form method="post" action="/p/${product.slug}/reviews">
            <div class="form-group">
              <label class="form-label" for="reviewerName">Your Name</label>
              <input class="input" id="reviewerName" name="reviewerName" required placeholder="e.g. Meera" />
            </div>
            <div class="form-group">
              <label class="form-label" for="rating">Rating</label>
              <select class="select" id="rating" name="rating" required>
                <option value="5">5 Stars — Loved it</option>
                <option value="4">4 Stars — Good</option>
                <option value="3">3 Stars — Okay</option>
                <option value="2">2 Stars — Not great</option>
                <option value="1">1 Star — Poor</option>
              </select>
            </div>
            <div class="form-group">
              <label class="form-label" for="comment">Your Review</label>
              <textarea class="textarea" id="comment" name="comment" rows="2" required placeholder="How was the quality, look, or delivery?"></textarea>
            </div>
            <button type="submit" class="btn btn-primary btn-block">Submit Review</button>
          </form>
        </div>
      </div>
    </section>

    ${related.length > 0
      ? html`
          <section class="related-section">
            <h2 style="margin:0 0 12px;font-size:1.15rem">More in ${product.category_name || 'Shop'}</h2>
            ${renderProductGrid(related)}
          </section>
        `
      : ''}
  `;
}

