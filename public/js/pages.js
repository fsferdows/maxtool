import {
  state,
  formatPrice,
  formatRange,
  escapeHtml,
  getCartSubtotal,
  getCartDiscount,
  getCartTotal,
} from "./store.js";
import { ICONS, renderProductCard, renderCheckoutSteps } from "./components.js";
import { getExtensionDownloadMeta } from "./access.js";

const COUNTRIES = [
  "Bangladesh",
  "India",
  "Pakistan",
  "United States",
  "United Kingdom",
  "Canada",
  "Australia",
  "Malaysia",
  "Singapore",
  "United Arab Emirates",
  "Saudi Arabia",
  "Germany",
];

function getProductBySlug(slug) {
  return state.products.find((p) => p.slug === slug);
}

export function renderHomePage() {
  const cats = state.categories.filter((c) => c.slug !== "uncategorized" && c.image);
  const bestSellingSlugs = [
    "udemy-business",
    "chatgpt-plus",
    "leonardo-ai",
    "learning-package",
    "ai-content-pack",
  ];
  const bestSelling = bestSellingSlugs.map(getProductBySlug).filter(Boolean);

  const writingSlugs = [
    "grok-ai",
    "writerzen-premium",
    "you-com",
    "jenni-ai",
    "cramly-ai",
    "quillbot-premium",
  ];
  const writingTools = writingSlugs.map(getProductBySlug).filter(Boolean);

  // AI & Education Tools showcase filter
  const showcaseCats = [
    { slug: "all", name: "All" },
    { slug: "ai-tools", name: "AI Tools" },
    { slug: "education-tools", name: "Education Tools" },
    { slug: "writing-tools", name: "Writing Tools" },
    { slug: "design-tools", name: "Design Tools" },
  ];
  let showcaseItems = state.products.filter((p) =>
    state.ui.aiShowcaseFilter === "all"
      ? true
      : p.categories.some((c) => c.slug === state.ui.aiShowcaseFilter)
  );
  const totalShowcase = showcaseItems.length;
  showcaseItems = showcaseItems.slice(0, state.ui.aiShowcaseLimit);

  const advantages = [
    { title: "1-Click Instant Access", desc: "Log into your tools immediately with zero technical setup.", icon: "⚡" },
    { title: "User-Friendly Interface", desc: "Clean member dashboard to manage all active plans.", icon: "✨" },
    { title: "99.9% Uptime Guarantee", desc: "Reliable cloud-hosted access whenever you need it.", icon: "🛡️" },
    { title: "Fast Account Delivery", desc: "Automated provisioning and instant email confirmation.", icon: "🚀" },
    { title: "24/7 Customer Support", desc: "Live WhatsApp & email specialists around the clock.", icon: "💬" },
    { title: "Family & Team Sharing", desc: "Flexible multi-seat options for teams and study groups.", icon: "👥" },
    { title: "Multi-Device Login", desc: "Work smoothly across desktop, laptop, tablet, and mobile.", icon: "💻" },
    { title: "Affordable Pricing Plans", desc: "Save up to 98% compared to official retail billing.", icon: "💳" },
  ];

  return `
    <!-- Hero Bento Grid -->
    <section class="hero-section">
      <div class="container">
        <div class="hero-bento">
          <a href="/product/ai-content-pack" class="hero-card hero-card-left" data-link>
            <img src="/images/banners/hero-ai.avif" alt="AI Content Creation Package" />
          </a>
          <a href="/product/learning-package" class="hero-card hero-card-mid" data-link>
            <img src="/images/banners/hero-learning.avif" alt="All-In-One Learning Package" />
          </a>
          <a href="/product/coursera-plus" class="hero-card hero-card-top-right" data-link>
            <img src="/images/banners/hero-coursera.avif" alt="Coursera Plus" />
          </a>
          <a href="/product/udemy-business" class="hero-card hero-card-bot-right" data-link>
            <img src="/images/banners/hero-udemy.avif" alt="Udemy Business" />
          </a>
        </div>
      </div>
    </section>

    <!-- Trust Strip -->
    <section class="trust-strip">
      <div class="container">
        <div class="trust-grid">
          <div class="trust-card">
            <div class="trust-icon">🏷️</div>
            <div class="trust-text">Get up-to <span class="trust-highlight">98% discounts</span> On Premium Tools</div>
          </div>
          <div class="trust-card">
            <div class="trust-icon">💬</div>
            <div class="trust-text">Instant Support, Anytime 24/7</div>
          </div>
          <div class="trust-card">
            <div class="trust-icon">💻</div>
            <div class="trust-text">Seamless Multi-Device Login</div>
          </div>
          <div class="trust-card">
            <div class="trust-icon">🛡️</div>
            <div class="trust-text">Secure &amp; Encrypted Access</div>
          </div>
          <div class="trust-card">
            <div class="trust-icon">💳</div>
            <div class="trust-text">Easy &amp; Secure Payment Options</div>
          </div>
        </div>
      </div>
    </section>

    <!-- Popular Categories -->
    <section class="section-block">
      <div class="container">
        <div class="section-header-center">
          <h2 class="section-title">Popular Categories</h2>
        </div>
        <div class="carousel-wrap">
          <button type="button" class="carousel-nav-btn prev" data-carousel="cat-carousel" data-dir="-1" aria-label="Previous">${ICONS.chevronLeft}</button>
          <div class="carousel-track cols-6" id="cat-carousel">
            ${cats
              .map(
                (c) => `
              <a href="/product-category/${escapeHtml(c.slug)}" class="cat-card" data-link>
                <div class="cat-card-img">
                  <img src="${escapeHtml(c.image)}" alt="${escapeHtml(c.name)}" />
                </div>
                <h4 class="cat-card-title">${escapeHtml(c.name)}</h4>
                <span class="cat-card-count">${c.count} ${c.count === 1 ? "product" : "products"}</span>
              </a>
            `
              )
              .join("")}
          </div>
          <button type="button" class="carousel-nav-btn next" data-carousel="cat-carousel" data-dir="1" aria-label="Next">${ICONS.chevronRight}</button>
        </div>
      </div>
    </section>

    <!-- Best Selling Products -->
    <section class="section-block">
      <div class="container">
        <div class="section-header-center">
          <h2 class="section-title">Best Selling Products</h2>
        </div>
        <div class="carousel-wrap">
          <button type="button" class="carousel-nav-btn prev" data-carousel="bestseller-carousel" data-dir="-1" aria-label="Previous">${ICONS.chevronLeft}</button>
          <div class="carousel-track cols-5" id="bestseller-carousel">
            ${bestSelling.map((p) => renderProductCard(p)).join("")}
          </div>
          <button type="button" class="carousel-nav-btn next" data-carousel="bestseller-carousel" data-dir="1" aria-label="Next">${ICONS.chevronRight}</button>
        </div>
      </div>
    </section>

    <!-- AI & Education Tools Grid -->
    <section class="section-block">
      <div class="container">
        <div class="section-header-row">
          <h2 class="section-title" style="margin:0;">AI &amp; Education Tools</h2>
          <div class="filter-pills">
            ${showcaseCats
              .map(
                (sc) => `
              <button
                type="button"
                class="filter-pill ${state.ui.aiShowcaseFilter === sc.slug ? "active" : ""}"
                data-action="ai-showcase-filter"
                data-slug="${sc.slug}"
              >${sc.name}</button>
            `
              )
              .join("")}
          </div>
        </div>

        <div class="products-grid-5">
          ${showcaseItems.map((p) => renderProductCard(p, true)).join("")}
        </div>

        ${
          totalShowcase > state.ui.aiShowcaseLimit
            ? `<div style="text-align:center;margin-top:26px;">
                <button type="button" class="btn btn-outline" data-action="ai-showcase-more">Load More Tools (${totalShowcase - state.ui.aiShowcaseLimit} remaining)</button>
              </div>`
            : ""
        }
      </div>
    </section>

    <!-- Our Advantages -->
    <section class="advantages-section">
      <div class="container">
        <div class="section-header-center">
          <h2 class="section-title">Our Advantages</h2>
        </div>
        <div class="advantages-grid">
          ${advantages
            .map(
              (a) => `
            <div class="adv-card">
              <div class="adv-icon" style="font-size:22px;">${a.icon}</div>
              <h3 class="adv-title">${a.title}</h3>
              <p class="adv-desc">${a.desc}</p>
            </div>
          `
            )
            .join("")}
        </div>
      </div>
    </section>

    <!-- Most Popular Writing Tools -->
    <section class="section-block">
      <div class="container">
        <div class="section-header-center">
          <h2 class="section-title">Most Popular Writing Tools</h2>
        </div>
        <div class="carousel-wrap">
          <button type="button" class="carousel-nav-btn prev" data-carousel="writing-carousel" data-dir="-1" aria-label="Previous">${ICONS.chevronLeft}</button>
          <div class="carousel-track cols-5" id="writing-carousel">
            ${writingTools.map((p) => renderProductCard(p)).join("")}
          </div>
          <button type="button" class="carousel-nav-btn next" data-carousel="writing-carousel" data-dir="1" aria-label="Next">${ICONS.chevronRight}</button>
        </div>

        <div class="writing-banner">
          <img src="/images/banners/writing-tools.avif" alt="Writing Tools" class="writing-banner-bg" />
          <div class="writing-banner-content">
            <h2>Writing Tools</h2>
            <p>Enhance Your Writing Skills</p>
            <a href="/product-category/writing-tools" class="btn btn-white" data-link>See Category</a>
          </div>
        </div>
      </div>
    </section>

    <!-- Didn't find anything interesting? -->
    <section class="section-block" style="padding-bottom:10px;">
      <div class="container">
        <div class="promo-cta-strip">
          <div>
            <h2>Didn't find anything interesting?</h2>
            <p>Perhaps you will find something among our promotions!</p>
          </div>
          <a href="/shop?sale=1" class="btn btn-white" data-link>All Promotions</a>
        </div>
      </div>
    </section>

    <!-- Newsletter Strip -->
    <section class="newsletter-strip">
      <div class="container newsletter-inner">
        <h2>Get the most interesting offers first to you!</h2>
        <form class="newsletter-form" id="newsletter-form">
          <input type="email" name="email" placeholder="Enter your email address..." required />
          <button type="submit" class="btn btn-teal">Subscribe</button>
        </form>
      </div>
    </section>
  `;
}

