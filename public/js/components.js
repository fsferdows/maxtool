import {
  state,
  formatPrice,
  formatRange,
  escapeHtml,
  getCartSubtotal,
  getCartDiscount,
  getCartTotal,
  getCartCount,
} from "./store.js";
import { renderAdminModalOverlay } from "./admin.js";

export const ICONS = {
  search: `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="11" cy="11" r="8"/><path d="m21 21-4.3-4.3"/></svg>`,
  whatsapp: `<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 11.5a8.38 8.38 0 0 1-.9 3.8 8.5 8.5 0 0 1-7.6 4.7 8.38 8.38 0 0 1-3.8-.9L3 21l1.9-5.7a8.38 8.38 0 0 1-.9-3.8 8.5 8.5 0 0 1 4.7-7.6 8.38 8.38 0 0 1 3.8-.9h.5a8.48 8.48 0 0 1 8 8v.5z"/></svg>`,
  heart: `<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M19 14c1.49-1.46 3-3.21 3-5.5A5.5 5.5 0 0 0 16.5 3c-1.76 0-3 .5-4.5 2-1.5-1.5-2.74-2-4.5-2A5.5 5.5 0 0 0 2 8.5c0 2.3 1.5 4.05 3 5.5l7 7Z"/></svg>`,
  heartFill: `<svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor" stroke="currentColor" stroke-width="1.8"><path d="M19 14c1.49-1.46 3-3.21 3-5.5A5.5 5.5 0 0 0 16.5 3c-1.76 0-3 .5-4.5 2-1.5-1.5-2.74-2-4.5-2A5.5 5.5 0 0 0 2 8.5c0 2.3 1.5 4.05 3 5.5l7 7Z"/></svg>`,
  cart: `<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><circle cx="8" cy="21" r="1"/><circle cx="19" cy="21" r="1"/><path d="M2.05 2.05h2l2.66 12.42a2 2 0 0 0 2 1.58h9.78a2 2 0 0 0 1.95-1.57l1.65-7.43H5.12"/></svg>`,
  user: `<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M19 21v-2a4 4 0 0 0-4-4H9a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/></svg>`,
  grid: `<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="3" y="3" width="7" height="7" rx="1"/><rect x="14" y="3" width="7" height="7" rx="1"/><rect x="3" y="14" width="7" height="7" rx="1"/><rect x="14" y="14" width="7" height="7" rx="1"/></svg>`,
  chevronDown: `<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="m6 9 6 6 6-6"/></svg>`,
  chevronLeft: `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="m15 18-6-6 6-6"/></svg>`,
  chevronRight: `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="m9 18 6-6-6-6"/></svg>`,
  eye: `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M2 12s3-7 10-7 10 7 10 7-3 7-10 7-10-7-10-7Z"/><circle cx="12" cy="12" r="3"/></svg>`,
  compare: `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M3 3v18h18"/><path d="M18 17V9"/><path d="M13 17V5"/><path d="M8 17v-3"/></svg>`,
  close: `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M18 6 6 18"/><path d="m6 6 12 12"/></svg>`,
  trash: `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M3 6h18"/><path d="M19 6v14c0 1-1 2-2 2H7c-1 0-2-1-2-2V6"/><path d="M8 6V4c0-1 1-2 2-2h4c1 0 2 1 2 2v2"/></svg>`,
  menu: `<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><line x1="3" y1="12" x2="21" y2="12"/><line x1="3" y1="6" x2="21" y2="6"/><line x1="3" y1="18" x2="21" y2="18"/></svg>`,
  star: `<svg width="14" height="14" viewBox="0 0 24 24" fill="#00796b" stroke="#00796b" stroke-width="1.5"><polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"/></svg>`,
};

