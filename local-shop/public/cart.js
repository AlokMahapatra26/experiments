(() => {
  const STORAGE_KEY = 'local_shop_cart_v1';

  function loadCart() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      return raw ? JSON.parse(raw) : [];
    } catch {
      return [];
    }
  }

  function saveCart(items) {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(items));
    renderCart();
  }

  function formatRupees(paise) {
    return '₹' + Math.round(paise / 100).toLocaleString('en-IN');
  }

  function addItem(item) {
    const cart = loadCart();
    const existing = cart.find((x) => x.id === item.id);
    if (existing) {
      existing.qty += 1;
    } else {
      cart.push({ ...item, qty: 1 });
    }
    saveCart(cart);
  }

  function updateQty(id, delta) {
    const cart = loadCart()
      .map((x) => (x.id === id ? { ...x, qty: x.qty + delta } : x))
      .filter((x) => x.qty > 0);
    saveCart(cart);
  }

  function renderCart() {
    const cart = loadCart();
    const count = cart.reduce((sum, x) => sum + x.qty, 0);
    const total = cart.reduce((sum, x) => sum + x.pricePaise * x.qty, 0);

    const bar = document.getElementById('cart-bar');
    const barText = document.getElementById('cart-bar-summary');
    const headerCount = document.getElementById('header-cart-count');

    if (headerCount) {
      headerCount.textContent = String(count);
    }

    if (bar && barText) {
      if (count > 0) {
        bar.classList.add('visible');
        barText.textContent = `${count} item${count > 1 ? 's' : ''} • ${formatRupees(total)}`;
      } else {
        bar.classList.remove('visible');
      }
    }

    const listEl = document.getElementById('cart-items-list');
    const totalEl = document.getElementById('cart-modal-total');
    if (!listEl || !totalEl) return;

    if (cart.length === 0) {
      listEl.innerHTML = '<p class="empty-state">Your bag is empty. Add sarees, earrings, or headbands to order.</p>';
      totalEl.textContent = '₹0';
      return;
    }

    listEl.innerHTML = cart
      .map(
        (item) => `
        <div class="cart-item">
          <div>
            <strong>${escapeHtml(item.title)}</strong>
            <div style="font-size:0.85rem;color:var(--muted)">${formatRupees(item.pricePaise)} each</div>
          </div>
          <div class="qty-controls">
            <button type="button" class="btn btn-secondary btn-sm" data-qty-id="${escapeHtml(item.id)}" data-delta="-1">-</button>
            <span>${item.qty}</span>
            <button type="button" class="btn btn-secondary btn-sm" data-qty-id="${escapeHtml(item.id)}" data-delta="1">+</button>
          </div>
        </div>`
      )
      .join('');

    totalEl.textContent = formatRupees(total);
  }

  function escapeHtml(str) {
    return String(str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function openCart() {
    const modal = document.getElementById('cart-modal');
    if (modal) {
      renderCart();
      modal.classList.add('open');
    }
  }

  function closeCart() {
    const modal = document.getElementById('cart-modal');
    if (modal) modal.classList.remove('open');
  }

  document.addEventListener('click', (e) => {
    const addBtn = e.target.closest('[data-add-to-cart]');
    if (addBtn) {
      addItem({
        id: addBtn.dataset.id,
        title: addBtn.dataset.title,
        pricePaise: Number(addBtn.dataset.pricePaise),
      });
      return;
    }

    const qtyBtn = e.target.closest('[data-qty-id]');
    if (qtyBtn) {
      updateQty(qtyBtn.dataset.qtyId, Number(qtyBtn.dataset.delta));
      return;
    }

    if (e.target.closest('#open-cart-btn') || e.target.closest('#header-cart-btn')) {
      openCart();
      return;
    }

    if (e.target.closest('#close-cart-btn') || e.target.id === 'cart-modal') {
      closeCart();
    }
  });

  document.addEventListener('submit', async (e) => {
    if (e.target.id !== 'checkout-form') return;
    e.preventDefault();

    const cart = loadCart();
    if (cart.length === 0) return;

    const form = e.target;
    const submitBtn = form.querySelector('button[type="submit"]');
    const errEl = document.getElementById('checkout-error');
    if (errEl) errEl.style.display = 'none';

    submitBtn.disabled = true;
    submitBtn.textContent = 'Creating order...';

    try {
      const res = await fetch('/api/orders', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          customerName: form.customerName.value.trim(),
          customerPhone: form.customerPhone.value.trim(),
          customerAddress: form.customerAddress.value.trim(),
          items: cart.map((x) => ({ id: x.id, qty: x.qty })),
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Could not place order');
      }

      saveCart([]);
      closeCart();
      window.location.href = data.whatsappUrl;
    } catch (err) {
      if (errEl) {
        errEl.textContent = err.message;
        errEl.style.display = 'block';
      }
    } finally {
      submitBtn.disabled = false;
      submitBtn.textContent = 'Order on WhatsApp';
    }
  });

  document.addEventListener('DOMContentLoaded', renderCart);
})();