export function renderShopPage(categorySlug = null) {
  const params = new URLSearchParams(window.location.search);
  const queryCat = params.get("filter_cat") || categorySlug || "";
  const searchQ = (params.get("s") || "").trim().toLowerCase();
  const isSale = params.get("sale") === "1";
  const isNew = params.get("new") === "1";

  const cats = state.categories.filter((c) => c.slug !== "uncategorized");

  let list = [...state.products];
  if (queryCat) {
    const wanted = queryCat.split(",").map((s) => s.trim()).filter(Boolean);
    list = list.filter((p) => p.categories.some((c) => wanted.includes(c.slug)));
  }
  if (searchQ) {
    list = list.filter(
      (p) =>
        p.name.toLowerCase().includes(searchQ) ||
        p.short_description.toLowerCase().includes(searchQ) ||
        p.categories.some((c) => c.name.toLowerCase().includes(searchQ))
    );
  }
  if (isSale) list = list.filter((p) => p.on_sale);
  if (state.ui.shopMinRating > 0) {
    list = list.filter((p) => Number(p.average_rating || 5) >= state.ui.shopMinRating);
  }
  list = list.filter((p) => Number(p.price_min) <= state.ui.shopPriceMax);

  // Sorting
  if (state.ui.shopSort === "price-asc") {
    list.sort((a, b) => a.price_min - b.price_min);
  } else if (state.ui.shopSort === "price-desc") {
    list.sort((a, b) => b.price_min - a.price_min);
  } else if (state.ui.shopSort === "name") {
    list.sort((a, b) => a.name.localeCompare(b.name));
  } else {
    // Default matches shop.png alphabetical/featured order
    list.sort((a, b) => a.name.localeCompare(b.name));
  }

  const shown =
    state.ui.shopPerPage === "all" ? list : list.slice(0, Number(state.ui.shopPerPage || 12));

  return `
    <div class="container">
      <!-- Circular Category Strip -->
      <div class="shop-cat-strip">
        <a href="/shop" class="shop-cat-bubble ${!queryCat && !isNew && !isSale ? "active" : ""}" data-link>
          <div class="shop-cat-circle">ALL</div>
          <span class="shop-cat-label">Shop All</span>
        </a>
        <a href="/shop?new=1" class="shop-cat-bubble ${isNew ? "active" : ""}" data-link>
          <div class="shop-cat-circle new-circle">NEW</div>
          <span class="shop-cat-label">New Arrivals</span>
        </a>
        <a href="/shop?sale=1" class="shop-cat-bubble ${isSale ? "active" : ""}" data-link>
          <div class="shop-cat-circle sale-circle">SALE</div>
          <span class="shop-cat-label">Sale</span>
        </a>
        ${cats
          .map(
            (c) => `
          <a href="/product-category/${escapeHtml(c.slug)}" class="shop-cat-bubble ${queryCat === c.slug ? "active" : ""}" data-link>
            <div class="shop-cat-circle">
              ${
                c.image
                  ? `<img src="${escapeHtml(c.image)}" alt="${escapeHtml(c.name)}" />`
                  : `<span>${escapeHtml(c.name.slice(0, 3).toUpperCase())}</span>`
              }
            </div>
            <span class="shop-cat-label">${escapeHtml(c.name)}</span>
          </a>
        `
          )
          .join("")}
      </div>

      ${
        searchQ
          ? `<div style="margin-bottom:18px;font-size:15px;">Search results for: <strong>"${escapeHtml(params.get("s"))}"</strong> (${list.length} found) — <a href="/shop" style="color:var(--teal);text-decoration:underline;" data-link>Clear search</a></div>`
          : ""
      }

      <div class="shop-layout">
        <!-- Sidebar -->
        <aside class="shop-sidebar">
          <div class="sidebar-widget">
            <h3>Filter By Rating</h3>
            <label class="rating-filter-row">
              <span class="rating-filter-left">
                <input type="checkbox" data-action="shop-rating-toggle" ${state.ui.shopMinRating === 5 ? "checked" : ""} />
                <span style="display:inline-flex;gap:2px;">${ICONS.star.repeat(5)}</span>
                <span>5</span>
              </span>
              <span class="rating-count-pill">${state.products.length}</span>
            </label>
          </div>

          <div class="sidebar-widget">
            <h3>Max Starting Price: <span style="color:var(--teal);">${formatPrice(state.ui.shopPriceMax)}</span></h3>
            <input
              type="range"
              min="150"
              max="4000"
              step="50"
              value="${state.ui.shopPriceMax}"
              data-action="shop-price-range"
              style="width:100%;accent-color:var(--teal);"
            />
          </div>

          <div class="sidebar-widget">
            <h3>Categories</h3>
            <ul style="list-style:none;padding:0;margin:0;display:flex;flex-direction:column;gap:8px;font-size:14px;">
              <li><a href="/shop" style="${!queryCat ? "color:var(--teal);font-weight:700;" : ""}" data-link>All Products (${state.products.length})</a></li>
              ${cats
                .map(
                  (c) => `
                <li>
                  <a href="/product-category/${escapeHtml(c.slug)}" style="display:flex;justify-content:space-between;${queryCat === c.slug ? "color:var(--teal);font-weight:700;" : ""}" data-link>
                    <span>${escapeHtml(c.name)}</span>
                    <span style="color:var(--muted);">(${c.count})</span>
                  </a>
                </li>
              `
                )
                .join("")}
            </ul>
          </div>
        </aside>

        <!-- Product Grid -->
        <div>
          <div class="shop-toolbar">
            <div class="shop-toolbar-left">
              <button type="button" class="view-toggle-btn ${state.ui.shopViewMode === "grid" ? "active" : ""}" data-action="shop-view" data-mode="grid" title="Grid View">⊞</button>
              <button type="button" class="view-toggle-btn ${state.ui.shopViewMode === "list" ? "active" : ""}" data-action="shop-view" data-mode="list" title="List View">☰</button>
              <span style="font-size:13.5px;color:var(--muted);">Showing ${shown.length} of ${list.length} tools</span>
            </div>

            <div class="shop-toolbar-right">
              <label style="font-size:13.5px;color:var(--muted);">Show</label>
              <select class="shop-select" data-action="shop-per-page">
                <option value="12" ${state.ui.shopPerPage == 12 ? "selected" : ""}>12</option>
                <option value="24" ${state.ui.shopPerPage == 24 ? "selected" : ""}>24</option>
                <option value="all" ${state.ui.shopPerPage === "all" ? "selected" : ""}>All</option>
              </select>

              <select class="shop-select" data-action="shop-sort">
                <option value="default" ${state.ui.shopSort === "default" ? "selected" : ""}>Default sorting</option>
                <option value="price-asc" ${state.ui.shopSort === "price-asc" ? "selected" : ""}>Sort by price: low to high</option>
                <option value="price-desc" ${state.ui.shopSort === "price-desc" ? "selected" : ""}>Sort by price: high to low</option>
                <option value="name" ${state.ui.shopSort === "name" ? "selected" : ""}>Sort by name: A–Z</option>
              </select>
            </div>
          </div>

          ${
            shown.length === 0
              ? `<div style="text-align:center;padding:60px 20px;border:1px solid #eee;border-radius:12px;">
                  <h3>No tools match your filters</h3>
                  <a href="/shop" class="btn btn-teal" data-link>Reset Filters</a>
                </div>`
              : state.ui.shopViewMode === "list"
              ? `<div class="products-list-view">
                  ${shown
                    .map(
                      (p) => `
                    <div class="product-list-row">
                      <a href="/product/${escapeHtml(p.slug)}" data-link>
                        <img src="${escapeHtml(p.image)}" alt="${escapeHtml(p.name)}" />
                      </a>
                      <div>
                        <h3 style="margin:0 0 8px;"><a href="/product/${escapeHtml(p.slug)}" data-link>${escapeHtml(p.name)}</a></h3>
                        <div style="font-size:17px;font-weight:700;color:var(--teal);margin-bottom:10px;">${formatRange(p)}</div>
                        <div style="font-size:14px;color:var(--body);">${p.short_description}</div>
                      </div>
                      <div>
                        <a href="/product/${escapeHtml(p.slug)}" class="btn btn-teal" data-link>Select Options</a>
                      </div>
                    </div>
                  `
                    )
                    .join("")}
                </div>`
              : `<div class="products-grid-4">
                  ${shown.map((p) => renderProductCard(p)).join("")}
                </div>`
          }
        </div>
      </div>
    </div>
  `;
}

