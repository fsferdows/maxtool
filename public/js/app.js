import {
  state,
  subscribe,
  notify,
  loadLocal,
  navigate,
  addToCart,
  updateCartQty,
  removeCartItem,
  clearCart,
  toggleWishlist,
  toggleCompare,
  refreshAuth,
  refreshReviews,
  showToast,
  formatRange,
  escapeHtml,
  getCartSubtotal,
} from "./store.js";
import { renderHeader, renderFooter, renderOverlays } from "./components.js";
import {
  renderHomePage,
  renderShopPage,
  renderProductDetailPage,
  renderCartPage,
  renderCheckoutPage,
  renderOrderStatusPage,
  renderLoginPage,
  renderRegisterPage,
  renderLostPasswordPage,
  renderDashboardPage,
  renderWishlistPage,
  renderComparePage,
  renderStaticPage,
  renderCustomerReviewsPage,
} from "./pages.js";
import {
  renderAccessPortalPage,
  renderSessionExpiredPage,
  fetchAccessPortal,
  launchAccessSlot,
} from "./access.js";
import { renderAdminPage, fetchAdminOverview } from "./admin.js";

const orderCache = new Map();
const SEARCH_PHRASES = [
  "Search for ChatGPT Plus",
  "Search for Envato Elements",
  "Search for Udemy Business",
  "Search for Coursera Plus",
  "Search for Semrush Guru",
];
let placeholderIdx = 0;

function normalizePath(p) {
  if (!p || p === "/") return "/";
  return p.replace(/\/+$/, "");
}

async function ensureOrderLoaded(orderId) {
  if (orderCache.has(orderId)) return;
  try {
    const res = await fetch(`/api/orders/${encodeURIComponent(orderId)}`);
    if (res.ok) {
      orderCache.set(orderId, await res.json());
      render();
    }
  } catch {}
}

function isAuthOnlyRoute(path) {
  return (
    path === "/login" ||
    path === "/sign-in" ||
    path === "/register" ||
    path === "/lost-password" ||
    path === "/session-expired" ||
    path === "/access" ||
    path.startsWith("/access/") ||
    path === "/admin" ||
    path.startsWith("/admin/")
  );
}