export function renderHeader(currentPath) {
  const favCount = state.wishlist.length;
  const cartCount = getCartCount();
  const visibleCats = state.categories.filter((c) => c.slug !== "uncategorized");

  return `
    <header class="site-header">
      <div class="header-top">
        <div class="container header-top-inner">
          <a href="/" class="header-logo" data-link aria-label="MaxTool Home">
            <img src="/images/logo.svg" alt="MaxTool" />
          </a>

          <div class="header-search-wrap">
            <form class="header-search-form" id="header-search-form">
              <input
                type="search"
                id="header-search-input"
                class="header-search-input"
                placeholder="Search for ChatGPT Plus"
                autocomplete="off"
              />
              <button type="submit" class="header-search-btn" aria-label="Search">
                ${ICONS.search}
              </button>
            </form>
            <div class="search-dropdown" id="search-dropdown"></div>
          </div>

          <a href="https://wa.me/8801340236113" target="_blank" rel="noopener noreferrer" class="header-whatsapp">
            ${ICONS.whatsapp}
            <span class="header-whatsapp-text">
              <span class="header-whatsapp-label">WhatsApp us</span>
              <span class="header-whatsapp-num">+880 1340-236113</span>
            </span>
          </a>

          <div class="header-actions">
            <button type="button" class="header-action-btn" data-action="open-wishlist" aria-label="Favorites">
              <span class="header-icon-wrap">
                ${ICONS.heart}
                <span class="header-badge">${favCount}</span>
              </span>
              <span class="label-txt">Favorites</span>
            </button>

            <button type="button" class="header-action-btn" data-action="open-cart" aria-label="My Cart">
              <span class="header-icon-wrap">
                ${ICONS.cart}
                <span class="header-badge">${cartCount}</span>
              </span>
              <span class="label-txt">My Cart</span>
            </button>

            ${
              state.user?.role === "admin"
                ? `<a href="/admin" class="header-action-btn" data-link style="color:var(--teal);font-weight:700;">
                    <span class="header-icon-wrap">🛡️</span>
                    <span class="label-txt">Admin</span>
                  </a>`
                : ""
            }
            ${
              state.user
                ? `<a href="/my-subscriptions" class="header-action-btn" data-link aria-label="My Account">
                    <span class="header-icon-wrap">${ICONS.user}</span>
                    <span class="label-txt">${escapeHtml(state.user.firstName || "Account")}</span>
                  </a>`
                : `<a href="/login" class="header-action-btn" data-link aria-label="Sign In">
                    <span class="header-icon-wrap">${ICONS.user}</span>
                    <span class="label-txt">Sign In</span>
                  </a>`
            }
          </div>
        </div>
      </div>

      <div class="header-nav-bar">
        <div class="container header-nav-inner">
          <div class="all-depts-wrap">
            <button type="button" class="all-depts-btn" data-action="toggle-depts">
              <span class="all-depts-left">
                <span class="all-depts-icon">${ICONS.grid}</span>
                <span>All Departments</span>
              </span>
              ${ICONS.chevronDown}
            </button>
            <div class="depts-menu ${state.ui.deptsOpen ? "open" : ""}" id="depts-menu">
              <a href="/product/learning-package" class="depts-menu-item" data-link>
                <span>🔥 Hot Deal: Learning Package</span>
                <span class="depts-menu-count">449৳</span>
              </a>
              <a href="/product/ai-content-pack" class="depts-menu-item" data-link>
                <span>✨ AI Content Creation Pack</span>
                <span class="depts-menu-count">949৳</span>
              </a>
              <div class="depts-menu-divider"></div>
              ${visibleCats
                .map(
                  (c) => `
                <a href="/product-category/${c.slug}" class="depts-menu-item" data-link>
                  <span>${escapeHtml(c.name)}</span>
                  <span class="depts-menu-count">${c.count}</span>
                </a>
              `
                )
                .join("")}
              <div class="depts-menu-divider"></div>
              <a href="/shop" class="depts-menu-item" data-link>
                <span><strong>Explore All Tools</strong></span>
                <span class="depts-menu-count">25</span>
              </a>
            </div>
          </div>

          <nav class="main-nav" aria-label="Primary Navigation">
            <a href="/" class="main-nav-link ${currentPath === "/" ? "active" : ""}" data-link>Home</a>
            <a href="/shop" class="main-nav-link ${currentPath.startsWith("/shop") || currentPath.startsWith("/product") ? "active" : ""}" data-link>Shop</a>
            <a href="/refund-policy" class="main-nav-link ${currentPath === "/refund-policy" ? "active" : ""}" data-link>Refund Policy</a>
            <a href="/customer-reviews" class="main-nav-link ${currentPath === "/customer-reviews" ? "active" : ""}" data-link>Customer Reviews</a>
            <a href="/admin" class="main-nav-link ${currentPath.startsWith("/admin") ? "active" : ""}" data-link>Admin Panel</a>
          </nav>

          <button type="button" class="mobile-menu-toggle" data-action="toggle-mobile-nav" aria-label="Menu">
            ${ICONS.menu}
          </button>
        </div>
      </div>

      ${
        state.ui.mobileNavOpen
          ? `<div style="background:#fff;border-top:1px solid #eee;padding:14px 20px;display:flex;flex-direction:column;gap:10px;">
              <a href="/" data-link>Home</a>
              <a href="/shop" data-link>Shop</a>
              <a href="/refund-policy" data-link>Refund Policy</a>
              <a href="/customer-reviews" data-link>Customer Reviews</a>
              <a href="/admin" data-link>Admin Panel</a>
              <a href="/wishlist" data-link>Favorites (${favCount})</a>
              <a href="/compare" data-link>Compare (${state.compare.length})</a>
              <a href="${state.user ? "/my-subscriptions" : "/login"}" data-link>${state.user ? "My Subscriptions" : "Sign In"}</a>
            </div>`
          : ""
      }
    </header>
  `;
}