export function renderProductDetailPage(slug) {
  const product = getProductBySlug(slug);
  if (!product) {
    return `
      <div class="container" style="padding:80px 24px;text-align:center;">
        <h1>Product Not Found</h1>
        <p>The tool you are looking for could not be found.</p>
        <a href="/shop" class="btn btn-teal" data-link>Back to Shop</a>
      </div>
    `;
  }

  const selectedDuration =
    state.ui.pdpSelectedDurations[product.slug] ||
    product.default_duration ||
    product.variations?.[0]?.duration ||
    "1 Month";
  const variation =
    product.variations?.find((v) => v.duration === selectedDuration) || product.variations?.[0];
  const activePrice = variation ? variation.price : product.price_min;

  const wishActive = state.wishlist.includes(product.slug);
  const compActive = state.compare.includes(product.slug);

  const productReviews = state.reviews.filter((r) => r.productSlug === product.slug);
  const related = state.products
    .filter(
      (p) =>
        p.slug !== product.slug &&
        p.categories.some((c) => product.categories.some((pc) => pc.slug === c.slug))
    )
    .slice(0, 5);

  return `
    <section class="pdp-section">
      <div class="container">
        <div class="pdp-grid">
          <div class="pdp-gallery">
            ${product.on_sale ? `<span class="sale-badge">Sale!</span>` : ""}
            <img src="${escapeHtml(product.image)}" alt="${escapeHtml(product.name)}" />
          </div>

          <div>
            <h1 class="pdp-title">${escapeHtml(product.name)}</h1>

            <div class="pdp-meta-actions">
              <button type="button" class="pdp-meta-btn ${wishActive ? "active" : ""}" data-action="toggle-wishlist" data-slug="${escapeHtml(product.slug)}">
                ${wishActive ? ICONS.heartFill : ICONS.heart}
                <span>${wishActive ? "In Wishlist" : "Add To Wishlist"}</span>
              </button>
              <button type="button" class="pdp-meta-btn ${compActive ? "active" : ""}" data-action="toggle-compare" data-slug="${escapeHtml(product.slug)}">
                ${ICONS.compare}
                <span>${compActive ? "Comparing" : "Compare"}</span>
              </button>
            </div>

            <div class="pdp-price-range">${formatRange(product)}</div>

            <div class="pdp-short-desc">${product.short_description}</div>

            <div class="pdp-variation-box">
              <label class="pdp-variation-label" for="pdp-duration-select">Duration</label>
              <select
                id="pdp-duration-select"
                class="pdp-variation-select"
                data-action="change-duration"
                data-slug="${escapeHtml(product.slug)}"
              >
                ${product.variations
                  .map(
                    (v) =>
                      `<option value="${escapeHtml(v.duration)}" ${
                        v.duration === selectedDuration ? "selected" : ""
                      }>${escapeHtml(v.duration)}</option>`
                  )
                  .join("")}
              </select>
            </div>

            <div class="pdp-selected-price" id="pdp-active-price">${formatPrice(activePrice)}</div>

            <div class="pdp-cta-row">
              <button type="button" class="btn btn-teal pdp-cta-btn" data-action="pdp-add-to-cart" data-slug="${escapeHtml(product.slug)}">
                ${ICONS.cart}
                <span>Add To Cart</span>
              </button>
              <button type="button" class="btn btn-dark pdp-cta-btn" data-action="pdp-buy-now" data-slug="${escapeHtml(product.slug)}">
                <span>Buy Now</span>
              </button>
            </div>

            <div class="pdp-questions-row">
              <div style="font-size:14px;">
                <div>Have any Questions?</div>
                <div>Feel free to <a href="https://wa.me/8801340236113" target="_blank" rel="noopener noreferrer" style="text-decoration:underline;font-weight:600;color:var(--ink);">Get in touch</a></div>
              </div>
              <div class="pdp-social-row">
                <a href="https://facebook.com/maxtoolbd" target="_blank" rel="noopener noreferrer" class="pdp-social-circle" aria-label="Facebook">f</a>
                <a href="https://www.instagram.com/maxtool_io/" target="_blank" rel="noopener noreferrer" class="pdp-social-circle" aria-label="Instagram">ig</a>
                <a href="https://wa.me/8801340236113" target="_blank" rel="noopener noreferrer" class="pdp-social-circle" aria-label="WhatsApp">wa</a>
                <a href="https://www.youtube.com/@MaxToolIO" target="_blank" rel="noopener noreferrer" class="pdp-social-circle" aria-label="YouTube">yt</a>
              </div>
            </div>
          </div>
        </div>

        <!-- Tabs: Description & Reviews -->
        <div class="pdp-tabs">
          <div class="pdp-tab-buttons">
            <button type="button" class="pdp-tab-btn ${state.ui.pdpTab === "description" ? "active" : ""}" data-action="pdp-tab" data-tab="description">
              Description
            </button>
            <button type="button" class="pdp-tab-btn ${state.ui.pdpTab === "reviews" ? "active" : ""}" data-action="pdp-tab" data-tab="reviews">
              Reviews (${productReviews.length})
            </button>
          </div>

          ${
            state.ui.pdpTab === "description"
              ? `<div class="pdp-description-body">${product.description || product.short_description}</div>`
              : `<div style="max-width:760px;">
                  ${
                    productReviews.length === 0
                      ? `<p style="color:var(--muted);">There are no reviews yet for ${escapeHtml(product.name)}. Be the first to review it!</p>`
                      : productReviews
                          .map(
                            (r) => `
                        <div style="border:1px solid #ececec;border-radius:10px;padding:16px;margin-bottom:14px;">
                          <div style="display:flex;justify-content:space-between;margin-bottom:6px;">
                            <strong>${escapeHtml(r.author)}</strong>
                            <span style="color:var(--teal);">${"★".repeat(r.rating)}</span>
                          </div>
                          <p style="margin:0;color:var(--body);">${escapeHtml(r.comment)}</p>
                        </div>
                      `
                          )
                          .join("")
                  }
                  <form id="review-form" style="margin-top:24px;border:1px solid #e6e6e6;border-radius:12px;padding:22px;">
                    <input type="hidden" name="productSlug" value="${escapeHtml(product.slug)}" />
                    <input type="hidden" name="productName" value="${escapeHtml(product.name)}" />
                    <h3 style="margin:0 0 14px;color:var(--ink);">Write a Review</h3>
                    <div class="form-row-2">
                      <div class="field-group">
                        <label class="field-label">Your Name *</label>
                        <input type="text" name="author" class="field-input" required value="${escapeHtml(state.user ? `${state.user.firstName} ${state.user.lastName}`.trim() : "")}" />
                      </div>
                      <div class="field-group">
                        <label class="field-label">Rating *</label>
                        <select name="rating" class="field-input">
                          <option value="5">5 Stars — Excellent</option>
                          <option value="4">4 Stars — Good</option>
                          <option value="3">3 Stars — Average</option>
                          <option value="2">2 Stars — Fair</option>
                          <option value="1">1 Star — Poor</option>
                        </select>
                      </div>
                    </div>
                    <div class="field-group">
                      <label class="field-label">Your Review *</label>
                      <textarea name="comment" class="field-input" style="height:96px;padding:12px;" required placeholder="Share your experience with ${escapeHtml(product.name)}..."></textarea>
                    </div>
                    <button type="submit" class="btn btn-teal">Submit Review</button>
                  </form>
                </div>`
          }
        </div>

        ${
          related.length > 0
            ? `<div style="margin-top:54px;">
                <h2 class="section-title" style="margin-bottom:20px;">Related Tools</h2>
                <div class="products-grid-5">
                  ${related.map((p) => renderProductCard(p)).join("")}
                </div>
              </div>`
            : ""
        }
      </div>
    </section>

    <!-- Sticky Bottom Bar -->
    <div class="sticky-pdp-bar" id="sticky-pdp-bar">
      <div class="container" style="display:flex;align-items:center;justify-content:space-between;gap:16px;">
        <div style="display:flex;align-items:center;gap:12px;">
          <img src="${escapeHtml(product.image)}" alt="${escapeHtml(product.name)}" style="width:44px;height:44px;border-radius:8px;object-fit:cover;" />
          <div>
            <div style="font-weight:700;color:var(--ink);font-size:14.5px;">${escapeHtml(product.name)}</div>
            <div style="font-size:13px;color:var(--teal);">${escapeHtml(selectedDuration)} — ${formatPrice(activePrice)}</div>
          </div>
        </div>
        <div style="display:flex;gap:10px;">
          <button type="button" class="btn btn-teal" data-action="pdp-add-to-cart" data-slug="${escapeHtml(product.slug)}">Add To Cart</button>
          <button type="button" class="btn btn-dark" data-action="pdp-buy-now" data-slug="${escapeHtml(product.slug)}">Buy Now</button>
        </div>
      </div>
    </div>
  `;
}