function render() {
  const path = normalizePath(window.location.pathname);
  const params = new URLSearchParams(window.location.search);

  let pageHtml = "";
  let standaloneAuth = false;

  if (path === "/") {
    pageHtml = renderHomePage();
  } else if (path === "/shop") {
    pageHtml = renderShopPage(null);
  } else if (path.startsWith("/product-category/")) {
    const slug = decodeURIComponent(path.slice("/product-category/".length));
    pageHtml = renderShopPage(slug);
  } else if (path.startsWith("/product/")) {
    const slug = decodeURIComponent(path.slice("/product/".length));
    pageHtml = renderProductDetailPage(slug);
  } else if (path === "/cart") {
    pageHtml = renderCartPage();
  } else if (path === "/checkout") {
    if (state.cart.length === 0) {
      window.history.replaceState({}, "", "/cart");
      pageHtml = renderCartPage();
    } else {
      pageHtml = renderCheckoutPage();
    }
  } else if (path.startsWith("/order-status/")) {
    const orderId = decodeURIComponent(path.slice("/order-status/".length));
    ensureOrderLoaded(orderId);
    pageHtml = renderOrderStatusPage(orderId, orderCache.get(orderId));
  } else if (path === "/login" || path === "/sign-in") {
    if (state.user) {
      if (state.user.role === "admin") {
        window.history.replaceState({}, "", "/admin");
        pageHtml = renderAdminPage("/admin");
      } else {
        window.history.replaceState({}, "", "/my-subscriptions");
        pageHtml = renderDashboardPage("subscriptions");
      }
    } else {
      standaloneAuth = true;
      pageHtml = renderLoginPage();
    }
  } else if (path === "/register") {
    standaloneAuth = true;
    pageHtml = renderRegisterPage();
  } else if (path === "/lost-password") {
    standaloneAuth = true;
    pageHtml = renderLostPasswordPage();
  } else if (path === "/my-subscriptions" || path.startsWith("/my-subscriptions/")) {
    if (params.has("et-wishlist-page")) {
      pageHtml = renderWishlistPage();
    } else if (params.has("et-compare-page")) {
      pageHtml = renderComparePage();
    } else if (!state.user) {
      window.history.replaceState({}, "", "/login");
      standaloneAuth = true;
      pageHtml = renderLoginPage();
    } else {
      const sub = path === "/my-subscriptions/orders"
        ? "orders"
        : path === "/my-subscriptions/edit-account"
        ? "edit-account"
        : "subscriptions";
      pageHtml = renderDashboardPage(sub);
    }
  } else if (path === "/wishlist") {
    pageHtml = renderWishlistPage();
  } else if (path === "/compare") {
    pageHtml = renderComparePage();
  } else if (["/about-us", "/refund-policy", "/privacy-policy", "/terms-and-conditions"].includes(path)) {
    pageHtml = renderStaticPage(path.slice(1));
  } else if (path === "/customer-reviews") {
    pageHtml = renderCustomerReviewsPage();
  } else if (path === "/session-expired") {
    standaloneAuth = true;
    pageHtml = renderSessionExpiredPage();
  } else if (path === "/access" || path.startsWith("/access/")) {
    standaloneAuth = true;
    const slug = decodeURIComponent(path.replace(/^\/access\/?/, ""));
    if (!slug) {
      window.history.replaceState({}, "", "/my-subscriptions");
      pageHtml = renderDashboardPage("subscriptions");
    } else {
      if (!state.accessCache[slug]) {
        fetchAccessPortal(slug);
      }
      pageHtml = renderAccessPortalPage(slug);
    }
  } else if (path === "/admin" || path.startsWith("/admin/")) {
    standaloneAuth = true;
    pageHtml = renderAdminPage(path);
  } else {
    pageHtml = renderHomePage();
  }

  const appEl = document.getElementById("app");
  if (standaloneAuth || isAuthOnlyRoute(normalizePath(window.location.pathname))) {
    appEl.innerHTML = `<main>${pageHtml}</main>`;
  } else {
    appEl.innerHTML = `${renderHeader(path)}<main>${pageHtml}</main>${renderFooter()}`;
  }

  document.getElementById("overlays").innerHTML = renderOverlays();
  updateSearchPlaceholder();
}

function updateSearchPlaceholder() {
  const input = document.getElementById("header-search-input");
  if (input && !input.value) {
    input.placeholder = SEARCH_PHRASES[placeholderIdx];
  }
}

setInterval(() => {
  placeholderIdx = (placeholderIdx + 1) % SEARCH_PHRASES.length;
  updateSearchPlaceholder();
}, 2600);

window.addEventListener("scroll", () => {
  const bar = document.getElementById("sticky-pdp-bar");
  if (bar) {
    if (window.scrollY > 460) bar.classList.add("visible");
    else bar.classList.remove("visible");
  }
});