export function renderFooter() {
  return `
    <footer class="site-footer">
      <div class="container">
        <div class="footer-grid">
          <div>
            <div class="footer-logo">
              <a href="/" data-link><img src="/images/logo-white.svg" alt="MaxTool" /></a>
            </div>
            <p class="footer-wa-label">Message on WhatsApp</p>
            <p class="footer-wa-num">+880 1340-266113</p>
            <p class="footer-address">Ranbir Bala, Ghatpar, Garidaha Union, Sherpur, Dhaka, Bangladesh</p>
            <div class="footer-socials">
              <a href="https://facebook.com/maxtoolbd" target="_blank" rel="noopener noreferrer" class="footer-social-btn" aria-label="Facebook">f</a>
              <a href="https://www.instagram.com/maxtool_io/" target="_blank" rel="noopener noreferrer" class="footer-social-btn" aria-label="Instagram">ig</a>
              <a href="https://wa.me/8801340236113" target="_blank" rel="noopener noreferrer" class="footer-social-btn" aria-label="WhatsApp">wa</a>
              <a href="mailto:support@maxtool.io" class="footer-social-btn" aria-label="Email">@</a>
              <a href="https://www.youtube.com/@MaxToolIO" target="_blank" rel="noopener noreferrer" class="footer-social-btn" aria-label="YouTube">yt</a>
            </div>
          </div>

          <div class="footer-col">
            <h4>Useful Links</h4>
            <ul>
              <li><a href="/about-us" data-link>About Us</a></li>
              <li><a href="/privacy-policy" data-link>Privacy Policy</a></li>
              <li><a href="/refund-policy" data-link>Refund Policy</a></li>
              <li><a href="/terms-and-conditions" data-link>Terms &amp; Conditions</a></li>
            </ul>
          </div>

          <div class="footer-col">
            <h4>Categories</h4>
            <ul>
              <li><a href="/product-category/ai-tools" data-link>AI Tools</a></li>
              <li><a href="/product-category/education-tools" data-link>Education Tools</a></li>
              <li><a href="/product-category/marketing-tools" data-link>Marketing Tools</a></li>
              <li><a href="/product-category/learning-platforms" data-link>Learning Platforms</a></li>
            </ul>
          </div>

          <div class="footer-col">
            <h4>Quick Link</h4>
            <ul>
              <li><a href="/my-subscriptions" data-link>My Subscriptions</a></li>
              <li><a href="/my-subscriptions/edit-account" data-link>Account Details</a></li>
              <li><a href="/my-subscriptions/orders" data-link>Orders</a></li>
              <li><a href="/customer-reviews" data-link>Customer Reviews</a></li>
              <li><a href="/admin" data-link>Admin Panel</a></li>
            </ul>
          </div>

          <div class="footer-col">
            <h4>Follow Us</h4>
            <ul>
              <li><a href="https://facebook.com/maxtoolbd" target="_blank" rel="noopener noreferrer">Facebook</a></li>
              <li><a href="https://www.instagram.com/maxtool_io/" target="_blank" rel="noopener noreferrer">Instagram</a></li>
              <li><a href="https://www.youtube.com/@MaxToolIO" target="_blank" rel="noopener noreferrer">YouTube</a></li>
              <li><a href="https://wa.me/8801340236113" target="_blank" rel="noopener noreferrer">WhatsApp</a></li>
            </ul>
          </div>
        </div>

        <div class="footer-bottom">
          <div>Copyright &copy; 2026 MaxTool. All rights reserved. Trade License No: 137/2025-2026</div>
          <div>
            <img src="/images/payment.svg" alt="Payment methods" style="height:26px;width:auto;" />
          </div>
        </div>
      </div>
    </footer>
  `;
}

