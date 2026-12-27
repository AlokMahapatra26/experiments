import { html } from 'hono/html';
import { formatRupees } from '../lib/format';
import type { CategoryRow, ProductRow } from '../types';

export function renderProductGrid(products: ProductRow[]) {
  if (products.length === 0) {
    return html`<div id="product-grid" class="empty-state" style="margin-top:16px">
      No items match your search right now.
    </div>`;
  }

  return html`<div id="product-grid" class="product-grid">
    ${products.map(
      (p) => html`
        <article class="product-card">
          <a href="/p/${p.slug}" class="product-thumb">
            ${p.image_key
              ? html`<img src="/images/${encodeURIComponent(p.image_key)}" alt="${p.title}" loading="lazy" />`
              : html`<div class="product-placeholder">${p.category_name || 'Item'}</div>`}
            ${p.in_stock === 0 ? html`<span class="badge badge-out">Out of Stock</span>` : ''}
          </a>
          <div class="product-body">
            <span class="product-cat">${p.category_name || ''}</span>
            <a href="/p/${p.slug}">
              <h2 class="product-title">${p.title}</h2>
            </a>
            <div class="price-row">
              <span class="price">${formatRupees(p.price_paise)}</span>
              ${p.compare_at_paise && p.compare_at_paise > p.price_paise
                ? html`<span class="compare-price">${formatRupees(p.compare_at_paise)}</span>`
                : ''}
            </div>
            ${p.in_stock === 1
              ? html`<button
                  type="button"
                  class="btn btn-primary btn-sm btn-block"
                  style="margin-top:8px"
                  data-add-to-cart
                  data-id="${p.id}"
                  data-title="${p.title}"
                  data-price-paise="${p.price_paise}"
                >
                  Add to Bag
                </button>`
              : html`<button type="button" class="btn btn-secondary btn-sm btn-block" style="margin-top:8px" disabled>
                  Sold Out
                </button>`}
          </div>
        </article>
      `
    )}
  </div>`;
}

export function renderStorefront(params: {
  categories: CategoryRow[];
  products: ProductRow[];
  activeCategory: string;
  query: string;
}) {
  return html`
    <section class="filters-bar">
      <div class="search-row">
        <input
          class="input"
          type="search"
          name="q"
          value="${params.query}"
          placeholder="Search sarees, jhumkas, headbands..."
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

export function renderProductDetail(product: ProductRow) {
  return html`
    <div style="padding-top:16px">
      <a href="/" class="btn btn-secondary btn-sm">&larr; Back to Shop</a>
    </div>
    <section class="detail-wrap">
      <div class="detail-img">
        ${product.image_key
          ? html`<img src="/images/${encodeURIComponent(product.image_key)}" alt="${product.title}" />`
          : html`<div class="product-placeholder">${product.category_name || 'Product'}</div>`}
      </div>
      <div class="detail-info">
        <span class="product-cat">${product.category_name || ''}</span>
        <h1>${product.title}</h1>
        <div class="price-row">
          <span class="price" style="font-size:1.35rem">${formatRupees(product.price_paise)}</span>
          ${product.compare_at_paise && product.compare_at_paise > product.price_paise
            ? html`<span class="compare-price">${formatRupees(product.compare_at_paise)}</span>`
            : ''}
        </div>
        <p class="detail-desc">${product.description || 'Handpicked quality item from our local store.'}</p>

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
      </div>
    </section>
  `;
}