// Global delegated click handlers
document.addEventListener("click", async (e) => {
  const link = e.target.closest("a[data-link]");
  if (link) {
    e.preventDefault();
    navigate(link.getAttribute("href"));
    return;
  }

  const carouselBtn = e.target.closest("[data-carousel]");
  if (carouselBtn) {
    const id = carouselBtn.dataset.carousel;
    const dir = Number(carouselBtn.dataset.dir || 1);
    const track = document.getElementById(id);
    if (track) track.scrollBy({ left: dir * 480, behavior: "smooth" });
    return;
  }

  const actionEl = e.target.closest("[data-action]");
  if (!actionEl) {
    if (state.ui.deptsOpen && !e.target.closest(".all-depts-wrap")) {
      state.ui.deptsOpen = false;
      notify();
    }
    return;
  }

  const action = actionEl.dataset.action;
  const slug = actionEl.dataset.slug;

  if (action === "open-cart") {
    state.ui.cartOpen = true;
    notify();
  } else if (action === "open-wishlist") {
    state.ui.wishlistOpen = true;
    notify();
  } else if (action === "toggle-depts") {
    state.ui.deptsOpen = !state.ui.deptsOpen;
    notify();
  } else if (action === "toggle-mobile-nav") {
    state.ui.mobileNavOpen = !state.ui.mobileNavOpen;
    notify();
  } else if (action === "close-overlays") {
    state.ui.cartOpen = false;
    state.ui.wishlistOpen = false;
    state.ui.quickViewSlug = null;
    state.ui.epsModalOpen = false;
    state.ui.accessModalSub = null;
    notify();
  } else if (action === "open-quick-view") {
    state.ui.quickViewSlug = slug;
    notify();
  } else if (action === "toggle-wishlist") {
    toggleWishlist(slug);
  } else if (action === "toggle-compare") {
    toggleCompare(slug);
  } else if (action === "clear-compare") {
    state.compare = [];
    notify();
  } else if (action === "pdp-add-to-cart") {
    const prod = state.products.find((p) => p.slug === slug);
    const dur = state.ui.pdpSelectedDurations[slug] || prod?.default_duration;
    addToCart(prod, dur, 1, true);
  } else if (action === "pdp-buy-now") {
    const prod = state.products.find((p) => p.slug === slug);
    const dur = state.ui.pdpSelectedDurations[slug] || prod?.default_duration;
    addToCart(prod, dur, 1, false);
    navigate("/checkout");
  } else if (action === "cart-qty") {
    updateCartQty(Number(actionEl.dataset.index), Number(actionEl.dataset.delta));
  } else if (action === "remove-cart-item") {
    removeCartItem(Number(actionEl.dataset.index));
  } else if (action === "clear-cart") {
    clearCart();
  } else if (action === "remove-coupon") {
    state.coupon = null;
    notify();
  } else if (action === "ai-showcase-filter") {
    state.ui.aiShowcaseFilter = slug;
    state.ui.aiShowcaseLimit = 10;
    notify();
  } else if (action === "ai-showcase-more") {
    state.ui.aiShowcaseLimit += 15;
    notify();
  } else if (action === "shop-view") {
    state.ui.shopViewMode = actionEl.dataset.mode;
    notify();
  } else if (action === "pdp-tab") {
    state.ui.pdpTab = actionEl.dataset.tab;
    notify();
  } else if (action === "toggle-password") {
    const target = document.getElementById(actionEl.dataset.target);
    if (target) target.type = target.type === "password" ? "text" : "password";
  } else if (action === "open-sub-access") {
    state.ui.accessModalSub = state.subscriptions[Number(actionEl.dataset.index)] || null;
    notify();
  } else if (action === "logout") {
    await fetch("/api/auth/logout", { method: "POST" });
    state.user = null;
    state.orders = [];
    state.subscriptions = [];
    state.adminData = null;
    state.accessCache = {};
    showToast("Signed out");
    navigate("/");
  } else if (action === "bypass-ext-gate") {
    state.ui.accessBypassExtension = true;
    notify();
  } else if (action === "download-extension") {
    const href = actionEl.getAttribute("href") || "/api/extension/download/maxtool-extension-v3.6.1.zip";
    const filename = actionEl.dataset.filename || actionEl.getAttribute("download") || "maxtool-extension-v3.6.1.zip";
    if (href.startsWith("/")) {
      e.preventDefault();
      try {
        const res = await fetch(href, { cache: "no-store", credentials: "same-origin" });
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const blob = await res.blob();
        if (!blob || blob.size === 0) throw new Error("Empty ZIP payload");
        const blobUrl = URL.createObjectURL(blob);
        const a = document.createElement("a");
        a.href = blobUrl;
        a.download = filename;
        a.style.display = "none";
        document.body.appendChild(a);
        a.click();
        a.remove();
        setTimeout(() => URL.revokeObjectURL(blobUrl), 5000);
        showToast(`Downloading ${filename}...`, "teal");
      } catch (err) {
        showToast("Download failed — opening direct link...", "error");
        window.location.assign(href);
      }
    }
  } else if (action === "launch-slot") {
    await launchAccessSlot(slug, actionEl.dataset.slotId);
  } else if (action === "refresh-access") {
    await fetchAccessPortal(slug, true);
  } else if (action === "close-access-reveal") {
    state.ui.accessCredentialReveal = null;
    notify();
  } else if (action === "copy-text") {
    const txt = actionEl.dataset.text || "";
    try {
      await navigator.clipboard.writeText(txt);
      showToast("Copied to clipboard!", "teal");
    } catch {
      showToast("Copy ready: " + txt);
    }
  } else if (action === "admin-tab") {
    state.ui.adminTab = actionEl.dataset.tab;
    notify();
  } else if (action === "admin-refresh") {
    await fetchAdminOverview();
    showToast("Admin data refreshed", "teal");
  } else if (action === "admin-set-mode") {
    const res = await fetch("/api/admin/settings", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ fulfillmentMode: actionEl.dataset.mode }),
    });
    if (res.ok) {
      await fetchAdminOverview();
      showToast(`Fulfillment mode set to ${actionEl.dataset.mode}`, "teal");
    }
  } else if (action === "admin-order-filter") {
    state.ui.adminOrderFilter = actionEl.dataset.filter;
    notify();
  } else if (action === "admin-approve-order") {
    const res = await fetch(`/api/admin/orders/${encodeURIComponent(actionEl.dataset.id)}/approve`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({}),
    });
    if (res.ok) {
      await fetchAdminOverview();
      showToast(`Order ${actionEl.dataset.id} approved & access granted!`, "teal");
    }
  } else if (action === "admin-open-approve-custom") {
    state.ui.adminModal = { type: "approve-custom", orderId: actionEl.dataset.id };
    notify();
  } else if (action === "admin-order-status") {
    const res = await fetch(`/api/admin/orders/${encodeURIComponent(actionEl.dataset.id)}/status`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ status: actionEl.dataset.status }),
    });
    if (res.ok) {
      await fetchAdminOverview();
      showToast(`Order updated to ${actionEl.dataset.status}`);
    }
  } else if (action === "admin-select-vault-tool") {
    state.ui.adminSelectedToolSlug = slug;
    notify();
  } else if (action === "admin-open-edit-slot") {
    const idx = Number(actionEl.dataset.index);
    const slot = state.adminData?.toolVault?.[slug]?.slots?.[idx];
    if (slot) {
      state.ui.adminModal = { type: "edit-slot", slug, index: idx, slot };
      notify();
    }
  } else if (action === "admin-slot-delete") {
    const vault = state.adminData?.toolVault?.[slug];
    if (vault) {
      const nextSlots = vault.slots.filter((_, i) => i !== Number(actionEl.dataset.index));
      const res = await fetch(`/api/admin/vault/${encodeURIComponent(slug)}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...vault, slots: nextSlots }),
      });
      if (res.ok) {
        await fetchAdminOverview();
        showToast("Server slot removed");
      }
    }
  } else if (action === "admin-sub-filter") {
    state.ui.adminSubFilter = actionEl.dataset.filter;
    notify();
  } else if (action === "admin-sub-status") {
    const res = await fetch(`/api/admin/subscriptions/${encodeURIComponent(actionEl.dataset.id)}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ status: actionEl.dataset.status }),
    });
    if (res.ok) {
      await fetchAdminOverview();
      showToast(`Subscription updated to ${actionEl.dataset.status}`, "teal");
    }
  } else if (action === "admin-sub-extend") {
    const res = await fetch(`/api/admin/subscriptions/${encodeURIComponent(actionEl.dataset.id)}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ extendDays: 30 }),
    });
    if (res.ok) {
      await fetchAdminOverview();
      showToast("Extended subscription by +30 days", "teal");
    }
  } else if (action === "admin-sub-delete") {
    const res = await fetch(`/api/admin/subscriptions/${encodeURIComponent(actionEl.dataset.id)}`, {
      method: "DELETE",
    });
    if (res.ok) {
      await fetchAdminOverview();
      showToast("Subscription removed");
    }
  } else if (action === "admin-open-grant-modal") {
    state.ui.adminModal = { type: "grant", email: actionEl.dataset.email || "" };
    notify();
  } else if (action === "admin-open-edit-sub") {
    const sub = state.adminData?.subscriptions?.find((s) => s.id === actionEl.dataset.id);
    state.ui.adminModal = { type: "edit-sub", subscription: sub };
    notify();
  } else if (action === "admin-close-modal") {
    state.ui.adminModal = null;
    notify();
  } else if (action === "admin-delete-coupon") {
    const res = await fetch(`/api/admin/coupons/${encodeURIComponent(actionEl.dataset.code)}`, {
      method: "DELETE",
    });
    if (res.ok) {
      await fetchAdminOverview();
      showToast("Coupon deleted");
    }
  }
});

// Change events (dropdowns, range, checkboxes)
document.addEventListener("change", (e) => {
  const el = e.target.closest("[data-action]");
  if (!el) return;
  const action = el.dataset.action;

  if (action === "change-duration") {
    const slug = el.dataset.slug;
    state.ui.pdpSelectedDurations[slug] = el.value;
    notify();
  } else if (action === "shop-per-page") {
    state.ui.shopPerPage = el.value === "all" ? "all" : Number(el.value);
    notify();
  } else if (action === "shop-sort") {
    state.ui.shopSort = el.value;
    notify();
  } else if (action === "shop-rating-toggle") {
    state.ui.shopMinRating = el.checked ? 5 : 0;
    notify();
  } else if (action === "shop-price-range") {
    state.ui.shopPriceMax = Number(el.value);
    notify();
  } else if (action === "admin-slot-status") {
    const slug = el.dataset.slug;
    const idx = Number(el.dataset.index);
    const vault = state.adminData?.toolVault?.[slug];
    if (vault && vault.slots[idx]) {
      const nextSlots = vault.slots.map((s, i) => (i === idx ? { ...s, status: el.value } : s));
      fetch(`/api/admin/vault/${encodeURIComponent(slug)}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...vault, slots: nextSlots }),
      }).then((res) => {
        if (res.ok) {
          fetchAdminOverview();
          showToast(`Slot status set to ${el.value}`, "teal");
        }
      });
    }
  }
});

