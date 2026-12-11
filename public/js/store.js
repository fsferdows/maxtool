const STORAGE_KEY = "maxtool_store_v1";

export const state = {
  products: [],
  categories: [],
  pages: {},
  reviews: [],
  user: null,
  orders: [],
  subscriptions: [],
  cart: [],
  coupon: null,
  wishlist: [],
  compare: [],
  ui: {
    cartOpen: false,
    wishlistOpen: false,
    deptsOpen: false,
    mobileNavOpen: false,
    quickViewSlug: null,
    epsModalOpen: false,
    pendingBilling: null,
    accessModalSub: null,
    aiShowcaseFilter: "all",
    aiShowcaseLimit: 10,
    shopViewMode: "grid",
    shopPerPage: 12,
    shopSort: "default",
    shopMinRating: 0,
    shopPriceMax: 4000,
    pdpTab: "description",
    pdpSelectedDurations: {},
    dashboardTab: "subscriptions",
    accessBypassExtension: false,
    accessCredentialReveal: null,
    adminTab: "overview",
    adminOrderFilter: "all",
    adminSubFilter: "all",
    adminSubSearch: "",
    adminSelectedToolSlug: "semrush-guru",
    adminVaultSearch: "",
    adminModal: null,
  },
  adminData: null,
  accessCache: {},
};

const listeners = new Set();

export function subscribe(fn) {
  listeners.add(fn);
  return () => listeners.delete(fn);
}

export function notify() {
  saveLocal();
  for (const fn of listeners) fn();
}

export function loadLocal() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return;
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed.cart)) state.cart = parsed.cart;
    if (parsed.coupon) state.coupon = parsed.coupon;
    if (Array.isArray(parsed.wishlist)) state.wishlist = parsed.wishlist;
    if (Array.isArray(parsed.compare)) state.compare = parsed.compare;
  } catch {}
}

export function saveLocal() {
  try {
    localStorage.setItem(
      STORAGE_KEY,
      JSON.stringify({
        cart: state.cart,
        coupon: state.coupon,
        wishlist: state.wishlist,
        compare: state.compare,
      })
    );
  } catch {}
}

export function formatPrice(amount) {
  const num = Number(amount || 0);
  const formatted = num.toLocaleString("en-US", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
  return `${formatted}৳`;
}

export function formatRange(product) {
  if (!product) return "";
  if (product.price_min === product.price_max) return formatPrice(product.price_min);
  return `${formatPrice(product.price_min)} – ${formatPrice(product.price_max)}`;
}

export function escapeHtml(str = "") {
  return String(str)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

export function showToast(message, variant = "default") {
  const container = document.getElementById("toast-container");
  if (!container) return;
  const el = document.createElement("div");
  el.className = `toast-msg ${variant === "teal" ? "teal" : ""}`;
  el.textContent = message;
  container.appendChild(el);
  setTimeout(() => {
    el.style.opacity = "0";
    el.style.transition = "opacity 0.25s ease";
    setTimeout(() => el.remove(), 260);
  }, 2800);
}

export function navigate(to) {
  state.ui.deptsOpen = false;
  state.ui.mobileNavOpen = false;
  state.ui.cartOpen = false;
  state.ui.wishlistOpen = false;
  state.ui.quickViewSlug = null;
  if (window.location.pathname + window.location.search !== to) {
    window.history.pushState({}, "", to);
  }
  window.scrollTo({ top: 0, behavior: "instant" });
  notify();
}

export function getCartSubtotal() {
  return state.cart.reduce((sum, item) => sum + Number(item.unitPrice) * Number(item.quantity), 0);
}

export function getCartDiscount() {
  const sub = getCartSubtotal();
  if (!state.coupon) return 0;
  if (state.coupon.type === "percent") {
    return Math.min(sub, Math.round((sub * state.coupon.value) / 100));
  }
  return Math.min(sub, Number(state.coupon.value || 0));
}

export function getCartTotal() {
  return Math.max(0, getCartSubtotal() - getCartDiscount());
}

export function getCartCount() {
  return state.cart.reduce((sum, item) => sum + Number(item.quantity), 0);
}

export function addToCart(product, duration, quantity = 1, openDrawer = true) {
  if (!product) return;
  const chosenDuration = duration || product.default_duration || product.variations?.[0]?.duration || "1 Month";
  const variation =
    product.variations?.find((v) => v.duration === chosenDuration) || product.variations?.[0];
  const unitPrice = variation ? Number(variation.price) : Number(product.price_min);

  const existing = state.cart.find(
    (c) => c.slug === product.slug && c.duration === chosenDuration
  );
  if (existing) {
    existing.quantity += quantity;
  } else {
    state.cart.push({
      slug: product.slug,
      name: product.name,
      image: product.image,
      duration: chosenDuration,
      unitPrice,
      quantity,
    });
  }
  if (openDrawer) state.ui.cartOpen = true;
  showToast(`Added "${product.name}" (${chosenDuration}) to cart`, "teal");
  notify();
}

export function updateCartQty(index, delta) {
  const item = state.cart[index];
  if (!item) return;
  item.quantity += delta;
  if (item.quantity <= 0) state.cart.splice(index, 1);
  if (state.cart.length === 0) state.coupon = null;
  notify();
}

export function removeCartItem(index) {
  state.cart.splice(index, 1);
  if (state.cart.length === 0) state.coupon = null;
  notify();
}

export function clearCart() {
  state.cart = [];
  state.coupon = null;
  notify();
}

export function toggleWishlist(slug) {
  const idx = state.wishlist.indexOf(slug);
  if (idx >= 0) {
    state.wishlist.splice(idx, 1);
    showToast("Removed from Favorites");
  } else {
    state.wishlist.push(slug);
    showToast("Added to Favorites", "teal");
  }
  notify();
}

export function toggleCompare(slug) {
  const idx = state.compare.indexOf(slug);
  if (idx >= 0) {
    state.compare.splice(idx, 1);
    showToast("Removed from Compare");
  } else {
    if (state.compare.length >= 4) {
      showToast("Compare supports up to 4 products at once");
      return;
    }
    state.compare.push(slug);
    showToast("Added to Compare", "teal");
  }
  notify();
}

export async function refreshAuth() {
  try {
    const res = await fetch("/api/auth/me");
    const data = await res.json();
    state.user = data.user || null;
    state.orders = data.orders || [];
    state.subscriptions = data.subscriptions || [];
  } catch {
    state.user = null;
  }
}

export async function refreshReviews() {
  try {
    const res = await fetch("/api/reviews");
    const data = await res.json();
    state.reviews = data.reviews || [];
  } catch {}
}