export function renderCartPage() {
  const subtotal = getCartSubtotal();
  const discount = getCartDiscount();
  const total = getCartTotal();

  return `
    ${renderCheckoutSteps(1)}
    <div class="container">
      ${
        state.cart.length === 0
          ? `<div class="cart-empty-box">
              <div style="font-size:46px;color:var(--ink);">🛒</div>
              <h2>YOUR SHOPPING CART IS EMPTY</h2>
              <p>We invite you to get acquainted with an assortment of our shop. Surely you can find something for yourself!</p>
              <a href="/shop" class="btn btn-dark" data-link>RETURN TO SHOP</a>
            </div>`
          : `<div class="cart-grid">
              <div>
                <table class="cart-table">
                  <thead>
                    <tr>
                      <th>PRODUCT</th>
                      <th>PRICE</th>
                      <th>QUANTITY</th>
                      <th>SUBTOTAL</th>
                    </tr>
                  </thead>
                  <tbody>
                    ${state.cart
                      .map(
                        (item, idx) => `
                      <tr>
                        <td>
                          <div class="cart-prod-cell">
                            <img src="${escapeHtml(item.image)}" alt="${escapeHtml(item.name)}" />
                            <div style="flex:1;">
                              <a href="/product/${escapeHtml(item.slug)}" data-link style="font-weight:700;color:var(--ink);display:block;margin-bottom:3px;">
                                ${escapeHtml(item.name)}
                              </a>
                              <div style="font-size:13px;color:var(--muted);">Duration: ${escapeHtml(item.duration)}</div>
                            </div>
                            <button type="button" data-action="remove-cart-item" data-index="${idx}" style="background:none;border:none;color:#888;cursor:pointer;" title="Remove">
                              ${ICONS.trash}
                            </button>
                          </div>
                        </td>
                        <td>${formatPrice(item.unitPrice)}</td>
                        <td>
                          <div class="qty-stepper">
                            <button type="button" data-action="cart-qty" data-index="${idx}" data-delta="-1">−</button>
                            <span>${item.quantity}</span>
                            <button type="button" data-action="cart-qty" data-index="${idx}" data-delta="1">+</button>
                          </div>
                        </td>
                        <td style="font-weight:600;color:var(--ink);">${formatPrice(item.unitPrice * item.quantity)}</td>
                      </tr>
                    `
                      )
                      .join("")}
                  </tbody>
                </table>

                <div class="cart-actions-row">
                  <form class="coupon-form" id="coupon-form">
                    <input type="text" name="code" placeholder="Coupon code (try MAX10)" value="${escapeHtml(state.coupon?.code || "")}" />
                    <button type="submit">OK</button>
                  </form>
                  <button type="button" class="btn btn-outline" data-action="clear-cart">
                    ${ICONS.trash}
                    <span>Clear Shopping Cart</span>
                  </button>
                </div>
              </div>

              <div class="summary-box">
                <h3>CART TOTALS</h3>
                <div class="summary-row">
                  <span>Subtotal</span>
                  <span>${formatPrice(subtotal)}</span>
                </div>
                ${
                  discount > 0 && state.coupon
                    ? `<div class="summary-row" style="color:var(--teal);font-weight:600;">
                        <span>Coupon (${escapeHtml(state.coupon.code)}) <button type="button" data-action="remove-coupon" style="background:none;border:none;color:#c62828;cursor:pointer;font-size:12px;">[Remove]</button></span>
                        <span>−${formatPrice(discount)}</span>
                      </div>`
                    : ""
                }
                <div class="summary-total-row">
                  <span>TOTAL</span>
                  <span>${formatPrice(total)}</span>
                </div>
                <a href="/checkout" class="btn btn-teal" style="width:100%;height:46px;" data-link>Proceed To Checkout</a>
              </div>
            </div>`
      }
    </div>
  `;
}