// Live search input
document.addEventListener("input", (e) => {
  if (e.target.id === "header-search-input") {
    const q = e.target.value.trim().toLowerCase();
    const dd = document.getElementById("search-dropdown");
    if (!dd) return;
    if (!q) {
      dd.classList.remove("open");
      dd.innerHTML = "";
      return;
    }
    const matches = state.products
      .filter((p) => p.name.toLowerCase().includes(q) || p.categories.some((c) => c.name.toLowerCase().includes(q)))
      .slice(0, 7);
    if (matches.length === 0) {
      dd.innerHTML = `<div style="padding:14px;color:var(--muted);font-size:13.5px;">No tools found for "${escapeHtml(q)}"</div>`;
    } else {
      dd.innerHTML = matches
        .map(
          (p) => `
        <a href="/product/${escapeHtml(p.slug)}" class="search-result-item" data-link>
          <img src="${escapeHtml(p.image)}" alt="${escapeHtml(p.name)}" />
          <div class="search-result-meta">
            <div class="search-result-title">${escapeHtml(p.name)}</div>
            <div class="search-result-price">${formatRange(p)}</div>
          </div>
        </a>
      `
        )
        .join("");
    }
    dd.classList.add("open");
  } else if (e.target.id === "admin-vault-search") {
    state.ui.adminVaultSearch = e.target.value;
    notify();
    const el = document.getElementById("admin-vault-search");
    if (el) { el.focus(); el.setSelectionRange(el.value.length, el.value.length); }
  } else if (e.target.id === "admin-sub-search") {
    state.ui.adminSubSearch = e.target.value;
    notify();
    const el = document.getElementById("admin-sub-search");
    if (el) { el.focus(); el.setSelectionRange(el.value.length, el.value.length); }
  }
});

