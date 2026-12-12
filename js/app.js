/* ==========================================================================
   Sundari Oorugai — Storefront Controller (Pure Vanilla ES6+ JavaScript)
   Works natively over HTTP/HTTPS or direct file:// without build tools.
   ========================================================================== */

(function () {
  'use strict';

  const STORE = window.SUNDARI_STORE;
  if (!STORE) return;

  const STORAGE_KEYS = {
    cart: 'sundari_cart_v1',
    coupon: 'sundari_coupon_v1',
    wishlist: 'sundari_wishlist_v1',
    reviews: 'sundari_reviews_v1',
    orders: 'sundari_orders_v1'
  };

  /* ------------------------------------------------------------------------
     State & Persistence Helpers
     ------------------------------------------------------------------------ */
  function readStorage(key, fallback) {
    try {
      const raw = localStorage.getItem(key);
      return raw ? JSON.parse(raw) : fallback;
    } catch (_) {
      return fallback;
    }
  }

  function writeStorage(key, value) {
    try {
      localStorage.setItem(key, JSON.stringify(value));
    } catch (_) {
      // Ignore storage quota / private-mode restrictions safely
    }
  }

  const state = {
    cart: readStorage(STORAGE_KEYS.cart, []),
    couponCode: readStorage(STORAGE_KEYS.coupon, ''),
    wishlist: readStorage(STORAGE_KEYS.wishlist, []),
    customReviews: readStorage(STORAGE_KEYS.reviews, []),
    orders: readStorage(STORAGE_KEYS.orders, []),
    filters: {
      category: 'all',
      spice: 'all',
      search: '',
      sort: 'featured'
    },
    selectedVariants: {},
    comboVariantIdx: 0,
    heroJarId: 'garlic-pickle',
    activeIngredientId: 'garlic-pickle',
    activePairingKey: 'curd-rice',
    activeReviewFilter: 'all',
    checkoutStep: 1,
    checkoutDraft: {
      name: '',
      phone: '',
      email: '',
      address: '',
      city: '',
      state: 'Tamil Nadu',
      pincode: '',
      notes: '',
      payment: 'upi'
    }
  };

  // Initialize default variant index (0) per product
  STORE.products.forEach((p) => {
    state.selectedVariants[p.id] = 0;
  });

  /* ------------------------------------------------------------------------
     Utility Helpers
     ------------------------------------------------------------------------ */
  function escapeHtml(str) {
    return String(str ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function formatINR(amount) {
    return '₹' + Number(amount || 0).toLocaleString('en-IN');
  }

  function getProduct(id) {
    return STORE.products.find((p) => p.id === id);
  }

  function getVariant(product, variantIndex) {
    if (!product || !product.variants.length) return null;
    const idx = Math.max(0, Math.min(variantIndex || 0, product.variants.length - 1));
    return { ...product.variants[idx], index: idx };
  }

  function renderSpiceDots(level) {
    const filled = Math.round(level);
    let dots = '';
    for (let i = 1; i <= 5; i += 1) {
      dots += `<span class="spice-dot ${i <= filled ? 'is-hot' : ''}"></span>`;
    }
    return `<span class="spice-dots" aria-hidden="true">${dots}</span>`;
  }

  function showToast(message, tone = 'default') {
    const container = document.getElementById('toast-container');
    if (!container) return;
    const el = document.createElement('div');
    el.className = `toast ${tone === 'success' ? 'toast--success' : tone === 'error' ? 'toast--error' : ''}`;
    el.textContent = message;
    container.appendChild(el);
    setTimeout(() => {
      el.style.opacity = '0';
      el.style.transform = 'translateY(8px)';
      el.style.transition = 'all 0.2s ease';
      setTimeout(() => el.remove(), 220);
    }, 3000);
  }

  /* ------------------------------------------------------------------------
     Pricing & Cart Calculations
     ------------------------------------------------------------------------ */
  function calculateCartTotals(paymentMethod = 'upi') {
    let subtotal = 0;
    let totalItems = 0;

    const lineItems = state.cart
      .map((entry) => {
        const product = getProduct(entry.productId);
        if (!product) return null;
        const variant = getVariant(product, entry.variantIdx);
        const qty = Math.max(1, Number(entry.qty) || 1);
        const lineTotal = variant.price * qty;
        subtotal += lineTotal;
        totalItems += qty;
        return {
          product,
          variant,
          qty,
          lineTotal
        };
      })
      .filter(Boolean);

    let discount = 0;
    let activeCoupon = null;
    const couponDef = STORE.config.coupons[state.couponCode];
    if (couponDef && subtotal >= couponDef.minSubtotal && subtotal > 0) {
      activeCoupon = couponDef;
      discount =
        couponDef.type === 'percent'
          ? Math.round((subtotal * couponDef.value) / 100)
          : Math.min(couponDef.value, subtotal);
    }

    const discountedSubtotal = Math.max(0, subtotal - discount);
    const qualifiesFreeShipping = subtotal >= STORE.config.freeShippingThreshold || subtotal === 0;
    const shipping = subtotal === 0 ? 0 : qualifiesFreeShipping ? 0 : STORE.config.shippingFee;
    const codFee = subtotal > 0 && paymentMethod === 'cod' ? STORE.config.codFee : 0;
    const grandTotal = discountedSubtotal + shipping + codFee;

    return {
      lineItems,
      totalItems,
      subtotal,
      discount,
      activeCoupon,
      qualifiesFreeShipping,
      shipping,
      codFee,
      grandTotal
    };
  }

  /* ------------------------------------------------------------------------
     Cart Mutations
     ------------------------------------------------------------------------ */
  function addToCart(productId, variantIdx = 0, qty = 1, openDrawer = false) {
    const product = getProduct(productId);
    if (!product) return;
    const safeIdx = Math.max(0, Math.min(variantIdx, product.variants.length - 1));
    const existing = state.cart.find(
      (item) => item.productId === productId && item.variantIdx === safeIdx
    );

    if (existing) {
      existing.qty += qty;
    } else {
      state.cart.push({ productId, variantIdx: safeIdx, qty });
    }

    writeStorage(STORAGE_KEYS.cart, state.cart);
    syncCartUI();

    const variant = getVariant(product, safeIdx);
    showToast(`Added ${product.name} (${variant.label}) to bag`, 'success');
    if (openDrawer) {
      openOverlay('cart-drawer');
    }
  }

  function updateCartQty(productId, variantIdx, delta) {
    const idx = state.cart.findIndex(
      (item) => item.productId === productId && item.variantIdx === variantIdx
    );
    if (idx === -1) return;
    const nextQty = state.cart[idx].qty + delta;
    if (nextQty <= 0) {
      state.cart.splice(idx, 1);
    } else {
      state.cart[idx].qty = nextQty;
    }
    writeStorage(STORAGE_KEYS.cart, state.cart);
    syncCartUI();
  }

  function removeCartItem(productId, variantIdx) {
    state.cart = state.cart.filter(
      (item) => !(item.productId === productId && item.variantIdx === variantIdx)
    );
    writeStorage(STORAGE_KEYS.cart, state.cart);
    syncCartUI();
  }

  function applyCoupon(rawCode) {
    const code = String(rawCode || '').trim().toUpperCase();
    if (!code) {
      state.couponCode = '';
      writeStorage(STORAGE_KEYS.coupon, '');
      syncCartUI();
      return;
    }
    const def = STORE.config.coupons[code];
    if (!def) {
      showToast('Invalid promo code. Try OORUGAI10 or FIRSTJAR.', 'error');
      return;
    }
    const { subtotal } = calculateCartTotals();
    if (subtotal < def.minSubtotal) {
      showToast(`${code} requires minimum subtotal of ${formatINR(def.minSubtotal)}.`, 'error');
      return;
    }
    state.couponCode = code;
    writeStorage(STORAGE_KEYS.coupon, code);
    syncCartUI();
    showToast(`Promo ${code} applied!`, 'success');
  }

  /* ------------------------------------------------------------------------
     Wishlist Mutations
     ------------------------------------------------------------------------ */
  function toggleWishlist(productId) {
    const exists = state.wishlist.includes(productId);
    if (exists) {
      state.wishlist = state.wishlist.filter((id) => id !== productId);
      showToast('Removed from saved favorites');
    } else {
      state.wishlist.push(productId);
      const prod = getProduct(productId);
      showToast(`Saved ${prod ? prod.name : 'pickle'} to favorites`, 'success');
    }
    writeStorage(STORAGE_KEYS.wishlist, state.wishlist);
    updateWishlistBadge();
    renderCatalog();
    if (document.getElementById('wishlist-modal').classList.contains('is-open')) {
      renderWishlistModal();
    }
  }

  function updateWishlistBadge() {
    const el = document.getElementById('wishlist-count');
    if (el) el.textContent = String(state.wishlist.length);
  }

  /* ------------------------------------------------------------------------
     Catalog Rendering & Filtering
     ------------------------------------------------------------------------ */
  function getCatalogProducts() {
    return STORE.products.filter((p) => !p.isCombo);
  }

  function getFilteredProducts() {
    const { category, spice, search, sort } = state.filters;
    const query = search.trim().toLowerCase();

    const filtered = getCatalogProducts().filter((product) => {
      if (category !== 'all' && product.category !== category) return false;
      if (spice !== 'all' && product.spiceCategory !== spice) return false;
      if (query) {
        const haystack = [
          product.name,
          product.tamilName,
          product.shortDesc,
          product.spiceLabel,
          ...product.ingredients,
          ...product.pairings,
          ...product.variants.map((v) => v.label)
        ]
          .join(' ')
          .toLowerCase();
        if (!haystack.includes(query)) return false;
      }
      return true;
    });

    const sorted = [...filtered];
    if (sort === 'price-asc') {
      sorted.sort((a, b) => a.variants[0].price - b.variants[0].price);
    } else if (sort === 'price-desc') {
      sorted.sort((a, b) => b.variants[0].price - a.variants[0].price);
    } else if (sort === 'weight-desc') {
      sorted.sort((a, b) => b.variants[0].weightGrams - a.variants[0].weightGrams);
    }
    return sorted;
  }

  function renderCatalog() {
    const grid = document.getElementById('product-grid');
    const countLabel = document.getElementById('catalog-count-label');
    if (!grid) return;

    const totalCount = getCatalogProducts().length;
    const items = getFilteredProducts();
    if (countLabel) {
      countLabel.textContent = `Showing ${items.length} of ${totalCount} products`;
    }

    if (!items.length) {
      grid.innerHTML = `
        <div class="empty-state" style="grid-column: 1 / -1; background: var(--bg-surface); border: 1px solid var(--border); border-radius: var(--radius-lg);">
          <h3 style="font-size: 1.35rem; margin-bottom: 0.4rem;">No pickles matched your filter</h3>
          <p style="margin-bottom: 1rem;">Try clearing your search term or resetting spice/category filters.</p>
          <button type="button" class="btn btn-primary btn-sm" id="reset-catalog-filters-btn">Show All Pickles</button>
        </div>
      `;
      return;
    }

    grid.innerHTML = items
      .map((product) => {
        const activeVarIdx = state.selectedVariants[product.id] || 0;
        const variant = getVariant(product, activeVarIdx);
        const savingsPct = Math.round(((variant.mrp - variant.price) / variant.mrp) * 100);
        const isSaved = state.wishlist.includes(product.id);
        const badgeClass =
          product.badgeTone === 'accent'
            ? 'tag-badge tag-badge--accent'
            : product.badgeTone === 'gold'
            ? 'tag-badge tag-badge--gold'
            : 'tag-badge';

        const variantPillsHtml = product.variants
          .map(
            (v, idx) => `
              <button
                type="button"
                class="variant-pill ${idx === activeVarIdx ? 'is-active' : ''}"
                data-action="select-variant"
                data-id="${escapeHtml(product.id)}"
                data-variant-idx="${idx}"
              >${escapeHtml(v.label)}</button>
            `
          )
          .join('');

        return `
          <article class="product-card" data-product-card="${escapeHtml(product.id)}">
            <div class="product-card__media">
              <img src="${escapeHtml(product.image)}" alt="Sundari Oorugai ${escapeHtml(product.name)}" loading="lazy" />
              <div class="product-card__top-badges">
                <span class="${badgeClass}">${escapeHtml(product.badge)}</span>
                <button
                  type="button"
                  class="wishlist-btn ${isSaved ? 'is-saved' : ''}"
                  data-action="toggle-wishlist"
                  data-id="${escapeHtml(product.id)}"
                  aria-label="${isSaved ? 'Remove from favorites' : 'Save to favorites'}"
                >
                  <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M19 14c1.49-1.46 3-3.21 3-5.5A5.5 5.5 0 0 0 16.5 3c-1.76 0-3 .5-4.5 2-1.5-1.5-2.74-2-4.5-2A5.5 5.5 0 0 0 2 8.5c0 2.3 1.5 4.05 3 5.5l7 7Z"/></svg>
                </button>
              </div>
            </div>

            <div class="product-card__body">
              <div class="product-card__meta">
                <span style="display: inline-flex; align-items: center; gap: 0.35rem;">
                  <span class="veg-mark" aria-hidden="true"></span>
                  ${escapeHtml(product.tamilName)}
                </span>
                <span class="spice-meter" title="${escapeHtml(product.spiceLabel)}">
                  ${renderSpiceDots(product.spiceLevel)}
                  <span>${escapeHtml(product.spiceLabel)}</span>
                </span>
              </div>

              <h3 class="product-card__title">
                <a href="#shop" data-action="quick-view" data-id="${escapeHtml(product.id)}">${escapeHtml(product.name)}</a>
              </h3>
              <p class="product-card__subtitle">${escapeHtml(product.shortDesc)}</p>

              <div class="variant-pills" role="group" aria-label="Select jar weight for ${escapeHtml(product.name)}">
                ${variantPillsHtml}
              </div>

              <div class="product-card__pricing">
                <span class="price-current">${formatINR(variant.price)}</span>
                <span class="price-mrp">${formatINR(variant.mrp)}</span>
                <span class="price-save">${savingsPct}% OFF</span>
              </div>

              <div class="product-card__actions">
                <button
                  type="button"
                  class="btn btn-outline btn-sm"
                  data-action="quick-view"
                  data-id="${escapeHtml(product.id)}"
                >Quick View</button>
                <button
                  type="button"
                  class="btn btn-primary btn-sm"
                  data-action="add-to-cart"
                  data-id="${escapeHtml(product.id)}"
                >Add to Bag</button>
              </div>
            </div>
          </article>
        `;
      })
      .join('');
  }

  /* ------------------------------------------------------------------------
     Ingredients Explorer & Meal Pairings
     ------------------------------------------------------------------------ */
  function renderIngredientsPanel(productId) {
    const container = document.getElementById('ingredient-detail');
    const product = getProduct(productId);
    if (!container || !product) return;

    state.activeIngredientId = productId;
    document.querySelectorAll('[data-ingredient-id]').forEach((btn) => {
      const active = btn.dataset.ingredientId === productId;
      btn.classList.toggle('is-active', active);
      btn.setAttribute('aria-selected', String(active));
    });

    const variant = product.variants[0];
    const chipsHtml = product.ingredients
      .map((ing) => `<span class="ingredient-chip">${escapeHtml(ing)}</span>`)
      .join('');
    const nutritionHtml = product.nutrition
      .map(
        (n) => `
        <div class="nutrition-box">
          <strong>${escapeHtml(n.value)}</strong>
          <span>${escapeHtml(n.label)}</span>
        </div>`
      )
      .join('');

    container.innerHTML = `
      <div class="ingredient-photo">
        <img src="${escapeHtml(product.image)}" alt="Sundari Oorugai ${escapeHtml(product.name)}" loading="lazy" />
      </div>
      <div>
        <div style="display: flex; align-items: center; gap: 0.6rem; margin-bottom: 0.4rem;">
          <span class="veg-mark" aria-hidden="true"></span>
          <span style="font-size: 0.8rem; font-weight: 700; color: var(--brand-primary); text-transform: uppercase; letter-spacing: 0.08em;">
            ${escapeHtml(product.tamilName)} • ${escapeHtml(variant.label)}
          </span>
        </div>
        <h3 style="font-size: 1.75rem; margin-bottom: 0.5rem;">${escapeHtml(product.name)} Ingredients</h3>
        <p style="color: var(--text-secondary); font-size: 0.94rem;">${escapeHtml(product.tastingNotes)}</p>

        <div class="ingredient-chips">${chipsHtml}</div>

        <p style="font-size: 0.85rem; color: var(--text-secondary); margin-bottom: 1rem;">
          <strong>Storage &amp; Care:</strong> ${escapeHtml(product.storage)}
        </p>

        <div class="nutrition-grid">${nutritionHtml}</div>
      </div>
    `;
  }

  function renderPairingSpotlight(key) {
    const container = document.getElementById('pairing-display');
    const pairing = STORE.mealPairings[key];
    if (!container || !pairing) return;

    const product = getProduct(pairing.recommendedId);
    if (!product) return;
    const variant = product.variants[0];

    state.activePairingKey = key;
    document.querySelectorAll('[data-pairing]').forEach((btn) => {
      btn.classList.toggle('is-active', btn.dataset.pairing === key);
    });

    container.innerHTML = `
      <div class="pairing-card__img">
        <img src="${escapeHtml(product.image)}" alt="${escapeHtml(product.name)}" loading="lazy" />
      </div>
      <div>
        <span class="eyebrow" style="color: var(--gold-light);">${escapeHtml(pairing.dishTitle)}</span>
        <h3>${escapeHtml(pairing.headline)}</h3>
        <p>${escapeHtml(pairing.description)}</p>
        <p style="font-size: 0.85rem; color: #D9AC54; margin-bottom: 1.35rem;">${escapeHtml(pairing.altMatch)}</p>
        <div style="display: flex; flex-wrap: wrap; gap: 0.75rem;">
          <button type="button" class="btn btn-gold" data-action="add-pairing-jar" data-id="${escapeHtml(product.id)}">
            Add ${escapeHtml(product.name)} (${escapeHtml(variant.label)}) — ${formatINR(variant.price)}
          </button>
          <button type="button" class="btn btn-outline" style="color: #FAF6EE; border-color: rgba(255,255,255,0.35);" data-action="quick-view" data-id="${escapeHtml(product.id)}">
            Inspect Jar Details
          </button>
        </div>
      </div>
    `;
  }

  /* ------------------------------------------------------------------------
     Reviews Rendering
     ------------------------------------------------------------------------ */
  function renderReviews() {
    const grid = document.getElementById('reviews-grid');
    if (!grid) return;

    const allReviews = [...state.customReviews, ...STORE.initialReviews];
    const filtered =
      state.activeReviewFilter === 'all'
        ? allReviews
        : allReviews.filter((r) => r.jar === state.activeReviewFilter);

    if (!filtered.length) {
      grid.innerHTML = `<div class="empty-state" style="grid-column: 1/-1;">No reviews for this jar yet — be the first to write one!</div>`;
      return;
    }

    grid.innerHTML = filtered
      .map((r) => {
        const stars = '★'.repeat(r.rating) + '☆'.repeat(5 - r.rating);
        return `
          <article class="review-card">
            <div class="review-card__stars" aria-label="${r.rating} out of 5 stars">${stars}</div>
            <p class="review-card__quote">“${escapeHtml(r.quote)}”</p>
            <div class="review-card__author">
              <span>${escapeHtml(r.author)}${r.city ? ` • ${escapeHtml(r.city)}` : ''}</span>
              <span class="review-card__jar">${escapeHtml(r.jar)}</span>
            </div>
          </article>
        `;
      })
      .join('');
  }

  /* ------------------------------------------------------------------------
     Cart Drawer UI Synchronization
     ------------------------------------------------------------------------ */
  function syncCartUI() {
    const totals = calculateCartTotals();

    const badge = document.getElementById('cart-count');
    const drawerBadge = document.getElementById('drawer-cart-count');
    const headerTotal = document.getElementById('header-cart-total');
    if (badge) badge.textContent = String(totals.totalItems);
    if (drawerBadge) drawerBadge.textContent = String(totals.totalItems);
    if (headerTotal) headerTotal.textContent = formatINR(totals.grandTotal);

    // Free shipping bar
    const progressText = document.getElementById('shipping-progress-text');
    const progressFill = document.getElementById('shipping-progress-fill');
    const threshold = STORE.config.freeShippingThreshold;
    const pct = Math.min(100, Math.round((totals.subtotal / threshold) * 100));

    if (progressFill) progressFill.style.width = `${pct}%`;
    if (progressText) {
      if (totals.subtotal === 0) {
        progressText.innerHTML = `Add <strong>${formatINR(threshold)}</strong> to unlock <strong>FREE</strong> pan-India delivery`;
      } else if (totals.qualifiesFreeShipping) {
        progressText.innerHTML = `You unlocked <strong>FREE Pan-India Delivery!</strong>`;
      } else {
        const remaining = threshold - totals.subtotal;
        progressText.innerHTML = `Add <strong>${formatINR(remaining)}</strong> more for <strong>FREE</strong> shipping`;
      }
    }

    // Cart items
    const container = document.getElementById('cart-items-container');
    const upsellContainer = document.getElementById('cart-upsell-container');
    const footerEl = document.getElementById('cart-drawer-footer');

    if (container) {
      if (!totals.lineItems.length) {
        container.innerHTML = `
          <div class="empty-state">
            <p style="font-size: 1.05rem; font-weight: 700; color: var(--text-main); margin-bottom: 0.35rem;">Your pantry bag is empty</p>
            <p style="font-size: 0.86rem; margin-bottom: 1.15rem;">Explore our Garlic (150 g), Lemon (150 g), Citron (200 g), or Trio Combo.</p>
            <button type="button" class="btn btn-primary btn-sm" id="empty-cart-add-trio">Add Trio Combo (₹495)</button>
          </div>
        `;
      } else {
        container.innerHTML = totals.lineItems
          .map(({ product, variant, qty, lineTotal }) => {
            const thumb = `<img class="cart-item__img" src="${escapeHtml(product.image)}" alt="${escapeHtml(product.name)}" />`;

            return `
              <div class="cart-item">
                ${thumb}
                <div class="cart-item__info">
                  <div class="cart-item__title">${escapeHtml(product.name)}</div>
                  <div class="cart-item__variant">${escapeHtml(variant.label)} • ${formatINR(variant.price)} each</div>
                  <div class="qty-stepper" aria-label="Quantity for ${escapeHtml(product.name)}">
                    <button type="button" data-cart-dec="${escapeHtml(product.id)}" data-vidx="${variant.index}" aria-label="Decrease quantity">−</button>
                    <span>${qty}</span>
                    <button type="button" data-cart-inc="${escapeHtml(product.id)}" data-vidx="${variant.index}" aria-label="Increase quantity">+</button>
                  </div>
                </div>
                <div class="cart-item__right">
                  <strong>${formatINR(lineTotal)}</strong>
                  <button type="button" class="cart-remove" data-cart-remove="${escapeHtml(product.id)}" data-vidx="${variant.index}">Remove</button>
                </div>
              </div>
            `;
          })
          .join('');
      }
    }

    // Smart upsell if cart has 1-2 single jars
    if (upsellContainer) {
      const hasCombo = totals.lineItems.some((l) => l.product.id === 'heritage-trio');
      const missingJar = STORE.products.find(
        (p) => !p.isCombo && !totals.lineItems.some((l) => l.product.id === p.id)
      );
      if (totals.lineItems.length > 0 && !hasCombo && missingJar) {
        const v = missingJar.variants[0];
        upsellContainer.innerHTML = `
          <div style="margin-top: 1rem; padding: 0.85rem; border-radius: var(--radius-md); background: var(--bg-page); border: 1px dashed var(--gold);">
            <div style="font-size: 0.76rem; font-weight: 700; color: var(--gold); text-transform: uppercase; letter-spacing: 0.06em; margin-bottom: 0.45rem;">Complete Your Pantry Shelf</div>
            <div style="display: flex; align-items: center; gap: 0.75rem;">
              <img src="${escapeHtml(missingJar.image)}" alt="${escapeHtml(missingJar.name)}" style="width: 44px; height: 44px; border-radius: 6px; object-fit: cover;" />
              <div style="flex: 1; min-width: 0;">
                <div style="font-weight: 700; font-size: 0.84rem;">${escapeHtml(missingJar.name)} (${escapeHtml(v.label)})</div>
                <div style="font-size: 0.78rem; color: var(--text-muted);">${formatINR(v.price)}</div>
              </div>
              <button type="button" class="btn btn-outline btn-sm" data-action="quick-add-single" data-id="${escapeHtml(missingJar.id)}">+ Add</button>
            </div>
          </div>
        `;
      } else {
        upsellContainer.innerHTML = '';
      }
    }

    // Footer breakdown
    if (footerEl) {
      footerEl.style.display = totals.lineItems.length ? 'block' : 'none';
    }
    const subtotalEl = document.getElementById('cart-subtotal');
    const discountRow = document.getElementById('cart-discount-row');
    const discountEl = document.getElementById('cart-discount');
    const shippingEl = document.getElementById('cart-shipping');
    const grandTotalEl = document.getElementById('cart-grand-total');
    const couponBadge = document.getElementById('applied-coupon-badge');

    if (subtotalEl) subtotalEl.textContent = formatINR(totals.subtotal);
    if (discountRow && discountEl) {
      if (totals.discount > 0 && totals.activeCoupon) {
        discountRow.style.display = 'flex';
        discountEl.textContent = `-${formatINR(totals.discount)}`;
      } else {
        discountRow.style.display = 'none';
      }
    }
    if (shippingEl) {
      shippingEl.textContent = totals.shipping === 0 ? 'FREE' : formatINR(totals.shipping);
      shippingEl.style.color = totals.shipping === 0 ? 'var(--leaf)' : 'inherit';
    }
    if (grandTotalEl) grandTotalEl.textContent = formatINR(totals.grandTotal);

    if (couponBadge) {
      if (totals.activeCoupon) {
        couponBadge.innerHTML = `
          <span style="display: inline-flex; align-items: center; gap: 0.45rem; background: var(--leaf-soft); color: var(--leaf); padding: 0.25rem 0.65rem; border-radius: 999px; font-weight: 700;">
            ${escapeHtml(totals.activeCoupon.code)} (${escapeHtml(totals.activeCoupon.label)})
            <button type="button" id="remove-coupon-btn" style="border: 0; background: transparent; color: inherit; font-weight: 800; padding: 0 2px;" aria-label="Remove coupon">&times;</button>
          </span>
        `;
      } else {
        couponBadge.innerHTML = '';
      }
    }
  }

  /* ------------------------------------------------------------------------
     Modals & Drawers Management
     ------------------------------------------------------------------------ */
  function closeAllOverlays() {
    document.getElementById('overlay-backdrop')?.classList.remove('is-open');
    document.querySelectorAll('.drawer, .modal').forEach((el) => {
      el.classList.remove('is-open');
      el.setAttribute('aria-hidden', 'true');
    });
    document.body.classList.remove('modal-open');
  }

  function openOverlay(id) {
    closeAllOverlays();
    const target = document.getElementById(id);
    const backdrop = document.getElementById('overlay-backdrop');
    if (!target || !backdrop) return;
    backdrop.classList.add('is-open');
    target.classList.add('is-open');
    target.setAttribute('aria-hidden', 'false');
    document.body.classList.add('modal-open');
  }

  /* ------------------------------------------------------------------------
     Quick View Modal
     ------------------------------------------------------------------------ */
  function openQuickView(productId) {
    const product = getProduct(productId);
    const body = document.getElementById('quickview-body');
    const titleEl = document.getElementById('qv-title');
    if (!product || !body) return;

    let selectedIdx = state.selectedVariants[product.id] || 0;
    let qty = 1;
    let activeTab = 'tasting';

    if (titleEl) titleEl.textContent = `${product.name} (${product.tamilName})`;

    function renderQuickViewBody() {
      const variant = getVariant(product, selectedIdx);
      const tabContent =
        activeTab === 'tasting'
          ? `<p>${escapeHtml(product.tastingNotes)}</p><p style="margin-top: 0.6rem;"><strong>Best with:</strong> ${escapeHtml(product.pairings.join(', '))}</p>`
          : activeTab === 'ingredients'
          ? `<div class="ingredient-chips" style="margin: 0;">${product.ingredients.map((i) => `<span class="ingredient-chip">${escapeHtml(i)}</span>`).join('')}</div>`
          : `<p>${escapeHtml(product.storage)}</p>`;

      body.innerHTML = `
        <div class="qv-grid">
          <div class="qv-media">
            <img src="${escapeHtml(product.image)}" alt="${escapeHtml(product.name)}" />
          </div>
          <div>
            <div style="display: flex; align-items: center; gap: 0.6rem; margin-bottom: 0.45rem;">
              <span class="veg-mark" aria-hidden="true"></span>
              <span style="font-size: 0.8rem; font-weight: 700; color: var(--brand-primary);">${escapeHtml(product.categoryLabel)} • ${escapeHtml(product.spiceLabel)}</span>
            </div>
            <h3 style="font-size: 1.75rem; margin-bottom: 0.4rem;">${escapeHtml(product.name)}</h3>
            <p style="font-size: 0.92rem; color: var(--text-secondary); margin-bottom: 1rem;">${escapeHtml(product.shortDesc)}</p>

            <div style="font-size: 0.78rem; font-weight: 700; color: var(--text-muted); margin-bottom: 0.35rem;">SELECT PACK SIZE</div>
            <div class="variant-pills">
              ${product.variants
                .map(
                  (v, idx) => `
                  <button type="button" class="variant-pill ${idx === selectedIdx ? 'is-active' : ''}" data-qv-var="${idx}">
                    ${escapeHtml(v.label)} — ${formatINR(v.price)}
                  </button>`
                )
                .join('')}
            </div>

            <div class="product-card__pricing" style="margin-bottom: 1rem;">
              <span class="price-current" style="font-size: 1.65rem;">${formatINR(variant.price * qty)}</span>
              <span class="price-mrp">${formatINR(variant.mrp * qty)}</span>
              <span class="price-save">Save ${formatINR((variant.mrp - variant.price) * qty)}</span>
            </div>

            <div style="display: flex; align-items: center; gap: 0.75rem; margin-bottom: 1rem;">
              <div class="qty-stepper">
                <button type="button" id="qv-qty-dec" aria-label="Decrease quantity">−</button>
                <span>${qty}</span>
                <button type="button" id="qv-qty-inc" aria-label="Increase quantity">+</button>
              </div>
              <button type="button" class="btn btn-primary" id="qv-add-btn" style="flex: 1;">
                Add to Bag — ${formatINR(variant.price * qty)}
              </button>
            </div>

            <div class="qv-tabs" role="tablist">
              <button type="button" class="filter-pill ${activeTab === 'tasting' ? 'is-active' : ''}" data-qv-tab="tasting">Tasting Notes</button>
              <button type="button" class="filter-pill ${activeTab === 'ingredients' ? 'is-active' : ''}" data-qv-tab="ingredients">Ingredients</button>
              <button type="button" class="filter-pill ${activeTab === 'storage' ? 'is-active' : ''}" data-qv-tab="storage">Shelf Life</button>
            </div>
            <div class="qv-tab-content">${tabContent}</div>
          </div>
        </div>
      `;

      body.querySelectorAll('[data-qv-var]').forEach((btn) => {
        btn.addEventListener('click', () => {
          selectedIdx = Number(btn.dataset.qvVar);
          state.selectedVariants[product.id] = selectedIdx;
          renderCatalog();
          renderQuickViewBody();
        });
      });

      body.querySelectorAll('[data-qv-tab]').forEach((btn) => {
        btn.addEventListener('click', () => {
          activeTab = btn.dataset.qvTab;
          renderQuickViewBody();
        });
      });

      body.querySelector('#qv-qty-dec')?.addEventListener('click', () => {
        qty = Math.max(1, qty - 1);
        renderQuickViewBody();
      });

      body.querySelector('#qv-qty-inc')?.addEventListener('click', () => {
        qty += 1;
        renderQuickViewBody();
      });

      body.querySelector('#qv-add-btn')?.addEventListener('click', () => {
        addToCart(product.id, selectedIdx, qty, true);
      });
    }

    renderQuickViewBody();
    openOverlay('quickview-modal');
  }

  /* ------------------------------------------------------------------------
     Search Modal & Wishlist Modal
     ------------------------------------------------------------------------ */
  function renderSearchResults(query) {
    const resultsEl = document.getElementById('modal-search-results');
    if (!resultsEl) return;
    const q = String(query || '').trim().toLowerCase();

    const matches = STORE.products.filter((p) => {
      if (!q) return true;
      return [p.name, p.tamilName, p.shortDesc, ...p.ingredients, ...p.pairings]
        .join(' ')
        .toLowerCase()
        .includes(q);
    });

    if (!matches.length) {
      resultsEl.innerHTML = `<div class="empty-state">No pickles matched “${escapeHtml(query)}”. Try Garlic, Lemon, Citron, or Trio.</div>`;
      return;
    }

    resultsEl.innerHTML = matches
      .map((p) => {
        const v = p.variants[0];
        return `
          <div style="display: flex; align-items: center; gap: 0.85rem; padding: 0.75rem; border: 1px solid var(--border); border-radius: var(--radius-md); background: var(--bg-page);">
            <img src="${escapeHtml(p.image)}" alt="${escapeHtml(p.name)}" style="width: 56px; height: 56px; border-radius: 8px; object-fit: cover;" />
            <div style="flex: 1; min-width: 0;">
              <div style="font-weight: 700;">${escapeHtml(p.name)} <span style="font-weight: 500; color: var(--text-muted);">(${escapeHtml(v.label)})</span></div>
              <div style="font-size: 0.8rem; color: var(--text-secondary);">${escapeHtml(p.shortDesc)}</div>
            </div>
            <div style="display: flex; align-items: center; gap: 0.5rem;">
              <strong>${formatINR(v.price)}</strong>
              <button type="button" class="btn btn-primary btn-sm" data-search-add="${escapeHtml(p.id)}">+ Add</button>
            </div>
          </div>
        `;
      })
      .join('');

    resultsEl.querySelectorAll('[data-search-add]').forEach((btn) => {
      btn.addEventListener('click', () => {
        addToCart(btn.dataset.searchAdd, 0, 1, false);
      });
    });
  }

  function renderWishlistModal() {
    const body = document.getElementById('wishlist-modal-body');
    if (!body) return;
    if (!state.wishlist.length) {
      body.innerHTML = `
        <div class="empty-state">
          <p style="font-weight: 700; color: var(--text-main); margin-bottom: 0.35rem;">No saved favorites yet</p>
          <p style="font-size: 0.86rem;">Tap the heart icon on any pickle jar to save it here for later.</p>
        </div>
      `;
      return;
    }

    body.innerHTML = state.wishlist
      .map((id) => {
        const p = getProduct(id);
        if (!p) return '';
        const v = p.variants[0];
        return `
          <div style="display: flex; align-items: center; gap: 0.85rem; padding: 0.8rem 0; border-bottom: 1px solid var(--border);">
            <img src="${escapeHtml(p.image)}" alt="${escapeHtml(p.name)}" style="width: 58px; height: 58px; border-radius: 8px; object-fit: cover;" />
            <div style="flex: 1;">
              <div style="font-weight: 700;">${escapeHtml(p.name)}</div>
              <div style="font-size: 0.82rem; color: var(--text-muted);">${escapeHtml(v.label)} • ${formatINR(v.price)}</div>
            </div>
            <div style="display: flex; gap: 0.45rem;">
              <button type="button" class="btn btn-primary btn-sm" data-wl-add="${escapeHtml(p.id)}">Add to Bag</button>
              <button type="button" class="btn btn-ghost btn-sm" data-wl-remove="${escapeHtml(p.id)}">Remove</button>
            </div>
          </div>
        `;
      })
      .join('');

    body.querySelectorAll('[data-wl-add]').forEach((btn) => {
      btn.addEventListener('click', () => addToCart(btn.dataset.wlAdd, 0, 1, true));
    });
    body.querySelectorAll('[data-wl-remove]').forEach((btn) => {
      btn.addEventListener('click', () => toggleWishlist(btn.dataset.wlRemove));
    });
  }

  /* ------------------------------------------------------------------------
     WhatsApp Order Formatter & Preview
     ------------------------------------------------------------------------ */
  function buildWhatsAppOrderText(customerInfo = null, orderId = null) {
    const totals = calculateCartTotals(customerInfo?.payment || 'upi');
    const lines = [];
    lines.push('Namaste Sundari Oorugai! I would like to place an order:');
    if (orderId) lines.push(`Order Ref: ${orderId}`);
    lines.push('');
    totals.lineItems.forEach(({ product, variant, qty, lineTotal }, idx) => {
      lines.push(`${idx + 1}. ${product.name} (${variant.label}) x ${qty} = ${formatINR(lineTotal)}`);
    });
    lines.push('');
    lines.push(`Subtotal: ${formatINR(totals.subtotal)}`);
    if (totals.discount > 0 && totals.activeCoupon) {
      lines.push(`Discount (${totals.activeCoupon.code}): -${formatINR(totals.discount)}`);
    }
    lines.push(`Shipping: ${totals.shipping === 0 ? 'FREE' : formatINR(totals.shipping)}`);
    if (totals.codFee > 0) lines.push(`COD Fee: ${formatINR(totals.codFee)}`);
    lines.push(`Total Payable: ${formatINR(totals.grandTotal)}`);

    if (customerInfo) {
      lines.push('');
      lines.push('Delivery Details:');
      lines.push(`${customerInfo.name} | ${customerInfo.phone}`);
      lines.push(`${customerInfo.address}, ${customerInfo.city}, ${customerInfo.state} - ${customerInfo.pincode}`);
      if (customerInfo.notes) lines.push(`Note: ${customerInfo.notes}`);
    }
    return lines.join('\n');
  }

  function openWhatsAppSummaryModal(customText) {
    const body = document.getElementById('whatsapp-modal-body');
    if (!body) return;

    const text = customText || buildWhatsAppOrderText();
    const waUrl = `https://wa.me/${STORE.config.whatsappNumber}?text=${encodeURIComponent(text)}`;

    body.innerHTML = `
      <p style="font-size: 0.88rem; color: var(--text-secondary); margin-bottom: 0.85rem;">
        Review your formatted order message below. Click <strong>Open WhatsApp</strong> to send it directly to our kitchen desk, or copy the summary.
      </p>
      <pre style="background: var(--bg-page); border: 1px solid var(--border); border-radius: var(--radius-sm); padding: 0.9rem; font-family: var(--font-sans); font-size: 0.82rem; white-space: pre-wrap; margin: 0 0 1rem; max-height: 260px; overflow-y: auto;">${escapeHtml(text)}</pre>
      <div style="display: flex; flex-wrap: wrap; gap: 0.65rem;">
        <a href="${escapeHtml(waUrl)}" target="_blank" rel="noopener noreferrer" class="btn btn-whatsapp" style="flex: 1;">
          Open WhatsApp Chat
        </a>
        <button type="button" class="btn btn-outline" id="copy-wa-text-btn">Copy Summary</button>
      </div>
    `;

    body.querySelector('#copy-wa-text-btn')?.addEventListener('click', () => {
      if (navigator.clipboard?.writeText) {
        navigator.clipboard.writeText(text).then(() => showToast('Order summary copied!', 'success'));
      } else {
        showToast('Summary ready to copy above');
      }
    });

    openOverlay('whatsapp-modal');
  }

  /* ------------------------------------------------------------------------
     2-Step Demo Checkout & Printable Receipt
     ------------------------------------------------------------------------ */
  function openCheckoutModal() {
    const totals = calculateCartTotals();
    if (!totals.lineItems.length) {
      showToast('Please add at least one pickle jar first.', 'error');
      return;
    }
    state.checkoutStep = 1;
    renderCheckoutModal();
    openOverlay('checkout-modal');
  }

  function renderCheckoutModal(completedOrder = null) {
    const body = document.getElementById('checkout-modal-body');
    if (!body) return;

    if (completedOrder) {
      body.innerHTML = `
        <div class="order-success-box">
          <div class="order-success-icon" aria-hidden="true">
            <svg width="30" height="30" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><path d="M20 6 9 17l-5-5"/></svg>
          </div>
          <h3 style="font-size: 1.7rem; margin-bottom: 0.35rem;">Order Placed Successfully!</h3>
          <p style="color: var(--text-secondary); font-size: 0.92rem;">
            Thank you, <strong>${escapeHtml(completedOrder.customer.name)}</strong>. Your fresh jars are scheduled for dispatch within 24 hours.
          </p>

          <div class="receipt-card">
            <div style="display: flex; justify-content: space-between; margin-bottom: 0.65rem; border-bottom: 1px solid var(--border); padding-bottom: 0.5rem;">
              <strong>Order ID: ${escapeHtml(completedOrder.id)}</strong>
              <span>${escapeHtml(completedOrder.date)}</span>
            </div>
            <div style="display: grid; gap: 0.35rem; margin-bottom: 0.75rem;">
              ${completedOrder.items
                .map(
                  (it) => `
                  <div style="display: flex; justify-content: space-between;">
                    <span>${escapeHtml(it.name)} (${escapeHtml(it.variantLabel)}) × ${it.qty}</span>
                    <strong>${formatINR(it.lineTotal)}</strong>
                  </div>`
                )
                .join('')}
            </div>
            <div style="border-top: 1px solid var(--border); padding-top: 0.55rem; display: grid; gap: 0.25rem;">
              <div style="display: flex; justify-content: space-between;"><span>Payment Mode</span><span>${escapeHtml(completedOrder.paymentLabel)}</span></div>
              <div style="display: flex; justify-content: space-between;"><span>Shipping</span><span>${completedOrder.shipping === 0 ? 'FREE' : formatINR(completedOrder.shipping)}</span></div>
              ${completedOrder.discount > 0 ? `<div style="display: flex; justify-content: space-between; color: var(--leaf);"><span>Discount</span><span>-${formatINR(completedOrder.discount)}</span></div>` : ''}
              <div style="display: flex; justify-content: space-between; font-size: 1rem; font-weight: 800; margin-top: 0.25rem;">
                <span>Total Paid / Payable</span>
                <span>${formatINR(completedOrder.grandTotal)}</span>
              </div>
            </div>
            <div style="margin-top: 0.75rem; font-size: 0.8rem; color: var(--text-muted);">
              Deliver to: ${escapeHtml(completedOrder.customer.address)}, ${escapeHtml(completedOrder.customer.city)}, ${escapeHtml(completedOrder.customer.state)} - ${escapeHtml(completedOrder.customer.pincode)} • Ph: ${escapeHtml(completedOrder.customer.phone)}
            </div>
          </div>

          <div class="no-print" style="display: flex; flex-wrap: wrap; justify-content: center; gap: 0.65rem;">
            <button type="button" class="btn btn-outline" id="print-receipt-btn">Print / Save Receipt</button>
            <a href="https://wa.me/${STORE.config.whatsappNumber}?text=${encodeURIComponent(completedOrder.whatsappText)}" target="_blank" rel="noopener noreferrer" class="btn btn-whatsapp">Send Order Copy via WhatsApp</a>
            <button type="button" class="btn btn-primary" data-close-overlays>Continue Shopping</button>
          </div>
        </div>
      `;

      body.querySelector('#print-receipt-btn')?.addEventListener('click', () => window.print());
      return;
    }

    const totals = calculateCartTotals(state.checkoutDraft.payment);
    const d = state.checkoutDraft;

    const stepsHtml = `
      <div class="checkout-steps">
        <div class="checkout-step ${state.checkoutStep === 1 ? 'is-active' : 'is-done'}">1. Delivery Address</div>
        <div class="checkout-step ${state.checkoutStep === 2 ? 'is-active' : ''}">2. Payment &amp; Confirm</div>
      </div>
    `;

    const summarySidebar = `
      <div style="background: var(--bg-page); border: 1px solid var(--border); border-radius: var(--radius-md); padding: 1.1rem;">
        <h3 style="font-size: 1.15rem; margin-bottom: 0.75rem;">Order Summary (${totals.totalItems} items)</h3>
        <div style="display: grid; gap: 0.55rem; margin-bottom: 0.9rem; font-size: 0.84rem;">
          ${totals.lineItems
            .map(
              (l) => `
              <div style="display: flex; justify-content: space-between; gap: 0.5rem;">
                <span>${escapeHtml(l.product.name)} (${escapeHtml(l.variant.label)}) × ${l.qty}</span>
                <strong>${formatINR(l.lineTotal)}</strong>
              </div>`
            )
            .join('')}
        </div>
        <div class="cart-summary-lines" style="margin-bottom: 0;">
          <div class="cart-summary-line"><span>Subtotal</span><span>${formatINR(totals.subtotal)}</span></div>
          ${totals.discount > 0 ? `<div class="cart-summary-line" style="color: var(--leaf);"><span>Discount</span><span>-${formatINR(totals.discount)}</span></div>` : ''}
          <div class="cart-summary-line"><span>Shipping</span><span>${totals.shipping === 0 ? 'FREE' : formatINR(totals.shipping)}</span></div>
          ${totals.codFee > 0 ? `<div class="cart-summary-line"><span>COD Handling</span><span>${formatINR(totals.codFee)}</span></div>` : ''}
          <div class="cart-summary-line cart-summary-line--total"><span>Total Payable</span><span>${formatINR(totals.grandTotal)}</span></div>
        </div>
      </div>
    `;

    if (state.checkoutStep === 1) {
      body.innerHTML = `
        ${stepsHtml}
        <div class="qv-grid qv-grid--checkout">
          <form id="checkout-step1-form" class="form-grid" novalidate>
            <div class="form-row-2">
              <div>
                <label class="form-label" for="co-name">Full Name *</label>
                <input type="text" id="co-name" class="input-control input-control--rect" value="${escapeHtml(d.name)}" required />
              </div>
              <div>
                <label class="form-label" for="co-phone">Mobile Number (10 digits) *</label>
                <input type="tel" id="co-phone" class="input-control input-control--rect" value="${escapeHtml(d.phone)}" placeholder="9840012345" required />
              </div>
            </div>
            <div>
              <label class="form-label" for="co-email">Email Address *</label>
              <input type="email" id="co-email" class="input-control input-control--rect" value="${escapeHtml(d.email)}" placeholder="name@example.com" required />
            </div>
            <div>
              <label class="form-label" for="co-address">Street Address / Flat &amp; Landmark *</label>
              <input type="text" id="co-address" class="input-control input-control--rect" value="${escapeHtml(d.address)}" placeholder="Door No, Street, Area" required />
            </div>
            <div class="form-row-2">
              <div>
                <label class="form-label" for="co-city">City *</label>
                <input type="text" id="co-city" class="input-control input-control--rect" value="${escapeHtml(d.city)}" required />
              </div>
              <div>
                <label class="form-label" for="co-pincode">PIN Code (6 digits) *</label>
                <input type="text" id="co-pincode" maxlength="6" class="input-control input-control--rect" value="${escapeHtml(d.pincode)}" placeholder="600004" required />
              </div>
            </div>
            <div class="form-row-2">
              <div>
                <label class="form-label" for="co-state">State</label>
                <input type="text" id="co-state" class="input-control input-control--rect" value="${escapeHtml(d.state)}" />
              </div>
              <div>
                <label class="form-label" for="co-notes">Gift Note / Delivery Hint</label>
                <input type="text" id="co-notes" class="input-control input-control--rect" value="${escapeHtml(d.notes)}" placeholder="Optional" />
              </div>
            </div>
            <div id="co-step1-err" class="form-error"></div>
            <button type="submit" class="btn btn-primary">Continue to Payment →</button>
          </form>
          ${summarySidebar}
        </div>
      `;

      body.querySelector('#checkout-step1-form')?.addEventListener('submit', (e) => {
        e.preventDefault();
        const name = body.querySelector('#co-name').value.trim();
        const phone = body.querySelector('#co-phone').value.replace(/\D/g, '');
        const email = body.querySelector('#co-email').value.trim();
        const address = body.querySelector('#co-address').value.trim();
        const city = body.querySelector('#co-city').value.trim();
        const pincode = body.querySelector('#co-pincode').value.trim();
        const stateName = body.querySelector('#co-state').value.trim() || 'India';
        const notes = body.querySelector('#co-notes').value.trim();
        const errEl = body.querySelector('#co-step1-err');

        if (name.length < 2) {
          errEl.textContent = 'Please enter your full name.';
          return;
        }
        if (phone.length < 10) {
          errEl.textContent = 'Please enter a valid 10-digit mobile number.';
          return;
        }
        if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
          errEl.textContent = 'Please enter a valid email address.';
          return;
        }
        if (address.length < 5 || city.length < 2) {
          errEl.textContent = 'Please complete your street address and city.';
          return;
        }
        if (!/^\d{6}$/.test(pincode)) {
          errEl.textContent = 'Please enter a valid 6-digit PIN code.';
          return;
        }

        Object.assign(state.checkoutDraft, {
          name,
          phone: phone.slice(-10),
          email,
          address,
          city,
          state: stateName,
          pincode,
          notes
        });
        state.checkoutStep = 2;
        renderCheckoutModal();
      });
    } else {
      body.innerHTML = `
        ${stepsHtml}
        <div class="qv-grid qv-grid--checkout">
          <form id="checkout-step2-form">
            <h3 style="font-size: 1.2rem; margin-bottom: 0.75rem;">Choose Payment Method (Demo)</h3>
            <div class="payment-options">
              <label class="payment-option">
                <input type="radio" name="co-payment" value="upi" ${d.payment === 'upi' ? 'checked' : ''} />
                <div>
                  <strong>UPI (GPay / PhonePe / Paytm)</strong>
                  <div style="font-size: 0.78rem; color: var(--text-muted);">Instant confirmation • Zero extra charges</div>
                </div>
              </label>
              <label class="payment-option">
                <input type="radio" name="co-payment" value="card" ${d.payment === 'card' ? 'checked' : ''} />
                <div>
                  <strong>Credit / Debit Card</strong>
                  <div style="font-size: 0.78rem; color: var(--text-muted);">Visa, Mastercard, RuPay supported</div>
                </div>
              </label>
              <label class="payment-option">
                <input type="radio" name="co-payment" value="cod" ${d.payment === 'cod' ? 'checked' : ''} />
                <div>
                  <strong>Cash on Delivery (+₹25 handling)</strong>
                  <div style="font-size: 0.78rem; color: var(--text-muted);">Pay cash or UPI upon jar arrival</div>
                </div>
              </label>
            </div>
            <div style="display: flex; gap: 0.65rem;">
              <button type="button" class="btn btn-outline" id="co-back-btn">← Edit Address</button>
              <button type="submit" class="btn btn-primary" style="flex: 1;">
                Place Order — ${formatINR(totals.grandTotal)}
              </button>
            </div>
          </form>
          ${summarySidebar}
        </div>
      `;

      body.querySelectorAll('input[name="co-payment"]').forEach((radio) => {
        radio.addEventListener('change', () => {
          state.checkoutDraft.payment = radio.value;
          renderCheckoutModal();
        });
      });

      body.querySelector('#co-back-btn')?.addEventListener('click', () => {
        state.checkoutStep = 1;
        renderCheckoutModal();
      });

      body.querySelector('#checkout-step2-form')?.addEventListener('submit', (e) => {
        e.preventDefault();
        const finalTotals = calculateCartTotals(state.checkoutDraft.payment);
        const orderId = 'SO-' + new Date().getFullYear() + '-' + String(Math.floor(1000 + Math.random() * 9000));
        const paymentMap = {
          upi: 'UPI Instant Pay (Demo)',
          card: 'Card Payment (Demo)',
          cod: 'Cash on Delivery'
        };
        const whatsappText = buildWhatsAppOrderText(state.checkoutDraft, orderId);
        const orderRecord = {
          id: orderId,
          date: new Date().toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' }),
          customer: { ...state.checkoutDraft },
          items: finalTotals.lineItems.map((l) => ({
            name: l.product.name,
            variantLabel: l.variant.label,
            qty: l.qty,
            lineTotal: l.lineTotal
          })),
          discount: finalTotals.discount,
          shipping: finalTotals.shipping,
          grandTotal: finalTotals.grandTotal,
          paymentLabel: paymentMap[state.checkoutDraft.payment] || 'UPI',
          whatsappText
        };

        state.orders.unshift(orderRecord);
        writeStorage(STORAGE_KEYS.orders, state.orders.slice(0, 10));
        state.cart = [];
        state.couponCode = '';
        writeStorage(STORAGE_KEYS.cart, []);
        writeStorage(STORAGE_KEYS.coupon, '');
        syncCartUI();
        renderCheckoutModal(orderRecord);
      });
    }
  }

  function renderOrdersModal() {
    const body = document.getElementById('orders-modal-body');
    if (!body) return;

    if (!state.orders.length) {
      body.innerHTML = `
        <div class="empty-state">
          <p style="font-weight: 700; color: var(--text-main); margin-bottom: 0.35rem;">No orders placed yet</p>
          <p style="font-size: 0.86rem;">Completed demo orders from this device appear here automatically.</p>
        </div>
      `;
      return;
    }

    body.innerHTML = state.orders
      .map(
        (ord) => `
        <div class="receipt-card" style="margin: 0 0 0.85rem;">
          <div style="display: flex; justify-content: space-between; margin-bottom: 0.4rem;">
            <strong>${escapeHtml(ord.id)}</strong>
            <span style="color: var(--leaf); font-weight: 700;">Confirmed • ${escapeHtml(ord.date)}</span>
          </div>
          <div style="font-size: 0.82rem; color: var(--text-secondary); margin-bottom: 0.4rem;">
            ${ord.items.map((i) => `${escapeHtml(i.name)} (${escapeHtml(i.variantLabel)}) × ${i.qty}`).join(', ')}
          </div>
          <div style="display: flex; justify-content: space-between; font-weight: 700;">
            <span>${escapeHtml(ord.paymentLabel)}</span>
            <span>${formatINR(ord.grandTotal)}</span>
          </div>
        </div>
      `
      )
      .join('');
  }

  /* ------------------------------------------------------------------------
     Event Delegation & Initialization
     ------------------------------------------------------------------------ */
  function bindEvents() {
    // Sticky header shadow
    const headerEl = document.getElementById('site-header');
    window.addEventListener(
      'scroll',
      () => {
        if (headerEl) headerEl.classList.toggle('is-scrolled', window.scrollY > 12);
      },
      { passive: true }
    );

    // Category & Filter Controls
    document.querySelectorAll('#category-filters .filter-pill').forEach((btn) => {
      btn.addEventListener('click', () => {
        state.filters.category = btn.dataset.category;
        document.querySelectorAll('#category-filters .filter-pill').forEach((b) => b.classList.remove('is-active'));
        btn.classList.add('is-active');
        renderCatalog();
      });
    });

    document.getElementById('spice-filter')?.addEventListener('change', (e) => {
      state.filters.spice = e.target.value;
      renderCatalog();
    });

    document.getElementById('catalog-search')?.addEventListener('input', (e) => {
      state.filters.search = e.target.value;
      renderCatalog();
    });

    document.getElementById('catalog-sort')?.addEventListener('change', (e) => {
      state.filters.sort = e.target.value;
      renderCatalog();
    });

    // Product Grid Delegated Actions
    document.getElementById('product-grid')?.addEventListener('click', (e) => {
      const resetBtn = e.target.closest('#reset-catalog-filters-btn');
      if (resetBtn) {
        state.filters = { category: 'all', spice: 'all', search: '', sort: 'featured' };
        document.querySelectorAll('#category-filters .filter-pill').forEach((b) => {
          b.classList.toggle('is-active', b.dataset.category === 'all');
        });
        document.getElementById('spice-filter').value = 'all';
        document.getElementById('catalog-search').value = '';
        document.getElementById('catalog-sort').value = 'featured';
        renderCatalog();
        return;
      }

      const target = e.target.closest('[data-action]');
      if (!target) return;
      const action = target.dataset.action;
      const id = target.dataset.id;

      if (action === 'select-variant') {
        state.selectedVariants[id] = Number(target.dataset.variantIdx);
        renderCatalog();
      } else if (action === 'add-to-cart') {
        const varIdx = state.selectedVariants[id] || 0;
        addToCart(id, varIdx, 1, false);
        const orig = target.textContent;
        target.classList.add('is-added');
        target.textContent = '✓ Added';
        setTimeout(() => {
          target.classList.remove('is-added');
          target.textContent = orig;
        }, 1200);
      } else if (action === 'quick-view') {
        e.preventDefault();
        openQuickView(id);
      } else if (action === 'toggle-wishlist') {
        toggleWishlist(id);
      }
    });

    // Trio Combo Spotlight Options
    const comboAddBtn = document.getElementById('combo-spotlight-add-btn');
    document.querySelectorAll('[data-combo-variant]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const idx = Number(btn.dataset.comboVariant);
        state.comboVariantIdx = idx;
        document.querySelectorAll('[data-combo-variant]').forEach((b) => b.classList.remove('is-active'));
        btn.classList.add('is-active');
        const trio = getProduct('heritage-trio');
        const variant = getVariant(trio, idx);
        if (comboAddBtn && variant) {
          comboAddBtn.textContent = `Add Trio Pack to Cart — ${formatINR(variant.price)}`;
        }
      });
    });

    comboAddBtn?.addEventListener('click', () => {
      addToCart('heritage-trio', state.comboVariantIdx, 1, true);
    });

    // Ingredients Explorer Tabs
    document.querySelectorAll('[data-ingredient-id]').forEach((btn) => {
      btn.addEventListener('click', () => renderIngredientsPanel(btn.dataset.ingredientId));
    });

    // Meal Pairing Tabs & Action
    document.querySelectorAll('[data-pairing]').forEach((btn) => {
      btn.addEventListener('click', () => renderPairingSpotlight(btn.dataset.pairing));
    });

    document.getElementById('pairing-display')?.addEventListener('click', (e) => {
      const addBtn = e.target.closest('[data-action="add-pairing-jar"]');
      if (addBtn) {
        addToCart(addBtn.dataset.id, 0, 1, true);
      }
      const qvBtn = e.target.closest('[data-action="quick-view"]');
      if (qvBtn) {
        openQuickView(qvBtn.dataset.id);
      }
    });

    // Review Filters & Form
    document.querySelectorAll('[data-review-filter]').forEach((btn) => {
      btn.addEventListener('click', () => {
        state.activeReviewFilter = btn.dataset.reviewFilter;
        document.querySelectorAll('[data-review-filter]').forEach((b) => b.classList.remove('is-active'));
        btn.classList.add('is-active');
        renderReviews();
      });
    });

    document.getElementById('review-form')?.addEventListener('submit', (e) => {
      e.preventDefault();
      const name = document.getElementById('review-name').value.trim();
      const jar = document.getElementById('review-jar').value;
      const rating = Number(document.getElementById('review-rating').value) || 5;
      const quote = document.getElementById('review-text').value.trim();

      if (name.length < 2 || quote.length < 8) {
        showToast('Please enter your name and a brief tasting note.', 'error');
        return;
      }

      state.customReviews.unshift({
        id: 'rev-' + Date.now(),
        author: name,
        city: 'Verified Buyer',
        jar,
        rating,
        quote
      });
      writeStorage(STORAGE_KEYS.reviews, state.customReviews);
      e.target.reset();
      renderReviews();
      showToast('Thank you! Your review is now live.', 'success');
    });

    // FAQ Accordion
    document.getElementById('faq-list')?.addEventListener('click', (e) => {
      const trigger = e.target.closest('.faq-trigger');
      if (!trigger) return;
      const item = trigger.closest('.faq-item');
      const willOpen = !item.classList.contains('is-open');
      document.querySelectorAll('.faq-item').forEach((f) => {
        f.classList.remove('is-open');
        f.querySelector('.faq-trigger')?.setAttribute('aria-expanded', 'false');
      });
      if (willOpen) {
        item.classList.add('is-open');
        trigger.setAttribute('aria-expanded', 'true');
      }
    });

    // Contact & Bulk Form
    document.getElementById('contact-form')?.addEventListener('submit', (e) => {
      e.preventDefault();
      const name = document.getElementById('contact-name').value.trim();
      const phone = document.getElementById('contact-phone').value.replace(/\D/g, '');
      const email = document.getElementById('contact-email').value.trim();
      const msg = document.getElementById('contact-message').value.trim();
      const statusEl = document.getElementById('contact-status');

      if (name.length < 2 || phone.length < 10 || !email.includes('@') || msg.length < 5) {
        statusEl.style.color = 'var(--brand-primary)';
        statusEl.textContent = 'Please complete your name, 10-digit phone, valid email, and inquiry message.';
        return;
      }

      statusEl.style.color = 'var(--leaf)';
      statusEl.textContent = `Thank you, ${name}! Our kitchen desk received your inquiry and will reply within 1 business day.`;
      e.target.reset();
      showToast('Inquiry submitted!', 'success');
    });

    document.getElementById('contact-whatsapp-btn')?.addEventListener('click', () => {
      const name = document.getElementById('contact-name').value.trim() || 'Customer';
      const topic = document.getElementById('contact-topic').value;
      const msg = document.getElementById('contact-message').value.trim() || 'Hello Sundari Oorugai! I have an inquiry regarding pickle orders.';
      const composed = `Namaste Sundari Oorugai!\nName: ${name}\nTopic: ${topic}\nMessage: ${msg}`;
      openWhatsAppSummaryModal(composed);
    });

    // Footer Quick Filters
    document.querySelectorAll('[data-footer-filter]').forEach((link) => {
      link.addEventListener('click', () => {
        const cat = link.dataset.footerFilter;
        state.filters.category = cat;
        document.querySelectorAll('#category-filters .filter-pill').forEach((b) => {
          b.classList.toggle('is-active', b.dataset.category === cat);
        });
        renderCatalog();
      });
    });

    // Cart Drawer Interactions
    document.getElementById('cart-drawer')?.addEventListener('click', (e) => {
      const dec = e.target.closest('[data-cart-dec]');
      if (dec) {
        updateCartQty(dec.dataset.cartDec, Number(dec.dataset.vidx), -1);
        return;
      }
      const inc = e.target.closest('[data-cart-inc]');
      if (inc) {
        updateCartQty(inc.dataset.cartInc, Number(inc.dataset.vidx), 1);
        return;
      }
      const rem = e.target.closest('[data-cart-remove]');
      if (rem) {
        removeCartItem(rem.dataset.cartRemove, Number(rem.dataset.vidx));
        return;
      }
      if (e.target.closest('#empty-cart-add-trio')) {
        addToCart('heritage-trio', 0, 1, false);
        return;
      }
      const upsellAdd = e.target.closest('[data-action="quick-add-single"]');
      if (upsellAdd) {
        addToCart(upsellAdd.dataset.id, 0, 1, false);
        return;
      }
      if (e.target.closest('#remove-coupon-btn')) {
        applyCoupon('');
      }
    });

    document.getElementById('coupon-form')?.addEventListener('submit', (e) => {
      e.preventDefault();
      const input = document.getElementById('coupon-input');
      applyCoupon(input.value);
      input.value = '';
    });

    document.getElementById('proceed-checkout-btn')?.addEventListener('click', openCheckoutModal);
    document.getElementById('cart-whatsapp-btn')?.addEventListener('click', () => {
      openWhatsAppSummaryModal();
    });

    // Header Action Buttons
    document.getElementById('open-cart-btn')?.addEventListener('click', () => openOverlay('cart-drawer'));
    document.getElementById('open-mobile-menu-btn')?.addEventListener('click', () => openOverlay('mobile-nav-drawer'));
    document.getElementById('mobile-open-cart-btn')?.addEventListener('click', () => openOverlay('cart-drawer'));
    document.getElementById('mobile-open-wishlist-btn')?.addEventListener('click', () => {
      renderWishlistModal();
      openOverlay('wishlist-modal');
    });
    document.getElementById('mobile-open-orders-btn')?.addEventListener('click', () => {
      renderOrdersModal();
      openOverlay('orders-modal');
    });
    document.getElementById('open-wishlist-btn')?.addEventListener('click', () => {
      renderWishlistModal();
      openOverlay('wishlist-modal');
    });
    document.getElementById('open-orders-btn')?.addEventListener('click', () => {
      renderOrdersModal();
      openOverlay('orders-modal');
    });
    document.getElementById('open-search-btn')?.addEventListener('click', () => {
      renderSearchResults('');
      openOverlay('search-modal');
      setTimeout(() => document.getElementById('modal-search-input')?.focus(), 80);
    });

    document.getElementById('modal-search-input')?.addEventListener('input', (e) => {
      renderSearchResults(e.target.value);
    });

    // Global Overlay Close Buttons & Keyboard Escape / Search Shortcut
    document.getElementById('overlay-backdrop')?.addEventListener('click', closeAllOverlays);
    document.addEventListener('click', (e) => {
      if (e.target.closest('[data-close-overlays]') || e.target.closest('[data-mobile-nav]')) {
        closeAllOverlays();
      }
    });

    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') {
        closeAllOverlays();
      } else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        renderSearchResults('');
        openOverlay('search-modal');
        setTimeout(() => document.getElementById('modal-search-input')?.focus(), 80);
      }
    });
  }

  /* ------------------------------------------------------------------------
     Bootstrap Application
     ------------------------------------------------------------------------ */
  function init() {
    renderCatalog();
    renderIngredientsPanel('garlic-pickle');
    renderPairingSpotlight('curd-rice');
    renderReviews();
    updateWishlistBadge();
    syncCartUI();
    bindEvents();
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