export function renderCheckoutPage() {
  if (state.cart.length === 0) {
    return renderCartPage();
  }
  const subtotal = getCartSubtotal();
  const discount = getCartDiscount();
  const total = getCartTotal();

  return `
    ${renderCheckoutSteps(2)}
    <div class="container">
      <form class="checkout-grid" id="checkout-form">
        <div>
          <h3 class="form-section-title">BILLING DETAILS</h3>
          <div class="form-row-2">
            <div class="field-group">
              <label class="field-label">First Name *</label>
              <input type="text" name="firstName" class="field-input" placeholder="First Name" required value="${escapeHtml(state.user?.firstName || "")}" />
            </div>
            <div class="field-group">
              <label class="field-label">Last Name *</label>
              <input type="text" name="lastName" class="field-input" placeholder="Last Name" required value="${escapeHtml(state.user?.lastName || "")}" />
            </div>
          </div>

          <div class="field-group">
            <label class="field-label">Phone *</label>
            <input type="tel" name="phone" class="field-input" placeholder="Phone" required value="${escapeHtml(state.user?.phone || "")}" />
          </div>

          <div class="field-group">
            <label class="field-label">Email Address *</label>
            <input type="email" name="email" class="field-input" placeholder="Email Address" required value="${escapeHtml(state.user?.email || "")}" />
          </div>

          <h3 class="form-section-title" style="margin-top:26px;">PAYMENT</h3>
          <div class="payment-box">
            <div class="payment-header">
              <span>Visa/Mastercard/MFS</span>
              <img src="/images/eps-logo.png" alt="EPS Logo" style="height:24px;width:auto;" />
            </div>
            <div style="display:flex;align-items:center;gap:10px;margin-top:10px;font-size:13.5px;color:var(--body);">
              <img src="/images/eps-logo.png" alt="EPS Logo" style="height:20px;width:auto;" />
              <strong>Pay securely via bKash, Nagad, Rocket, Visa or Mastercard (EPS Gateway)</strong>
            </div>
          </div>

          <p style="font-size:13.5px;color:var(--body);margin-bottom:18px;">
            Your personal data will be used to process your order, support your experience throughout this website, and for other purposes described in our
            <a href="/privacy-policy" style="text-decoration:underline;color:var(--ink);" data-link>privacy policy</a>.
          </p>

          <button type="submit" class="btn btn-dark" style="width:100%;height:48px;font-size:15px;">PLACE ORDER</button>
        </div>

        <div class="summary-box">
          <h3>YOUR ORDER</h3>
          ${state.cart
            .map(
              (item, idx) => `
            <div style="display:flex;gap:12px;padding:12px 0;border-bottom:1px solid #efefef;align-items:flex-start;">
              <img src="${escapeHtml(item.image)}" alt="${escapeHtml(item.name)}" style="width:58px;height:58px;border-radius:8px;object-fit:cover;" />
              <div style="flex:1;">
                <a href="/product/${escapeHtml(item.slug)}" data-link style="font-weight:600;color:var(--ink);display:block;margin-bottom:2px;">
                  ${escapeHtml(item.name)}
                </a>
                <div style="font-size:13.5px;color:var(--body);"><strong>${item.quantity}</strong> &times; ${formatPrice(item.unitPrice)}</div>
                <div style="font-size:13px;color:var(--muted);">Duration: ${escapeHtml(item.duration)}</div>
                <button type="button" data-action="remove-cart-item" data-index="${idx}" style="background:none;border:none;padding:0;margin-top:4px;text-decoration:underline;color:var(--muted);cursor:pointer;font-size:12.5px;">Remove</button>
              </div>
            </div>
          `
            )
            .join("")}

          <div class="summary-row" style="margin-top:8px;">
            <span>Subtotal</span>
            <span>${formatPrice(subtotal)}</span>
          </div>
          ${
            discount > 0 && state.coupon
              ? `<div class="summary-row" style="color:var(--teal);font-weight:600;">
                  <span>Discount (${escapeHtml(state.coupon.code)})</span>
                  <span>−${formatPrice(discount)}</span>
                </div>`
              : ""
          }
          <div class="summary-total-row">
            <span>TOTAL</span>
            <span>${formatPrice(total)}</span>
          </div>
        </div>
      </form>
    </div>
  `;
}

export function renderOrderStatusPage(orderId, orderData) {
  if (!orderData || !orderData.order) {
    return `
      ${renderCheckoutSteps(3)}
      <div class="container" style="padding:60px 24px;text-align:center;">
        <h2>Loading Order ${escapeHtml(orderId)}...</h2>
      </div>
    `;
  }
  const { order, subscriptions } = orderData;
  const isPending = order.status === "Pending Approval";

  return `
    ${renderCheckoutSteps(3)}
    <div class="container" style="padding-bottom:70px;max-width:900px;">
      <div style="background:${isPending ? "#fffbeb" : "#eefaf7"};border:1px solid ${isPending ? "#fde68a" : "#bce4dc"};border-radius:14px;padding:28px;text-align:center;margin-bottom:28px;">
        <div style="font-size:38px;margin-bottom:8px;">${isPending ? "⏳" : "✅"}</div>
        <h1 style="margin:0 0 8px;color:var(--ink);font-size:26px;">
          ${isPending ? "Payment Received — Waiting for Admin Access Grant" : "Thank you! Your order is confirmed"}
        </h1>
        <p style="margin:0;color:var(--body);">Order <strong>${escapeHtml(order.id)}</strong> &bull; Transaction <strong>${escapeHtml(order.transactionId)}</strong> &bull; ${escapeHtml(order.paymentMethod)}</p>
      </div>

      <div class="summary-box" style="margin-bottom:24px;">
        <h3>ORDERED TOOLS &amp; ACCESS STATUS (${subscriptions.length})</h3>
        ${subscriptions
          .map((s) => {
            const pillCls = s.status === "Active" ? "" : s.status === "Pending Approval" ? "pending" : "suspended";
            return `
          <div class="sub-card">
            <div style="display:flex;align-items:center;gap:14px;">
              <img src="${escapeHtml(s.image)}" alt="${escapeHtml(s.productName)}" style="width:54px;height:54px;border-radius:8px;object-fit:cover;" />
              <div>
                <div style="font-weight:700;color:var(--ink);">${escapeHtml(s.productName)}</div>
                <div style="font-size:13px;color:var(--muted);">Duration: ${escapeHtml(s.duration)} &bull; ${s.status === "Active" ? `Expires: ${new Date(s.expiresAt).toLocaleDateString()}` : "Will activate upon Admin approval"}</div>
              </div>
            </div>
            <div style="display:flex;align-items:center;gap:10px;">
              <span class="status-pill ${pillCls}">${escapeHtml(s.status)}</span>
              ${s.status === "Active" ? `<a href="/access/${escapeHtml(s.productSlug)}" class="btn btn-teal" style="padding:7px 14px;font-size:13px;" data-link>Open Access Portal &rarr;</a>` : ""}
            </div>
          </div>
        `;
          })
          .join("")}
        <div style="display:flex;justify-content:space-between;align-items:center;padding-top:12px;border-top:1px solid #eaeaea;flex-wrap:wrap;gap:12px;">
          <div><strong>Total Paid:</strong> ${formatPrice(order.total)}</div>
          <div style="display:flex;gap:10px;">
            <a href="/my-subscriptions" class="btn btn-teal" data-link>Go to My Subscriptions</a>
            <a href="/shop" class="btn btn-outline" data-link>Continue Shopping</a>
          </div>
        </div>
      </div>
    </div>
  `;
}