// Form submissions
document.addEventListener("submit", async (e) => {
  const form = e.target;

  if (form.id === "header-search-form") {
    e.preventDefault();
    const q = form.querySelector("#header-search-input")?.value?.trim() || "";
    navigate(q ? `/shop?s=${encodeURIComponent(q)}` : "/shop");
  } else if (form.id === "coupon-form") {
    e.preventDefault();
    const code = form.code.value.trim();
    if (!code) return;
    const res = await fetch("/api/coupons/validate", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ code, subtotal: getCartSubtotal() }),
    });
    const data = await res.json();
    if (!res.ok) {
      showToast(data.error || "Invalid coupon");
    } else {
      state.coupon = data.coupon;
      showToast(`Coupon ${data.coupon.code} applied (${data.coupon.label})!`, "teal");
      notify();
    }
  } else if (form.id === "checkout-form") {
    e.preventDefault();
    state.ui.pendingBilling = {
      firstName: form.firstName.value.trim(),
      lastName: form.lastName.value.trim(),
      phone: form.phone.value.trim(),
      email: form.email.value.trim(),
    };
    state.ui.epsModalOpen = true;
    notify();
  } else if (form.id === "eps-payment-form") {
    e.preventDefault();
    const paymentChannel = form.paymentChannel?.value || "bKash";
    const res = await fetch("/api/orders", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        billing: state.ui.pendingBilling,
        items: state.cart,
        couponCode: state.coupon?.code || null,
        paymentChannel,
      }),
    });
    const data = await res.json();
    if (!res.ok) {
      showToast(data.error || "Payment failed");
      return;
    }
    state.ui.epsModalOpen = false;
    state.ui.pendingBilling = null;
    clearCart();
    await refreshAuth();
    orderCache.set(data.order.id, { order: data.order, subscriptions: data.subscriptions || [] });
    showToast(`Order ${data.order.id} placed successfully!`, "teal");
    navigate(`/order-status/${encodeURIComponent(data.order.id)}`);
  } else if (form.id === "login-form") {
    e.preventDefault();
    const errBox = document.getElementById("auth-error-box");
    const res = await fetch("/api/auth/login", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        email: form.email.value.trim(),
        password: form.password.value,
      }),
    });
    const data = await res.json();
    if (!res.ok) {
      if (errBox) errBox.textContent = data.error || "Login failed";
      return;
    }
    await refreshAuth();
    showToast("Signed in successfully!", "teal");
    if (state.user?.role === "admin" || data.user?.role === "admin") {
      state.adminData = null;
      await fetchAdminOverview();
      navigate("/admin");
    } else {
      navigate("/my-subscriptions");
    }
  } else if (form.id === "register-form") {
    e.preventDefault();
    const errBox = document.getElementById("auth-error-box");
    const res = await fetch("/api/auth/register", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        firstName: form.firstName.value.trim(),
        lastName: form.lastName.value.trim(),
        email: form.email.value.trim(),
        phone: form.phone.value.trim(),
        country: form.country.value,
        password: form.password.value,
      }),
    });
    const data = await res.json();
    if (!res.ok) {
      if (errBox) errBox.textContent = data.error || "Registration failed";
      return;
    }
    await refreshAuth();
    showToast("Account created! Welcome to MaxTool.", "teal");
    navigate("/my-subscriptions");
  } else if (form.id === "forgot-password-form") {
    e.preventDefault();
    const email = form.email.value.trim();
    const res = await fetch("/api/auth/forgot-password", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email }),
    });
    const data = await res.json();
    const statusEl = document.getElementById("reset-code-status");
    const resetForm = document.getElementById("reset-password-form");
    const hiddenEmail = document.getElementById("reset-email-hidden");
    if (statusEl) {
      statusEl.innerHTML = `<div style="padding:10px;background:#eefaf7;border-radius:8px;color:var(--teal);">${escapeHtml(data.message)}${data.demoCode ? ` <strong>Code: ${escapeHtml(data.demoCode)}</strong>` : ""}</div>`;
    }
    if (resetForm && hiddenEmail && data.demoCode) {
      hiddenEmail.value = email;
      resetForm.style.display = "block";
    }
  } else if (form.id === "reset-password-form") {
    e.preventDefault();
    const res = await fetch("/api/auth/reset-password", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        email: form.email.value.trim(),
        code: form.code.value.trim(),
        newPassword: form.newPassword.value,
      }),
    });
    const data = await res.json();
    if (!res.ok) {
      showToast(data.error || "Reset failed");
      return;
    }
    showToast(data.message, "teal");
    navigate("/login");
  } else if (form.id === "account-edit-form") {
    e.preventDefault();
    const res = await fetch("/api/auth/me", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        firstName: form.firstName.value.trim(),
        lastName: form.lastName.value.trim(),
        phone: form.phone.value.trim(),
        country: form.country.value,
        currentPassword: form.currentPassword.value,
        newPassword: form.newPassword.value,
      }),
    });
    const data = await res.json();
    if (!res.ok) {
      showToast(data.error || "Update failed");
      return;
    }
    state.user = data.user;
    showToast("Account details updated!", "teal");
    notify();
  } else if (form.id === "review-form") {
    e.preventDefault();
    const slug = form.productSlug.value;
    const prod = state.products.find((p) => p.slug === slug);
    const res = await fetch("/api/reviews", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        author: form.author.value.trim(),
        rating: Number(form.rating.value),
        comment: form.comment.value.trim(),
        productSlug: slug,
        productName: form.productName?.value || prod?.name || "MaxTool Platform",
      }),
    });
    const data = await res.json();
    if (!res.ok) {
      showToast(data.error || "Could not submit review");
      return;
    }
    await refreshReviews();
    showToast("Thank you! Your review has been published.", "teal");
    notify();
  } else if (form.id === "newsletter-form") {
    e.preventDefault();
    const res = await fetch("/api/newsletter", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email: form.email.value.trim() }),
    });
    const data = await res.json();
    showToast(data.message || data.error || "Subscribed!", res.ok ? "teal" : "default");
    if (res.ok) form.reset();
  } else if (form.id === "admin-login-form") {
    e.preventDefault();
    state.ui.adminAuthError = null;
    const errBox = document.getElementById("admin-auth-err");
    if (errBox) errBox.textContent = "";
    const res = await fetch("/api/auth/login", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        email: form.email.value.trim(),
        password: form.password.value,
      }),
    });
    const data = await res.json();
    if (!res.ok) {
      state.ui.adminAuthError = data.error || "Invalid credentials";
      if (errBox) errBox.textContent = state.ui.adminAuthError;
      return;
    }
    if (data.user?.role !== "admin") {
      await fetch("/api/auth/logout", { method: "POST" }).catch(() => {});
      state.user = null;
      state.ui.adminAuthError = "Access denied. Authorized credentials required.";
      notify();
      return;
    }
    state.ui.adminAuthError = null;
    state.user = data.user;
    state.adminData = null;
    await refreshAuth();
    await fetchAdminOverview();
    showToast("Signed in to Console", "teal");
    notify();
  } else if (form.id === "admin-vault-meta-form") {
    e.preventDefault();
    const slug = form.dataset.slug;
    const vault = state.adminData?.toolVault?.[slug] || { slots: [] };
    const includedTools = [...form.querySelectorAll('input[name="includedTools"]:checked')].map((i) => i.value);
    const res = await fetch(`/api/admin/vault/${encodeURIComponent(slug)}`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        requireExtension: form.requireExtension.checked,
        instructions: form.instructions.value.trim(),
        includedTools: form.querySelector('input[name="includedTools"]') ? includedTools : vault.includedTools,
        slots: vault.slots,
      }),
    });
    if (res.ok) {
      await fetchAdminOverview();
      showToast("Tool vault settings saved!", "teal");
    }
  } else if (form.id === "admin-add-slot-form") {
    e.preventDefault();
    const slug = form.dataset.slug;
    const vault = state.adminData?.toolVault?.[slug] || { requireExtension: true, instructions: "", includedTools: [], slots: [] };
    const newSlot = {
      id: `slot_${slug}_${Date.now()}`,
      label: form.label.value.trim(),
      providerTag: form.providerTag.value.trim() || "Direct",
      accessType: form.accessType.value,
      provideUrl: form.provideUrl.value.trim(),
      email: form.email.value.trim(),
      password: form.password.value.trim(),
      cookieData: form.cookieData ? form.cookieData.value.trim() : "",
      note: form.note.value.trim(),
      status: form.status.value,
    };
    const res = await fetch(`/api/admin/vault/${encodeURIComponent(slug)}`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        ...vault,
        slots: [...(vault.slots || []), newSlot],
      }),
    });
    if (res.ok) {
      form.reset();
      await fetchAdminOverview();
      showToast("New Provide Link / server slot added!", "teal");
    }
  } else if (form.id === "admin-edit-slot-form") {
    e.preventDefault();
    const slug = form.dataset.slug;
    const idx = Number(form.dataset.index);
    const vault = state.adminData?.toolVault?.[slug];
    if (vault && vault.slots[idx]) {
      const updated = {
        ...vault.slots[idx],
        label: form.label.value.trim(),
        providerTag: form.providerTag.value.trim() || "Direct",
        accessType: form.accessType.value,
        provideUrl: form.provideUrl.value.trim(),
        email: form.email.value.trim(),
        password: form.password.value.trim(),
        cookieData: form.cookieData.value.trim(),
        note: form.note.value.trim(),
        status: form.status.value,
      };
      const nextSlots = vault.slots.map((s, i) => (i === idx ? updated : s));
      const res = await fetch(`/api/admin/vault/${encodeURIComponent(slug)}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...vault, slots: nextSlots }),
      });
      if (res.ok) {
        state.ui.adminModal = null;
        await fetchAdminOverview();
        showToast("Server slot updated!", "teal");
      }
    }
  } else if (form.id === "admin-grant-form") {
    e.preventDefault();
    const provideUrl = form.provideUrl.value.trim();
    const emailCred = form.customEmail.value.trim();
    const passCred = form.customPassword.value.trim();
    const note = form.note.value.trim();
    const hasCustom = Boolean(provideUrl || emailCred || passCred || note);

    const res = await fetch("/api/admin/subscriptions/grant", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        email: form.email.value.trim(),
        productSlug: form.productSlug.value,
        duration: form.duration.value,
        customAccess: hasCustom
          ? {
              enabled: true,
              accessType: provideUrl ? "provide_link" : "credentials",
              provideUrl,
              email: emailCred,
              password: passCred,
              note,
            }
          : null,
      }),
    });
    const data = await res.json();
    if (!res.ok) {
      showToast(data.error || "Could not grant access");
      return;
    }
    state.ui.adminModal = null;
    await fetchAdminOverview();
    showToast("Access granted successfully!", "teal");
  } else if (form.id === "admin-approve-custom-form") {
    e.preventDefault();
    const orderId = form.dataset.id;
    const res = await fetch(`/api/admin/orders/${encodeURIComponent(orderId)}/approve`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        customAccess: {
          enabled: form.enabled.checked,
          accessType: form.provideUrl.value.trim() ? "provide_link" : "credentials",
          provideUrl: form.provideUrl.value.trim(),
          email: form.email.value.trim(),
          password: form.password.value.trim(),
          cookieData: form.cookieData.value.trim(),
          note: form.note.value.trim(),
        },
      }),
    });
    if (res.ok) {
      state.ui.adminModal = null;
      await fetchAdminOverview();
      showToast(`Order ${orderId} approved with custom access!`, "teal");
    }
  } else if (form.id === "admin-edit-sub-form") {
    e.preventDefault();
    const subId = form.dataset.id;
    const res = await fetch(`/api/admin/subscriptions/${encodeURIComponent(subId)}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        customAccess: {
          enabled: form.enabled.checked,
          accessType: form.provideUrl.value.trim() ? "provide_link" : "credentials",
          provideUrl: form.provideUrl.value.trim(),
          email: form.email.value.trim(),
          password: form.password.value.trim(),
          cookieData: form.cookieData.value.trim(),
          note: form.note.value.trim(),
        },
      }),
    });
    if (res.ok) {
      state.ui.adminModal = null;
      await fetchAdminOverview();
      showToast("Custom user access saved!", "teal");
    }
  } else if (form.id === "admin-settings-form") {
    e.preventDefault();
    const res = await fetch("/api/admin/settings", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        fulfillmentMode: form.fulfillmentMode.value,
        extensionVersion: form.extensionVersion.value.trim(),
        extensionDownloadUrl: form.extensionDownloadUrl.value.trim(),
        whatsappNumber: form.whatsappNumber.value.trim(),
        accessNoticeBn: form.accessNoticeBn.value.trim(),
      }),
    });
    if (res.ok) {
      await fetchAdminOverview();
      showToast("Global settings saved!", "teal");
    }
  } else if (form.id === "admin-add-coupon-form") {
    e.preventDefault();
    const res = await fetch("/api/admin/coupons", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        code: form.code.value.trim(),
        type: form.type.value,
        value: Number(form.value.value),
      }),
    });
    if (res.ok) {
      form.reset();
      await fetchAdminOverview();
      showToast("Coupon saved!", "teal");
    }
  }
});

window.addEventListener("popstate", render);

async function bootstrap() {
  loadLocal();
  subscribe(render);

  const [catRes] = await Promise.all([
    fetch("/api/catalog"),
    refreshAuth(),
    refreshReviews(),
  ]);
  const catalog = await catRes.json();
  state.products = catalog.products || [];
  state.categories = catalog.categories || [];
  state.pages = catalog.pages || {};

  render();
}

bootstrap();