export function renderProductCard(product, showSelectBtn = false) {
  const wishActive = state.wishlist.includes(product.slug);
  const compActive = state.compare.includes(product.slug);

  return `
    <article class="product-card">
      <div class="product-card-media">
        ${product.on_sale ? `<span class="sale-badge">Sale!</span>` : ""}
        <div class="product-hover-actions">
          <button
            type="button"
            class="product-icon-btn ${wishActive ? "active" : ""}"
            data-action="toggle-wishlist"
            data-slug="${escapeHtml(product.slug)}"
            title="Add to Favorites"
          >
            ${wishActive ? ICONS.heartFill : ICONS.heart}
          </button>
          <button
            type="button"
            class="product-icon-btn ${compActive ? "active" : ""}"
            data-action="toggle-compare"
            data-slug="${escapeHtml(product.slug)}"
            title="Compare"
          >
            ${ICONS.compare}
          </button>
          <button
            type="button"
            class="product-icon-btn"
            data-action="open-quick-view"
            data-slug="${escapeHtml(product.slug)}"
            title="Quick View"
          >
            ${ICONS.eye}
          </button>
        </div>
        <a href="/product/${escapeHtml(product.slug)}" data-link>
          <img src="${escapeHtml(product.image)}" alt="${escapeHtml(product.name)}" loading="lazy" />
        </a>
      </div>

      <h2 class="product-card-title">
        <a href="/product/${escapeHtml(product.slug)}" data-link>${escapeHtml(product.name)}</a>
      </h2>

      <div class="product-card-price">${formatRange(product)}</div>

      ${
        showSelectBtn
          ? `<button type="button" class="product-card-footer-btn" data-action="open-quick-view" data-slug="${escapeHtml(product.slug)}">Select options</button>`
          : ""
      }
    </article>
  `;
}

export function renderCheckoutSteps(activeStep) {
  return `
    <div class="checkout-steps-bar">
      <div class="container checkout-steps-inner">
        <a href="/cart" class="step-item ${activeStep === 1 ? "active" : ""}" data-link>
          <span class="step-num">1</span>
          <span>SHOPPING CART</span>
        </a>
        <span class="step-line"></span>
        <a href="/checkout" class="step-item ${activeStep === 2 ? "active" : ""}" data-link>
          <span class="step-num">2</span>
          <span>CHECKOUT</span>
        </a>
        <span class="step-line"></span>
        <span class="step-item ${activeStep === 3 ? "active" : ""}">
          <span class="step-num">3</span>
          <span>ORDER STATUS</span>
        </span>
      </div>
    </div>
  `;
}