function renderAuthSplitShell(leftHtml) {
  return `
    <div class="auth-split-page">
      <div class="auth-left">
        <div style="position:absolute;top:22px;left:28px;">
          <a href="/" data-link><img src="/images/logo.svg" alt="MaxTool" style="height:26px;" /></a>
        </div>
        ${leftHtml}
      </div>
      <div class="auth-right">
        <div class="auth-right-top-logo">
          <img src="/images/logo-white.svg" alt="MaxTool" />
        </div>
        <div class="auth-right-content">
          <div class="auth-right-center-logo">
            <img src="/images/logo-white.svg" alt="MaxTool" />
          </div>
          <div class="auth-mission-box">
            Our mission is to make digital tools easy, affordable, and accessible for everyone, helping students, professionals, and businesses grow faster with instant access, friendly support, and reliable service - Anytime, anywhere.
          </div>
          <div class="auth-circle-badge">
            <img src="/images/logo-circle.avif" alt="MaxTool" />
            <span style="font-size:18px;font-weight:600;">MaxTool</span>
          </div>
        </div>
      </div>
    </div>
  `;
}

export function renderLoginPage() {
  return renderAuthSplitShell(`
    <div class="auth-card">
      <h1>Welcome Back!</h1>
      <p class="auth-subtitle">Sign in to access your dashboard and easily manage all your premium tools and services.</p>

      <form id="login-form">
        <div class="field-group">
          <label class="field-label">Username</label>
          <div class="auth-input-wrap">
            <span class="auth-input-icon">${ICONS.user}</span>
            <input type="text" name="email" class="auth-input" placeholder="Enter your email" required />
          </div>
        </div>

        <div class="field-group">
          <label class="field-label">Password</label>
          <div class="auth-input-wrap">
            <span class="auth-input-icon">🔒</span>
            <input type="password" id="login-password-input" name="password" class="auth-input" placeholder="Enter your password" required />
            <button type="button" class="auth-eye-btn" data-action="toggle-password" data-target="login-password-input" aria-label="Show password">
              ${ICONS.eye}
            </button>
          </div>
        </div>

        <div style="text-align:right;margin:8px 0 14px;">
          <a href="/lost-password" style="color:var(--teal-login);font-size:13.5px;font-weight:500;" data-link>Forgot Password?</a>
        </div>

        <div id="auth-error-box" style="color:#c62828;font-size:13.5px;margin-bottom:10px;"></div>

        <button type="submit" class="auth-submit-btn">SIGN IN</button>
      </form>

      <p style="text-align:center;margin-top:20px;font-size:14px;color:var(--body);">
        Don't have an Account? <a href="/register" style="color:var(--teal-login);font-weight:600;" data-link>Sign Up</a>
      </p>
    </div>
  `);
}

export function renderRegisterPage() {
  return renderAuthSplitShell(`
    <div class="auth-card">
      <h1>Create Account</h1>
      <p class="auth-subtitle">Join MaxTool to unlock instant access to premium AI, education, and creative tools.</p>

      <form id="register-form">
        <div class="form-row-2">
          <div class="field-group">
            <label class="field-label">First Name *</label>
            <input type="text" name="firstName" class="field-input" required placeholder="First Name" />
          </div>
          <div class="field-group">
            <label class="field-label">Last Name *</label>
            <input type="text" name="lastName" class="field-input" required placeholder="Last Name" />
          </div>
        </div>

        <div class="field-group">
          <label class="field-label">Email Address *</label>
          <input type="email" name="email" class="field-input" required placeholder="you@example.com" />
        </div>

        <div class="form-row-2">
          <div class="field-group">
            <label class="field-label">Phone</label>
            <input type="tel" name="phone" class="field-input" placeholder="+880..." />
          </div>
          <div class="field-group">
            <label class="field-label">Country *</label>
            <select name="country" class="field-input">
              ${COUNTRIES.map((c) => `<option value="${c}" ${c === "Bangladesh" ? "selected" : ""}>${c}</option>`).join("")}
            </select>
          </div>
        </div>

        <div class="field-group">
          <label class="field-label">Password (min 6 chars) *</label>
          <input type="password" name="password" class="field-input" minlength="6" required placeholder="Create a password" />
        </div>

        <div id="auth-error-box" style="color:#c62828;font-size:13.5px;margin-bottom:10px;"></div>

        <button type="submit" class="auth-submit-btn">REGISTER</button>
      </form>

      <p style="text-align:center;margin-top:20px;font-size:14px;color:var(--body);">
        Already have an account? <a href="/login" style="color:var(--teal-login);font-weight:600;" data-link>Sign In</a>
      </p>
    </div>
  `);
}

export function renderLostPasswordPage() {
  return renderAuthSplitShell(`
    <div class="auth-card">
      <h1>Reset Password</h1>
      <p class="auth-subtitle">Enter your account email to receive a 6-digit password reset code.</p>

      <form id="forgot-password-form">
        <div class="field-group">
          <label class="field-label">Email Address</label>
          <input type="email" name="email" class="field-input" required placeholder="you@example.com" />
        </div>
        <button type="submit" class="auth-submit-btn">SEND RESET CODE</button>
      </form>

      <div id="reset-code-status" style="margin-top:16px;font-size:13.5px;"></div>

      <form id="reset-password-form" style="margin-top:18px;display:none;">
        <input type="hidden" name="email" id="reset-email-hidden" />
        <div class="field-group">
          <label class="field-label">6-Digit Code</label>
          <input type="text" name="code" class="field-input" required placeholder="Enter 6-digit code" />
        </div>
        <div class="field-group">
          <label class="field-label">New Password</label>
          <input type="password" name="newPassword" class="field-input" minlength="6" required placeholder="Enter new password" />
        </div>
        <button type="submit" class="auth-submit-btn">UPDATE PASSWORD</button>
      </form>

      <p style="text-align:center;margin-top:20px;font-size:14px;">
        <a href="/login" style="color:var(--teal-login);font-weight:600;" data-link>Back to Sign In</a>
      </p>
    </div>
  `);
}

export function renderDashboardPage(subRoute = "subscriptions") {
  if (!state.user) {
    return renderLoginPage();
  }
  const dl = getExtensionDownloadMeta();

  return `
    <div class="container">
      <div class="page-teal-hero" style="padding:28px 32px;margin-bottom:28px;text-align:left;display:flex;justify-content:space-between;align-items:center;gap:16px;flex-wrap:wrap;">
        <div>
          <h1 style="font-size:28px;margin-bottom:4px;">Welcome, ${escapeHtml(state.user.firstName)}!</h1>
          <p style="margin:0;">Manage your active subscriptions, orders, and account details from one place.</p>
        </div>
        <a href="${escapeHtml(dl.url)}" class="btn btn-light" style="background:#fff;color:#0b1c6d;font-weight:700;border-radius:10px;padding:10px 16px;" download="${escapeHtml(dl.filename)}" data-action="download-extension" data-filename="${escapeHtml(dl.filename)}">⬇ Download Extension v${escapeHtml(dl.version)}</a>
      </div>

      <div class="dashboard-layout" style="padding-top:0;">
        <nav class="dashboard-nav">
          <a href="/my-subscriptions" class="dashboard-nav-link ${subRoute === "subscriptions" ? "active" : ""}" data-link>⚡ My Subscriptions (${state.subscriptions.length})</a>
          <a href="/my-subscriptions/orders" class="dashboard-nav-link ${subRoute === "orders" ? "active" : ""}" data-link>📦 Orders (${state.orders.length})</a>
          <a href="/my-subscriptions/edit-account" class="dashboard-nav-link ${subRoute === "edit-account" ? "active" : ""}" data-link>👤 Account Details</a>
          <a href="/wishlist" class="dashboard-nav-link" data-link>❤️ Favorites (${state.wishlist.length})</a>
          <a href="${escapeHtml(dl.url)}" class="dashboard-nav-link" download="${escapeHtml(dl.filename)}" data-action="download-extension" data-filename="${escapeHtml(dl.filename)}">⬇ Download Extension v${escapeHtml(dl.version)}</a>
          ${state.user.role === "admin" ? `<a href="/admin" class="dashboard-nav-link" data-link>🛡️ Admin Panel</a>` : ""}
          <button type="button" class="dashboard-nav-link" data-action="logout" style="color:#c62828;">🚪 Sign Out</button>
        </nav>

        <div>
          ${
            subRoute === "orders"
              ? `<div>
                  <h2 style="margin:0 0 18px;color:var(--ink);">Order History</h2>
                  ${
                    state.orders.length === 0
                      ? `<p style="color:var(--muted);">You haven't placed any orders yet. <a href="/shop" style="color:var(--teal);text-decoration:underline;" data-link>Explore our tools</a>.</p>`
                      : state.orders
                          .map(
                            (o) => `
                        <div class="sub-card">
                          <div>
                            <div style="font-weight:700;color:var(--ink);">Order ${escapeHtml(o.id)}</div>
                            <div style="font-size:13px;color:var(--muted);">${new Date(o.createdAt).toLocaleString()} &bull; ${o.items.length} item(s)</div>
                            <div style="font-size:13.5px;margin-top:4px;">${o.items.map((i) => `${escapeHtml(i.name)} (${escapeHtml(i.duration)})`).join(", ")}</div>
                          </div>
                          <div style="text-align:right;">
                            <div style="font-weight:700;color:var(--ink);margin-bottom:6px;">${formatPrice(o.total)}</div>
                            <a href="/order-status/${escapeHtml(o.id)}" class="btn btn-outline" style="padding:6px 14px;font-size:13px;" data-link>View Receipt</a>
                          </div>
                        </div>
                      `
                          )
                          .join("")
                  }
                </div>`
              : subRoute === "edit-account"
              ? `<div>
                  <h2 style="margin:0 0 18px;color:var(--ink);">Account Details</h2>
                  <form id="account-edit-form" style="max-width:560px;">
                    <div class="form-row-2">
                      <div class="field-group">
                        <label class="field-label">First Name</label>
                        <input type="text" name="firstName" class="field-input" value="${escapeHtml(state.user.firstName)}" required />
                      </div>
                      <div class="field-group">
                        <label class="field-label">Last Name</label>
                        <input type="text" name="lastName" class="field-input" value="${escapeHtml(state.user.lastName)}" />
                      </div>
                    </div>
                    <div class="field-group">
                      <label class="field-label">Email Address</label>
                      <input type="email" class="field-input" value="${escapeHtml(state.user.email)}" disabled />
                    </div>
                    <div class="field-group">
                      <label class="field-label">Phone</label>
                      <input type="tel" name="phone" class="field-input" value="${escapeHtml(state.user.phone || "")}" />
                    </div>
                    <div class="field-group">
                      <label class="field-label">Country</label>
                      <select name="country" class="field-input">
                        ${COUNTRIES.map((c) => `<option value="${c}" ${c === state.user.country ? "selected" : ""}>${c}</option>`).join("")}
                      </select>
                    </div>
                    <hr style="border:none;border-top:1px solid #eee;margin:22px 0;" />
                    <h3 style="margin:0 0 12px;color:var(--ink);font-size:16px;">Change Password (optional)</h3>
                    <div class="field-group">
                      <label class="field-label">Current Password</label>
                      <input type="password" name="currentPassword" class="field-input" />
                    </div>
                    <div class="field-group">
                      <label class="field-label">New Password</label>
                      <input type="password" name="newPassword" class="field-input" minlength="6" />
                    </div>
                    <button type="submit" class="btn btn-teal">Save Changes</button>
                  </form>
                </div>`
              : `<div>
                  <h2 style="margin:0 0 18px;color:var(--ink);">Active Subscriptions</h2>
                  ${
                    state.subscriptions.length === 0
                      ? `<div style="border:1px solid #eee;border-radius:12px;padding:34px;text-align:center;">
                          <p style="margin:0 0 16px;color:var(--muted);">No active tool subscriptions yet.</p>
                          <a href="/shop" class="btn btn-teal" data-link>Browse Premium Tools</a>
                        </div>`
                      : state.subscriptions
                          .map((s) => {
                            const isActive = s.status === "Active";
                            const pillCls = isActive ? "" : s.status === "Pending Approval" ? "pending" : "suspended";
                            return `
                        <div class="sub-card">
                          <div style="display:flex;align-items:center;gap:14px;">
                            <img src="${escapeHtml(s.image)}" alt="${escapeHtml(s.productName)}" style="width:60px;height:60px;border-radius:10px;object-fit:cover;" />
                            <div>
                              <div style="font-weight:700;color:var(--ink);font-size:15.5px;">${escapeHtml(s.productName)}</div>
                              <div style="font-size:13px;color:var(--muted);">Plan: ${escapeHtml(s.duration)} &bull; Expires: ${new Date(s.expiresAt).toLocaleDateString()}</div>
                              ${s.deliveryNote ? `<div style="font-size:12.5px;color:var(--body);margin-top:3px;">${escapeHtml(s.deliveryNote)}</div>` : ""}
                            </div>
                          </div>
                          <div style="display:flex;align-items:center;gap:12px;">
                            <span class="status-pill ${pillCls}">${escapeHtml(s.status)}</span>
                            ${
                              isActive
                                ? `<a href="/access/${escapeHtml(s.productSlug)}" class="btn btn-teal" style="padding:8px 16px;font-size:13.5px;" data-link>Open Access Portal &rarr;</a>`
                                : `<a href="/access/${escapeHtml(s.productSlug)}" class="btn btn-light" style="padding:8px 16px;font-size:13.5px;" data-link>Check Status</a>`
                            }
                          </div>
                        </div>
                      `;
                          })
                          .join("")
                  }
                </div>`
          }
        </div>
      </div>
    </div>
  `;
}

export function renderWishlistPage() {
  const items = state.products.filter((p) => state.wishlist.includes(p.slug));
  return `
    <div class="container" style="padding:36px 24px 70px;">
      <h1 style="margin:0 0 22px;color:var(--ink);">My Favorites (${items.length})</h1>
      ${
        items.length === 0
          ? `<div class="cart-empty-box">
              <h2>YOUR FAVORITES LIST IS EMPTY</h2>
              <p>Save your favorite AI and education tools here for quick access.</p>
              <a href="/shop" class="btn btn-teal" data-link>Browse Shop</a>
            </div>`
          : `<div class="products-grid-4">${items.map((p) => renderProductCard(p, true)).join("")}</div>`
      }
    </div>
  `;
}