export function renderOverlays() {
  const parts = [];

  if (state.ui.cartOpen) {
    const subtotal = getCartSubtotal();
    parts.push(`
      <div class="drawer-backdrop" data-action="close-overlays">
        <div class="drawer-panel" onclick="event.stopPropagation()">
          <button type="button" class="drawer-close-floating" data-action="close-overlays" aria-label="Close Cart">
            ${ICONS.close}
          </button>
          <div class="drawer-header">
            ${ICONS.cart}
            <span>MY CART</span>
          </div>
          <div class="drawer-body">
            ${
              state.cart.length === 0
                ? `<div style="text-align:center;padding:60px 16px;">
                    <p style="color:var(--muted);margin-bottom:18px;">No products in the cart.</p>
                    <a href="/shop" class="btn btn-dark" data-link>Return To Shop</a>
                  </div>`
                : state.cart
                    .map(
                      (item, idx) => `
                    <div class="drawer-item">
                      <img src="${escapeHtml(item.image)}" alt="${escapeHtml(item.name)}" />
                      <div style="flex:1;min-width:0;">
                        <a href="/product/${escapeHtml(item.slug)}" data-link style="font-weight:600;color:var(--ink);font-size:14px;display:block;margin-bottom:4px;">
                          ${escapeHtml(item.name)} - ${escapeHtml(item.duration)}
                        </a>
                        <div style="font-size:13.5px;color:var(--body);">${item.quantity} &times; ${formatPrice(item.unitPrice)}</div>
                      </div>
                      <button type="button" data-action="remove-cart-item" data-index="${idx}" style="background:none;border:none;color:#888;cursor:pointer;" title="Remove">
                        ${ICONS.trash}
                      </button>
                    </div>
                  `
                    )
                    .join("")
            }
          </div>
          ${
            state.cart.length > 0
              ? `<div class="drawer-footer">
                  <div style="display:flex;justify-content:space-between;font-size:15px;font-weight:600;color:var(--ink);margin-bottom:14px;">
                    <span>Subtotal:</span>
                    <span>${formatPrice(subtotal)}</span>
                  </div>
                  <div style="display:flex;flex-direction:column;gap:10px;">
                    <a href="/cart" class="btn btn-light" style="width:100%;" data-link>VIEW CART</a>
                    <a href="/checkout" class="btn btn-teal" style="width:100%;" data-link>CHECKOUT</a>
                  </div>
                </div>`
              : ""
          }
        </div>
      </div>
    `);
  }

  if (state.ui.wishlistOpen) {
    const wishProducts = state.products.filter((p) => state.wishlist.includes(p.slug));
    parts.push(`
      <div class="drawer-backdrop" data-action="close-overlays">
        <div class="drawer-panel" onclick="event.stopPropagation()">
          <button type="button" class="drawer-close-floating" data-action="close-overlays" aria-label="Close Favorites">
            ${ICONS.close}
          </button>
          <div class="drawer-header">
            ${ICONS.heart}
            <span>FAVORITES (${wishProducts.length})</span>
          </div>
          <div class="drawer-body">
            ${
              wishProducts.length === 0
                ? `<div style="text-align:center;padding:60px 16px;">
                    <p style="color:var(--muted);margin-bottom:18px;">Your favorites list is empty.</p>
                    <a href="/shop" class="btn btn-teal" data-link>Browse Tools</a>
                  </div>`
                : wishProducts
                    .map(
                      (p) => `
                    <div class="drawer-item">
                      <img src="${escapeHtml(p.image)}" alt="${escapeHtml(p.name)}" />
                      <div style="flex:1;min-width:0;">
                        <a href="/product/${escapeHtml(p.slug)}" data-link style="font-weight:600;color:var(--ink);font-size:14px;display:block;margin-bottom:4px;">
                          ${escapeHtml(p.name)}
                        </a>
                        <div style="font-size:13px;color:var(--teal);">${formatRange(p)}</div>
                      </div>
                      <button type="button" data-action="toggle-wishlist" data-slug="${escapeHtml(p.slug)}" style="background:none;border:none;color:#888;cursor:pointer;" title="Remove">
                        ${ICONS.trash}
                      </button>
                    </div>
                  `
                    )
                    .join("")
            }
          </div>
          <div class="drawer-footer">
            <a href="/wishlist" class="btn btn-teal" style="width:100%;" data-link>VIEW WISHLIST PAGE</a>
          </div>
        </div>
      </div>
    `);
  }

  if (state.ui.quickViewSlug) {
    const prod = state.products.find((p) => p.slug === state.ui.quickViewSlug);
    if (prod) {
      const selectedDuration =
        state.ui.pdpSelectedDurations[prod.slug] ||
        prod.default_duration ||
        prod.variations?.[0]?.duration ||
        "1 Month";
      const variation =
        prod.variations?.find((v) => v.duration === selectedDuration) || prod.variations?.[0];
      const activePrice = variation ? variation.price : prod.price_min;

      parts.push(`
        <div class="modal-backdrop" data-action="close-overlays">
          <div class="modal-card" onclick="event.stopPropagation()">
            <button type="button" class="modal-close-btn" data-action="close-overlays" aria-label="Close">
              ${ICONS.close}
            </button>
            <div style="display:grid;grid-template-columns:1fr 1.2fr;gap:28px;align-items:start;">
              <div style="border-radius:12px;overflow:hidden;border:1px solid #eee;">
                <img src="${escapeHtml(prod.image)}" alt="${escapeHtml(prod.name)}" style="width:100%;aspect-ratio:1/1;object-fit:cover;" />
              </div>
              <div>
                <h2 style="margin:0 0 8px;color:var(--ink);font-size:22px;">${escapeHtml(prod.name)}</h2>
                <div style="font-size:18px;font-weight:700;color:var(--teal);margin-bottom:12px;">${formatRange(prod)}</div>
                <div class="pdp-short-desc" style="font-size:14px;max-height:170px;overflow-y:auto;">${prod.short_description}</div>
                <div class="pdp-variation-box">
                  <label class="pdp-variation-label">Duration</label>
                  <select class="pdp-variation-select" data-action="change-duration" data-slug="${escapeHtml(prod.slug)}">
                    ${prod.variations
                      .map(
                        (v) =>
                          `<option value="${escapeHtml(v.duration)}" ${
                            v.duration === selectedDuration ? "selected" : ""
                          }>${escapeHtml(v.duration)}</option>`
                      )
                      .join("")}
                  </select>
                </div>
                <div style="font-size:20px;font-weight:700;color:var(--ink);margin-bottom:14px;">${formatPrice(activePrice)}</div>
                <div style="display:flex;gap:10px;flex-wrap:wrap;">
                  <button type="button" class="btn btn-teal" data-action="pdp-add-to-cart" data-slug="${escapeHtml(prod.slug)}">Add To Cart</button>
                  <button type="button" class="btn btn-dark" data-action="pdp-buy-now" data-slug="${escapeHtml(prod.slug)}">Buy Now</button>
                  <a href="/product/${escapeHtml(prod.slug)}" class="btn btn-outline" data-link>Full Details</a>
                </div>
              </div>
            </div>
          </div>
        </div>
      `);
    }
  }

  if (state.ui.epsModalOpen && state.ui.pendingBilling) {
    const total = getCartTotal();
    parts.push(`
      <div class="modal-backdrop">
        <div class="modal-card" style="max-width:480px;">
          <button type="button" class="modal-close-btn" data-action="close-overlays" aria-label="Cancel Payment">
            ${ICONS.close}
          </button>
          <div style="display:flex;align-items:center;justify-content:space-between;border-bottom:1px solid #eee;padding-bottom:14px;margin-bottom:18px;">
            <img src="/images/eps-logo.png" alt="EPS" style="height:28px;width:auto;" />
            <div style="text-align:right;">
              <div style="font-size:12px;color:var(--muted);">Payable Amount</div>
              <div style="font-size:20px;font-weight:700;color:var(--ink);">${formatPrice(total)}</div>
            </div>
          </div>
          <form id="eps-payment-form">
            <p style="margin:0 0 12px;font-weight:600;color:var(--ink);">Select Payment Channel (EPS Sandbox Gateway)</p>
            <div style="display:grid;grid-template-columns:1fr 1fr;gap:10px;margin-bottom:16px;">
              ${["bKash", "Nagad", "Rocket", "Visa / Mastercard"]
                .map(
                  (ch, i) => `
                <label style="border:1px solid #dcdcdc;border-radius:10px;padding:12px;display:flex;align-items:center;gap:8px;cursor:pointer;font-weight:500;">
                  <input type="radio" name="paymentChannel" value="${ch}" ${i === 0 ? "checked" : ""} />
                  <span>${ch}</span>
                </label>
              `
                )
                .join("")}
            </div>
            <div class="field-group">
              <label class="field-label">Account / Wallet / Card Last 4 Digits</label>
              <input type="text" class="field-input" value="017XXXXXXXX" required />
            </div>
            <button type="submit" class="btn btn-teal" style="width:100%;height:46px;">
              Confirm &amp; Pay ${formatPrice(total)}
            </button>
          </form>
        </div>
      </div>
    `);
  }

  if (state.ui.accessModalSub) {
    const sub = state.ui.accessModalSub;
    parts.push(`
      <div class="modal-backdrop" data-action="close-overlays">
        <div class="modal-card" style="max-width:520px;" onclick="event.stopPropagation()">
          <button type="button" class="modal-close-btn" data-action="close-overlays" aria-label="Close">
            ${ICONS.close}
          </button>
          <span class="status-pill" style="margin-bottom:10px;">Active Subscription</span>
          <h2 style="margin:6px 0 12px;color:var(--ink);">${escapeHtml(sub.productName)}</h2>
          <div style="background:#f8fbfa;border:1px solid #d9ece8;border-radius:10px;padding:16px;margin-bottom:16px;font-size:14px;">
            <div><strong>Plan Duration:</strong> ${escapeHtml(sub.duration)}</div>
            <div style="margin-top:6px;"><strong>Activated Email:</strong> ${escapeHtml(sub.email)}</div>
            <div style="margin-top:6px;"><strong>Valid Until:</strong> ${new Date(sub.expiresAt).toLocaleDateString()}</div>
            <div style="margin-top:6px;"><strong>Access Status:</strong> Ready — 1-Click Cloud Session Active</div>
          </div>
          <p style="font-size:13.5px;color:var(--body);margin:0 0 16px;">
            Need direct activation help or device sync? Message our 24/7 support desk on WhatsApp with Order ID <strong>${escapeHtml(sub.orderId)}</strong>.
          </p>
          <div style="display:flex;gap:10px;">
            <a href="https://wa.me/8801340236113?text=${encodeURIComponent(`Hi MaxTool, I need access support for ${sub.productName} (Order ${sub.orderId})`)}" target="_blank" rel="noopener noreferrer" class="btn btn-teal" style="flex:1;">
              WhatsApp Instant Support
            </a>
            <button type="button" class="btn btn-light" data-action="close-overlays">Close</button>
          </div>
        </div>
      </div>
    `);
  }

  const adminModalHtml = renderAdminModalOverlay();
  if (adminModalHtml) parts.push(adminModalHtml);

  return parts.join("");
}