export function renderComparePage() {
  const items = state.products.filter((p) => state.compare.includes(p.slug));
  return `
    <div class="container" style="padding:36px 24px 70px;">
      <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:24px;">
        <h1 style="margin:0;color:var(--ink);">Compare Tools (${items.length})</h1>
        ${items.length > 0 ? `<button type="button" class="btn btn-outline" data-action="clear-compare">Clear All</button>` : ""}
      </div>
      ${
        items.length === 0
          ? `<div class="cart-empty-box">
              <h2>NO TOOLS TO COMPARE</h2>
              <p>Click the Compare icon on any product card to compare plans and pricing side-by-side.</p>
              <a href="/shop" class="btn btn-teal" data-link>Browse Shop</a>
            </div>`
          : `<div style="overflow-x:auto;">
              <table class="cart-table">
                <thead>
                  <tr>
                    <th>Attribute</th>
                    ${items.map((p) => `<th><a href="/product/${escapeHtml(p.slug)}" data-link>${escapeHtml(p.name)}</a></th>`).join("")}
                  </tr>
                </thead>
                <tbody>
                  <tr>
                    <td><strong>Preview</strong></td>
                    ${items.map((p) => `<td><img src="${escapeHtml(p.image)}" alt="${escapeHtml(p.name)}" style="width:110px;height:110px;border-radius:10px;object-fit:cover;" /></td>`).join("")}
                  </tr>
                  <tr>
                    <td><strong>Price Range</strong></td>
                    ${items.map((p) => `<td style="color:var(--teal);font-weight:700;">${formatRange(p)}</td>`).join("")}
                  </tr>
                  <tr>
                    <td><strong>Durations</strong></td>
                    ${items.map((p) => `<td>${p.variations.map((v) => `${escapeHtml(v.duration)} (${formatPrice(v.price)})`).join("<br/>")}</td>`).join("")}
                  </tr>
                  <tr>
                    <td><strong>Categories</strong></td>
                    ${items.map((p) => `<td>${p.categories.map((c) => escapeHtml(c.name)).join(", ")}</td>`).join("")}
                  </tr>
                  <tr>
                    <td><strong>Action</strong></td>
                    ${items
                      .map(
                        (p) => `<td>
                          <a href="/product/${escapeHtml(p.slug)}" class="btn btn-teal" style="padding:8px 14px;font-size:13px;" data-link>Select Plan</a>
                          <button type="button" data-action="toggle-compare" data-slug="${escapeHtml(p.slug)}" style="display:block;margin-top:8px;background:none;border:none;color:#c62828;cursor:pointer;font-size:12.5px;">Remove</button>
                        </td>`
                      )
                      .join("")}
                  </tr>
                </tbody>
              </table>
            </div>`
      }
    </div>
  `;
}

export function renderStaticPage(slug) {
  const page = state.pages[slug];
  if (!page) {
    return `<div class="container" style="padding:70px 24px;"><h1>Page Not Found</h1></div>`;
  }

  const intros = {
    "about-us":
      "Welcome to MaxTool, your trusted destination for premium digital tools and services, tailored to meet your personal and professional needs. MaxTool is a sub-brand of Dreams Tool, a Bangladesh-based company dedicated to making top-tier digital resources more accessible to everyone, offering a wide range of tools across education, entertainment, productivity, and more—all at an affordable price.",
    "refund-policy":
      "At MaxTool, we always try to give you the best service and smooth digital experience. We know that sometimes things may not work out as expected, and that’s why we have a simple and fair refund policy in place. This policy is here to protect both you and us, and to make sure everything is clear before you make a purchase. Please read the terms below carefully so you know when and how refunds are given, and what to expect if something goes wrong. We’re here to help—always!",
    "privacy-policy":
      "MaxTool is committed to protecting your privacy and ensuring your personal information is handled securely and responsibly.",
    "terms-and-conditions":
      "These Terms and Conditions govern your use of our platform and services, including access to premium digital tools for education, productivity, creativity, and entertainment.",
  };

  // Strip duplicate hero heading/intro from raw WP content so layout stays crisp like screenshots
  let bodyHtml = page.content || "";
  bodyHtml = bodyHtml.replace(/<h1[^>]*>[\s\S]*?<\/h1>/i, "");

  return `
    <div class="container">
      <div class="page-teal-hero">
        <h1>${escapeHtml(page.title)}</h1>
        <p>${escapeHtml(intros[slug] || "")}</p>
      </div>
      <div class="policy-content-wrap">
        ${bodyHtml}
      </div>
    </div>
  `;
}

export function renderCustomerReviewsPage() {
  const avg = state.reviews.length
    ? (state.reviews.reduce((s, r) => s + r.rating, 0) / state.reviews.length).toFixed(1)
    : "5.0";

  return `
    <div class="container">
      <div class="page-teal-hero">
        <h1>Customer Reviews</h1>
        <p>See what students, freelancers, creators, and teams across Bangladesh say about MaxTool’s instant delivery and 24/7 WhatsApp support.</p>
        <div style="margin-top:16px;font-size:20px;font-weight:700;">★★★★★ ${avg} / 5.0 (${state.reviews.length} Verified Reviews)</div>
      </div>

      <div style="display:grid;grid-template-columns:1.35fr 0.9fr;gap:32px;padding-bottom:70px;align-items:start;">
        <div>
          ${state.reviews
            .map(
              (r) => `
            <div style="border:1px solid #eaeaea;border-radius:12px;padding:20px;margin-bottom:16px;background:var(--white);">
              <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:8px;flex-wrap:wrap;gap:8px;">
                <div>
                  <strong style="color:var(--ink);font-size:15.5px;">${escapeHtml(r.author)}</strong>
                  <span class="status-pill" style="margin-left:8px;">Verified Customer</span>
                </div>
                <div style="color:var(--teal);font-size:15px;">${"★".repeat(r.rating)}</div>
              </div>
              <div style="font-size:13px;color:var(--teal);font-weight:600;margin-bottom:6px;">${escapeHtml(r.productName)}</div>
              <p style="margin:0;color:var(--body);line-height:1.6;">${escapeHtml(r.comment)}</p>
            </div>
          `
            )
            .join("")}
        </div>

        <form id="review-form" class="summary-box">
          <h3>SHARE YOUR REVIEW</h3>
          <div class="field-group">
            <label class="field-label">Your Name *</label>
            <input type="text" name="author" class="field-input" required placeholder="Full Name" />
          </div>
          <div class="field-group">
            <label class="field-label">Tool Purchased *</label>
            <select name="productSlug" class="field-input">
              ${state.products.map((p) => `<option value="${escapeHtml(p.slug)}">${escapeHtml(p.name)}</option>`).join("")}
            </select>
          </div>
          <div class="field-group">
            <label class="field-label">Rating *</label>
            <select name="rating" class="field-input">
              <option value="5">5 Stars — Excellent</option>
              <option value="4">4 Stars — Good</option>
              <option value="3">3 Stars — Average</option>
            </select>
          </div>
          <div class="field-group">
            <label class="field-label">Review *</label>
            <textarea name="comment" class="field-input" style="height:100px;padding:12px;" required placeholder="Tell us about your experience..."></textarea>
          </div>
          <button type="submit" class="btn btn-teal" style="width:100%;">Submit Review</button>
        </form>
      </div>
    </div>
  `;
}
