import crypto from "node:crypto";
import { readStore, writeStore, loadCatalog, TOOL_OFFICIAL_URLS } from "./db.mjs";
import {
  hashPassword,
  verifyPassword,
  createSessionToken,
  verifySessionToken,
  parseCookies,
  SESSION_COOKIE,
  sessionCookieHeader,
  clearSessionCookieHeader,
} from "./auth.mjs";

function sendJson(res, status, data, extraHeaders = {}) {
  const body = JSON.stringify(data);
  res.writeHead(status, {
    "Content-Type": "application/json; charset=utf-8",
    "Cache-Control": "no-store",
    ...extraHeaders,
  });
  res.end(body);
}

async function readBody(req) {
  const chunks = [];
  for await (const chunk of req) chunks.push(chunk);
  const raw = Buffer.concat(chunks).toString("utf8");
  if (!raw) return {};
  return JSON.parse(raw);
}

function getSessionUser(req, store) {
  const cookies = parseCookies(req.headers.cookie || "");
  const payload = verifySessionToken(cookies[SESSION_COOKIE]);
  if (!payload) return null;
  return store.users.find((u) => u.id === payload.uid) || null;
}

function sanitizeUser(u) {
  if (!u) return null;
  return {
    id: u.id,
    firstName: u.firstName,
    lastName: u.lastName,
    email: u.email,
    phone: u.phone || "",
    country: u.country || "Bangladesh",
    role: u.role || "customer",
    createdAt: u.createdAt,
  };
}

function durationToDays(duration = "") {
  const str = String(duration);
  if (/lifetime/i.test(str)) return 36500;
  const m = str.match(/(\d+)/);
  const months = m ? parseInt(m[1], 10) : 1;
  if (months >= 12) return 365;
  return Math.max(1, months) * 30;
}

export function calculateDiscount(subtotal, code, couponsList = []) {
  if (!code) return { discount: 0, coupon: null };
  const normalized = String(code).trim().toUpperCase();
  const c = couponsList.find((item) => item.code.toUpperCase() === normalized && item.active !== false);
  if (!c) return { discount: 0, coupon: null };
  let discount = c.type === "percent" ? Math.round((subtotal * c.value) / 100) : Number(c.value || 0);
  discount = Math.min(subtotal, Math.max(0, discount));
  return { discount, coupon: c };
}

function findUserSubscriptionForTool(store, user, slug) {
  const email = user.email.toLowerCase();
  const userSubs = store.subscriptions.filter(
    (s) => s.userId === user.id || (s.email && s.email.toLowerCase() === email)
  );
  const now = Date.now();

  const isNotExpired = (s) => !s.expiresAt || new Date(s.expiresAt).getTime() > now;

  // 1. Direct active subscription
  const directActive = userSubs.find(
    (s) => s.productSlug === slug && s.status === "Active" && isNotExpired(s)
  );
  if (directActive) return { subscription: directActive, grantedViaBundle: null };

  // 2. Bundle active subscription whose vault.includedTools includes this tool
  for (const s of userSubs) {
    if (s.status !== "Active" || !isNotExpired(s)) continue;
    const bundleVault = store.toolVault?.[s.productSlug];
    if (bundleVault && Array.isArray(bundleVault.includedTools) && bundleVault.includedTools.includes(slug)) {
      return { subscription: s, grantedViaBundle: s.productName };
    }
  }

  // 3. Pending or Suspended direct or bundle subscription (so we can return accurate status code)
  const pendingOrOther = userSubs.find((s) => {
    if (s.productSlug === slug) return true;
    const bundleVault = store.toolVault?.[s.productSlug];
    return bundleVault && Array.isArray(bundleVault.includedTools) && bundleVault.includedTools.includes(slug);
  });
  if (pendingOrOther) return { subscription: pendingOrOther, grantedViaBundle: null };

  return { subscription: null, grantedViaBundle: null };
}

function parseSessionPayload(rawCookieData) {
  if (!rawCookieData || !String(rawCookieData).trim()) {
    return { cookies: [], localStorage: {}, sessionStorage: {} };
  }
  try {
    const parsed = JSON.parse(String(rawCookieData).trim());
    if (Array.isArray(parsed)) {
      return { cookies: parsed, localStorage: {}, sessionStorage: {} };
    }
    if (parsed && typeof parsed === "object") {
      return {
        cookies: Array.isArray(parsed.cookies) ? parsed.cookies : [],
        localStorage:
          parsed.localStorage && typeof parsed.localStorage === "object" && !Array.isArray(parsed.localStorage)
            ? parsed.localStorage
            : {},
        sessionStorage:
          parsed.sessionStorage && typeof parsed.sessionStorage === "object" && !Array.isArray(parsed.sessionStorage)
            ? parsed.sessionStorage
            : {},
      };
    }
  } catch {}
  return { cookies: [], localStorage: {}, sessionStorage: {} };
}

function buildVaultReadiness(toolVault = {}) {
  const readiness = {};
  for (const [slug, vault] of Object.entries(toolVault)) {
    let cookieCount = 0;
    let localStorageCount = 0;
    let hasCredentials = false;
    for (const sl of vault?.slots || []) {
      if (sl.status === "offline") continue;
      const { cookies, localStorage } = parseSessionPayload(sl.cookieData);
      cookieCount += cookies.length;
      localStorageCount += Object.keys(localStorage).length;
      if (sl.email && sl.password) hasCredentials = true;
    }
    readiness[slug] = {
      slug,
      ready: cookieCount > 0 || localStorageCount > 0 || hasCredentials,
      cookieCount,
      localStorageCount,
      hasCredentials,
    };
  }
  return readiness;
}

// Create a valid ZIP archive containing the full working Manifest V3 MaxTool Browser Extension
function buildExtensionZipBuffer(version = "3.6.1", products = []) {
  const toolOptions = products.map((p) => ({
    slug: p.slug,
    name: p.name,
    url: TOOL_OFFICIAL_URLS[p.slug] || "https://chatgpt.com/",
  }));

  const manifestJson = JSON.stringify(
    {
      manifest_version: 3,
      name: "MaxTool Access Helper",
      version,
      description: "Official MaxTool 1-click Pro session helper for active subscriptions.",
      permissions: ["cookies", "tabs", "storage", "activeTab", "scripting"],
      host_permissions: ["https://*/*", "http://localhost/*", "http://127.0.0.1/*"],
      background: {
        service_worker: "background.js",
      },
      content_scripts: [
        {
          matches: ["http://127.0.0.1/*", "http://localhost/*"],
          js: ["content.js"],
          run_at: "document_start",
        },
      ],
      action: {
        default_popup: "popup.html",
        default_title: "MaxTool Access Helper",
      },
    },
    null,
    2
  );

  const contentJs = `(() => {
  const EXT_VERSION = ${JSON.stringify(version)};
  try {
    document.documentElement.dataset.maxtoolExtVersion = EXT_VERSION;
  } catch {}

  function announceReady() {
    window.postMessage({ type: "MAXTOOL_EXT_READY", version: EXT_VERSION }, "*");
  }

  announceReady();

  window.addEventListener("message", (event) => {
    if (event.source !== window || !event.data || typeof event.data !== "object") return;
    if (event.data.type === "MAXTOOL_EXT_PING") {
      try {
        document.documentElement.dataset.maxtoolExtVersion = EXT_VERSION;
      } catch {}
      announceReady();
      return;
    }
    if (event.data.type === "MAXTOOL_LAUNCH_SESSION") {
      const { requestId, targetUrl, cookies, localStorage, sessionStorage, toolName } = event.data;
      chrome.runtime.sendMessage(
        { type: "MAXTOOL_LAUNCH_SESSION", targetUrl, cookies, localStorage, sessionStorage, toolName },
        (response) => {
          const err = chrome.runtime.lastError;
          window.postMessage(
            {
              type: "MAXTOOL_LAUNCH_RESULT",
              requestId,
              ok: err ? false : Boolean(response?.ok),
              error: err ? err.message : response?.error || null,
              cleared: response?.cleared || 0,
              injected: response?.injected || 0,
              failed: response?.failed || 0,
              localStorageCount: response?.localStorageCount || 0,
              sessionStorageCount: response?.sessionStorageCount || 0,
              targetUrl,
            },
            "*"
          );
        }
      );
    }
  });
})();
`;

  const backgroundJs = `const MAXTOOL_ORIGINS = ["http://127.0.0.1:3000", "http://localhost:3000"];

const RELATED_DOMAINS = {
  "chatgpt.com": ["chatgpt.com", "openai.com"],
  "openai.com": ["chatgpt.com", "openai.com"],
  "udemy.com": ["udemy.com", "udemybusiness.com"],
  "semrush.com": ["semrush.com"],
  "coursera.org": ["coursera.org"],
  "leonardo.ai": ["leonardo.ai"],
  "perplexity.ai": ["perplexity.ai"],
  "figma.com": ["figma.com"],
  "jasper.ai": ["jasper.ai"],
  "wordtune.com": ["wordtune.com"],
  "quillbot.com": ["quillbot.com"],
};

async function detectMaxToolApiBase() {
  let fallbackCustomer = null;
  for (const origin of MAXTOOL_ORIGINS) {
    try {
      const res = await fetch(origin + "/api/auth/me", { credentials: "include", cache: "no-store" });
      if (res.ok) {
        const data = await res.json().catch(() => ({}));
        if (data?.user) {
          if (data.user.role === "admin") {
            return { apiBase: origin, user: data.user, isAuthorized: true };
          }
          if (!fallbackCustomer) {
            fallbackCustomer = { apiBase: origin, user: data.user, isAuthorized: false };
          }
        }
      }
    } catch {}
  }
  return fallbackCustomer || { apiBase: MAXTOOL_ORIGINS[0], user: null, isAuthorized: false };
}

function getRootDomain(hostname) {
  const parts = String(hostname || "").split(".").filter(Boolean);
  return parts.length >= 2 ? parts.slice(-2).join(".") : hostname;
}

function getTargetDomains(targetUrl, cookies = []) {
  const set = new Set();
  try {
    const u = new URL(targetUrl);
    const root = getRootDomain(u.hostname);
    set.add(root);
    set.add(u.hostname);
    if (RELATED_DOMAINS[root]) {
      for (const d of RELATED_DOMAINS[root]) set.add(d);
    }
  } catch {}
  for (const c of cookies) {
    if (c && c.domain) {
      const clean = String(c.domain).replace(/^\\./, "");
      if (clean) {
        set.add(clean);
        set.add(getRootDomain(clean));
      }
    }
  }
  return [...set].filter(Boolean);
}

function mapSameSite(val) {
  const s = String(val || "").toLowerCase();
  if (s === "none" || s === "no_restriction") return "no_restriction";
  if (s === "lax") return "lax";
  if (s === "strict") return "strict";
  return "unspecified";
}

function normalizeCookie(raw, fallbackUrl) {
  if (!raw || !raw.name) return null;
  const parsedFallback = new URL(fallbackUrl);
  const rawDomain = String(raw.domain || parsedFallback.hostname);
  const cleanHost = rawDomain.replace(/^\\./, "");
  const path = raw.path || "/";
  const isHostPrefix = String(raw.name).startsWith("__Host-");
  const isSecurePrefix = String(raw.name).startsWith("__Secure-");
  const sameSite = mapSameSite(raw.sameSite);
  const secure = isHostPrefix || isSecurePrefix || sameSite === "no_restriction" ? true : Boolean(raw.secure !== false);
  const scheme = secure ? "https" : "http";

  const details = {
    url: scheme + "://" + cleanHost + (path.startsWith("/") ? path : "/" + path),
    name: String(raw.name),
    value: String(raw.value || ""),
    path: isHostPrefix ? "/" : path,
    secure,
    httpOnly: Boolean(raw.httpOnly),
    sameSite,
  };

  if (!isHostPrefix && !raw.hostOnly && (rawDomain.startsWith(".") || raw.hostOnly === false)) {
    details.domain = rawDomain;
  }

  const exp = Number(raw.expirationDate || raw.expires);
  if (Number.isFinite(exp) && exp > Date.now() / 1000) {
    details.expirationDate = exp;
  } else if (raw.session !== true && !Number.isFinite(exp)) {
    details.expirationDate = Math.floor(Date.now() / 1000) + 60 * 60 * 24 * 30;
  }

  return details;
}

async function clearCookiesForDomains(domains) {
  let cleared = 0;
  for (const dom of domains) {
    try {
      const existing = await chrome.cookies.getAll({ domain: dom });
      for (const c of existing) {
        const cleanHost = String(c.domain || dom).replace(/^\\./, "");
        const scheme = c.secure ? "https" : "http";
        const removeUrl = scheme + "://" + cleanHost + (c.path || "/");
        try {
          await chrome.cookies.remove({ url: removeUrl, name: c.name, storeId: c.storeId });
          cleared++;
        } catch {}
      }
    } catch {}
  }
  return cleared;
}

async function injectStorageWhenReady(tabId, lsEntries, ssEntries) {
  const hasLs = lsEntries && Object.keys(lsEntries).length > 0;
  const hasSs = ssEntries && Object.keys(ssEntries).length > 0;
  if (!hasLs && !hasSs) return { lsCount: 0, ssCount: 0 };

  await new Promise((resolve) => {
    let done = false;
    const finish = () => {
      if (done) return;
      done = true;
      chrome.tabs.onUpdated.removeListener(onUpdate);
      resolve();
    };
    const onUpdate = (id, info) => {
      if (id === tabId && info.status === "complete") finish();
    };
    chrome.tabs.onUpdated.addListener(onUpdate);
    setTimeout(finish, 9000);
  });

  const results = await chrome.scripting.executeScript({
    target: { tabId },
    func: (lsKv, ssKv) => {
      let lsCount = 0;
      let ssCount = 0;
      try {
        if (lsKv && Object.keys(lsKv).length > 0) {
          window.localStorage.clear();
          for (const [k, v] of Object.entries(lsKv)) {
            window.localStorage.setItem(k, String(v));
            lsCount++;
          }
        }
      } catch {}
      try {
        if (ssKv && Object.keys(ssKv).length > 0) {
          window.sessionStorage.clear();
          for (const [k, v] of Object.entries(ssKv)) {
            window.sessionStorage.setItem(k, String(v));
            ssCount++;
          }
        }
      } catch {}
      return { lsCount, ssCount };
    },
    args: [lsEntries || {}, ssEntries || {}],
  });
  await chrome.tabs.reload(tabId);
  return results?.[0]?.result || { lsCount: 0, ssCount: 0 };
}

async function captureActiveTabSession() {
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  if (!tab?.url || !/^https?:/i.test(tab.url)) {
    throw new Error("Open the real logged-in Pro tool website (e.g. chatgpt.com) in the active tab first, not MaxTool!");
  }
  const u = new URL(tab.url);
  if (
    u.hostname === "localhost" ||
    u.hostname === "127.0.0.1" ||
    u.hostname === "::1"
  ) {
    throw new Error("Open the real logged-in Pro tool website (e.g. chatgpt.com) in the active tab first, not MaxTool!");
  }
  const domains = getTargetDomains(tab.url, []);
  const merged = new Map();
  const byUrl = await chrome.cookies.getAll({ url: tab.url });
  for (const c of byUrl) {
    merged.set(c.name + "|" + c.domain + "|" + c.path, c);
  }
  for (const dom of domains) {
    const byDom = await chrome.cookies.getAll({ domain: dom });
    for (const c of byDom) {
      merged.set(c.name + "|" + c.domain + "|" + c.path, c);
    }
  }
  const cookies = [...merged.values()].map((c) => ({
    name: c.name,
    value: c.value,
    domain: c.domain,
    path: c.path,
    hostOnly: Boolean(c.hostOnly),
    session: Boolean(c.session),
    secure: Boolean(c.secure),
    httpOnly: Boolean(c.httpOnly),
    sameSite: c.sameSite,
    expirationDate: c.expirationDate,
  }));

  let localStorageData = {};
  let sessionStorageData = {};
  try {
    const stRes = await chrome.scripting.executeScript({
      target: { tabId: tab.id },
      func: () => {
        const ls = {};
        const ss = {};
        try {
          for (let i = 0; i < window.localStorage.length; i++) {
            const k = window.localStorage.key(i);
            if (k) ls[k] = window.localStorage.getItem(k);
          }
        } catch {}
        try {
          for (let i = 0; i < window.sessionStorage.length; i++) {
            const k = window.sessionStorage.key(i);
            if (k) ss[k] = window.sessionStorage.getItem(k);
          }
        } catch {}
        return { ls, ss };
      },
    });
    localStorageData = stRes?.[0]?.result?.ls || {};
    sessionStorageData = stRes?.[0]?.result?.ss || {};
  } catch {}

  return {
    url: tab.url,
    hostname: u.hostname,
    session: {
      cookies,
      localStorage: localStorageData,
      sessionStorage: sessionStorageData,
      capturedFrom: tab.url,
      capturedAt: new Date().toISOString(),
    },
  };
}

chrome.runtime.onMessage.addListener((msg, _sender, sendResponse) => {
  if (!msg || typeof msg !== "object") return;

  if (msg.type === "MAXTOOL_CHECK_SESSION") {
    detectMaxToolApiBase()
      .then((res) => sendResponse({ ok: true, ...res }))
      .catch(() => sendResponse({ ok: false, apiBase: MAXTOOL_ORIGINS[0], user: null, isAuthorized: false }));
    return true;
  }

  if (msg.type === "MAXTOOL_LAUNCH_SESSION") {
    (async () => {
      const targetUrl = msg.targetUrl;
      const cookies = Array.isArray(msg.cookies) ? msg.cookies : [];
      const lsEntries = msg.localStorage && typeof msg.localStorage === "object" ? msg.localStorage : {};
      const ssEntries = msg.sessionStorage && typeof msg.sessionStorage === "object" ? msg.sessionStorage : {};

      const domains = getTargetDomains(targetUrl, cookies);
      const cleared = await clearCookiesForDomains(domains);

      let injected = 0;
      let failed = 0;
      for (const rawCookie of cookies) {
        const payload = normalizeCookie(rawCookie, targetUrl);
        if (!payload) {
          failed++;
          continue;
        }
        try {
          await chrome.cookies.set(payload);
          injected++;
        } catch {
          try {
            const relaxed = { ...payload, sameSite: "unspecified" };
            delete relaxed.domain;
            await chrome.cookies.set(relaxed);
            injected++;
          } catch {
            failed++;
          }
        }
      }

      const tab = await chrome.tabs.create({ url: targetUrl, active: true });
      const { lsCount, ssCount } = await injectStorageWhenReady(tab.id, lsEntries, ssEntries);
      sendResponse({
        ok: true,
        cleared,
        injected,
        failed,
        localStorageCount: lsCount,
        sessionStorageCount: ssCount,
        tabId: tab.id,
      });
    })().catch((err) => {
      sendResponse({ ok: false, error: err?.message || "Launch failed" });
    });
    return true;
  }

  if (msg.type === "MAXTOOL_EXPORT_COOKIES") {
    captureActiveTabSession()
      .then((res) => sendResponse({ ok: true, ...res }))
      .catch((err) => sendResponse({ ok: false, error: err?.message || "Export failed" }));
    return true;
  }

  if (msg.type === "MAXTOOL_PUSH_TO_ADMIN") {
    (async () => {
      const session = await detectMaxToolApiBase();
      if (!session.isAuthorized) {
        sendResponse({
          ok: false,
          error: "Authorization required. Please sign in with authorized credentials first.",
        });
        return;
      }
      const captured = await captureActiveTabSession();
      const resp = await fetch(session.apiBase + "/api/admin/vault/" + encodeURIComponent(msg.slug) + "/capture", {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          slotIndex: Number(msg.slotIndex || 0),
          targetUrl: captured.url,
          cookies: captured.session.cookies,
          localStorage: captured.session.localStorage,
          sessionStorage: captured.session.sessionStorage,
        }),
      });
      const json = await resp.json().catch(() => ({}));
      if (!resp.ok) {
        sendResponse({
          ok: false,
          error: json.error || "Session sync failed (" + resp.status + ")",
        });
        return;
      }
      sendResponse({ ok: true, ...json });
    })().catch((err) => {
      sendResponse({ ok: false, error: err?.message || "Sync failed" });
    });
    return true;
  }
});
`;

  const popupHtml = `<!DOCTYPE html>
<html>
<head>
  <meta charset="UTF-8" />
  <style>
    body { width: 320px; margin: 0; padding: 16px; font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif; background: #fff; color: #111; }
    .hdr { display: flex; justify-content: space-between; align-items: center; margin-bottom: 12px; }
    .brand { font-weight: 800; font-size: 16px; color: #00796b; letter-spacing: 0.4px; }
    .ver { background: #e8f8f5; color: #00796b; padding: 3px 9px; border-radius: 999px; font-size: 11px; font-weight: 700; }
    .ready-box { background: #f0fdf9; border: 1px solid #cceee6; border-radius: 10px; padding: 11px 12px; font-size: 12.5px; color: #0f5132; line-height: 1.5; margin-bottom: 12px; }
    .btn { display: block; width: 100%; box-sizing: border-box; padding: 9px 12px; border-radius: 8px; border: none; font-weight: 600; font-size: 13px; cursor: pointer; text-align: center; text-decoration: none; margin-bottom: 8px; }
    .btn-teal { background: #00796b; color: #fff; }
    .btn-outline { background: #f8fafc; color: #111; border: 1px solid #cbd5e1; }
    .row { display: flex; gap: 8px; margin-bottom: 8px; }
    select { width: 100%; box-sizing: border-box; height: 34px; border: 1px solid #cbd5e1; border-radius: 7px; padding: 0 8px; font-size: 12.5px; }
    .status { font-size: 12px; color: #00796b; margin-top: 6px; min-height: 16px; line-height: 1.4; }
  </style>
</head>
<body>
  <div class="hdr">
    <span class="brand">MAXTOOL</span>
    <span class="ver">v${version}</span>
  </div>
  <div class="ready-box">
    ✅ <strong>Pro Session Helper Ready</strong><br/>
    Open <strong>My Subscriptions</strong> and click any active tool server to launch with 1-click Pro access.
  </div>
  <div class="row">
    <a id="subs-link" class="btn btn-teal" style="margin:0;" href="http://127.0.0.1:3000/my-subscriptions" target="_blank">My Subscriptions</a>
    <a id="shop-link" class="btn btn-outline" style="margin:0;" href="http://127.0.0.1:3000/shop" target="_blank">Browse Store</a>
  </div>
  <div id="staff-sync" style="display:none;margin-top:12px;">
    <hr style="border:none;border-top:1px solid #eee;margin:10px 0;" />
    <div style="font-size:12px;color:#334155;margin-bottom:8px;">
      <strong>Pro Session Sync</strong><br/>
      Open your active paid tool tab, choose the target tool &amp; server, and sync the live session:
    </div>
    <div class="row">
      <select id="tool-select"></select>
      <select id="slot-select" style="width:110px;">
        <option value="0">Server 1</option>
        <option value="1">Server 2</option>
      </select>
    </div>
    <button id="push-btn" class="btn btn-teal">Sync Active Tab Pro Session</button>
    <button id="export-btn" class="btn btn-outline">Copy Session JSON</button>
    <div id="status" class="status"></div>
  </div>
  <script src="popup.js"></script>
</body>
</html>
`;

  const popupJs = `const TOOLS = ${JSON.stringify(toolOptions)};
const subsLink = document.getElementById("subs-link");
const shopLink = document.getElementById("shop-link");
const staffSync = document.getElementById("staff-sync");
const toolSelect = document.getElementById("tool-select");
const slotSelect = document.getElementById("slot-select");
const statusEl = document.getElementById("status");

for (const t of TOOLS) {
  const opt = document.createElement("option");
  opt.value = t.slug;
  opt.textContent = t.name;
  toolSelect.appendChild(opt);
}

chrome.runtime.sendMessage({ type: "MAXTOOL_CHECK_SESSION" }, (res) => {
  const origin = res?.apiBase || "http://127.0.0.1:3000";
  if (subsLink) subsLink.href = origin + "/my-subscriptions";
  if (shopLink) shopLink.href = origin + "/shop";
  if (res?.ok && res.isAuthorized && staffSync) {
    staffSync.style.display = "block";
  }
});

chrome.tabs.query({ active: true, currentWindow: true }, (tabs) => {
  const url = tabs?.[0]?.url || "";
  try {
    const host = new URL(url).hostname.replace(/^www\\./, "");
    const match = TOOLS.find((t) => {
      try {
        const th = new URL(t.url).hostname.replace(/^www\\./, "").replace(/^app\\./, "");
        return host.includes(th.split(".")[0]);
      } catch {
        return false;
      }
    });
    if (match) toolSelect.value = match.slug;
  } catch {}
});

document.getElementById("push-btn").addEventListener("click", () => {
  statusEl.style.color = "#00796b";
  statusEl.textContent = "Capturing & syncing live Pro session...";
  chrome.runtime.sendMessage(
    {
      type: "MAXTOOL_PUSH_TO_ADMIN",
      slug: toolSelect.value,
      slotIndex: Number(slotSelect.value),
    },
    (res) => {
      if (!res?.ok) {
        statusEl.style.color = "#c62828";
        statusEl.textContent = res?.error || "Sync failed.";
        return;
      }
      statusEl.style.color = "#00796b";
      statusEl.textContent =
        "Synced " + res.cookieCount + " cookies & " + res.localStorageCount + " storage keys to " + res.slug + "!";
    }
  );
});

document.getElementById("export-btn").addEventListener("click", () => {
  chrome.runtime.sendMessage({ type: "MAXTOOL_EXPORT_COOKIES" }, async (res) => {
    if (!res?.ok) {
      statusEl.style.color = "#c62828";
      statusEl.textContent = res?.error || "Could not export session";
      return;
    }
    try {
      await navigator.clipboard.writeText(JSON.stringify(res.session));
      statusEl.style.color = "#00796b";
      statusEl.textContent =
        "Copied " + res.session.cookies.length + " cookies & " + Object.keys(res.session.localStorage || {}).length + " storage keys!";
    } catch {
      statusEl.textContent = "Exported " + res.session.cookies.length + " cookies.";
    }
  });
});
`;

  const files = [
    { name: "maxtool-extension/manifest.json", content: manifestJson },
    { name: "maxtool-extension/content.js", content: contentJs },
    { name: "maxtool-extension/background.js", content: backgroundJs },
    { name: "maxtool-extension/popup.html", content: popupHtml },
    { name: "maxtool-extension/popup.js", content: popupJs },
    {
      name: "maxtool-extension/README.txt",
      content:
        `MaxTool Access Helper Extension v${version}\n` +
        "1. Unzip this file.\n" +
        "2. Open chrome://extensions (or brave://extensions) in your browser.\n" +
        "3. Enable Developer mode (top-right).\n" +
        "4. Click 'Load unpacked' and select the extracted 'maxtool-extension' folder.\n" +
        "5. Open My Subscriptions and launch any active tool server!\n",
    },
  ];

  // CRC32 table
  const crcTable = new Uint32Array(256);
  for (let i = 0; i < 256; i++) {
    let c = i;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    crcTable[i] = c >>> 0;
  }
  const crc32 = (buf) => {
    let c = 0xffffffff;
    for (let i = 0; i < buf.length; i++) c = crcTable[(c ^ buf[i]) & 0xff] ^ (c >>> 8);
    return (c ^ 0xffffffff) >>> 0;
  };

  const localChunks = [];
  const centralChunks = [];
  let offset = 0;
  const now = new Date();
  const dosTime =
    ((now.getHours() & 0x1f) << 11) |
    ((now.getMinutes() & 0x3f) << 5) |
    ((now.getSeconds() >> 1) & 0x1f);
  const dosDate =
    (((Math.max(1980, now.getFullYear()) - 1980) & 0x7f) << 9) |
    (((now.getMonth() + 1) & 0x0f) << 5) |
    (now.getDate() & 0x1f);

  for (const f of files) {
    const nameBuf = Buffer.from(f.name, "utf8");
    const dataBuf = Buffer.from(f.content, "utf8");
    const crc = crc32(dataBuf);

    const localHeader = Buffer.alloc(30);
    localHeader.writeUInt32LE(0x04034b50, 0);
    localHeader.writeUInt16LE(20, 4);
    localHeader.writeUInt16LE(0, 6);
    localHeader.writeUInt16LE(0, 8);
    localHeader.writeUInt16LE(dosTime, 10);
    localHeader.writeUInt16LE(dosDate, 12);
    localHeader.writeUInt32LE(crc, 14);
    localHeader.writeUInt32LE(dataBuf.length, 18);
    localHeader.writeUInt32LE(dataBuf.length, 22);
    localHeader.writeUInt16LE(nameBuf.length, 26);
    localHeader.writeUInt16LE(0, 28);
    localChunks.push(localHeader, nameBuf, dataBuf);

    const centralHeader = Buffer.alloc(46);
    centralHeader.writeUInt32LE(0x02014b50, 0);
    centralHeader.writeUInt16LE(20, 4);
    centralHeader.writeUInt16LE(20, 6);
    centralHeader.writeUInt16LE(0, 8);
    centralHeader.writeUInt16LE(0, 10);
    centralHeader.writeUInt16LE(dosTime, 12);
    centralHeader.writeUInt16LE(dosDate, 14);
    centralHeader.writeUInt32LE(crc, 16);
    centralHeader.writeUInt32LE(dataBuf.length, 20);
    centralHeader.writeUInt32LE(dataBuf.length, 24);
    centralHeader.writeUInt16LE(nameBuf.length, 28);
    centralHeader.writeUInt16LE(0, 30);
    centralHeader.writeUInt16LE(0, 32);
    centralHeader.writeUInt16LE(0, 34);
    centralHeader.writeUInt16LE(0, 36);
    centralHeader.writeUInt32LE(0, 38);
    centralHeader.writeUInt32LE(offset, 42);
    centralChunks.push(centralHeader, nameBuf);

    offset += localHeader.length + nameBuf.length + dataBuf.length;
  }

  const centralBuf = Buffer.concat(centralChunks);
  const eocd = Buffer.alloc(22);
  eocd.writeUInt32LE(0x06054b50, 0);
  eocd.writeUInt16LE(0, 4);
  eocd.writeUInt16LE(0, 6);
  eocd.writeUInt16LE(files.length, 8);
  eocd.writeUInt16LE(files.length, 10);
  eocd.writeUInt32LE(centralBuf.length, 12);
  eocd.writeUInt32LE(offset, 16);
  eocd.writeUInt16LE(0, 20);

  return Buffer.concat([...localChunks, centralBuf, eocd]);
}

export async function handleApiRequest(req, res, urlObj) {
  const pathname = urlObj.pathname;
  const method = req.method;

  try {
    if (pathname === "/api/catalog" && method === "GET") {
      const catalog = loadCatalog();
      return sendJson(res, 200, catalog);
    }

    if (
      (pathname === "/api/extension/download" || pathname.startsWith("/api/extension/download/")) &&
      (method === "GET" || method === "HEAD")
    ) {
      const store = readStore();
      const catalog = loadCatalog();
      const ver = store.settings?.extensionVersion || "3.6.1";
      const zipBuf = buildExtensionZipBuffer(ver, catalog.products);
      res.writeHead(200, {
        "Content-Type": "application/zip",
        "Content-Disposition": `attachment; filename="maxtool-extension-v${ver}.zip"`,
        "Content-Length": String(zipBuf.length),
        "Cache-Control": "no-store, no-cache, must-revalidate",
        Pragma: "no-cache",
        "X-Content-Type-Options": "nosniff",
      });
      if (method === "HEAD") res.end();
      else res.end(zipBuf);
      return;
    }

    if (pathname === "/api/auth/register" && method === "POST") {
      const body = await readBody(req);
      const email = String(body.email || "").trim().toLowerCase();
      const password = String(body.password || "");
      const firstName = String(body.firstName || "").trim();
      const lastName = String(body.lastName || "").trim();
      const phone = String(body.phone || "").trim();
      const country = String(body.country || "Bangladesh").trim();

      if (!email || !email.includes("@")) {
        return sendJson(res, 400, { error: "Please enter a valid email address." });
      }
      if (password.length < 6) {
        return sendJson(res, 400, { error: "Password must be at least 6 characters." });
      }

      const store = readStore();
      if (store.users.some((u) => u.email === email)) {
        return sendJson(res, 409, { error: "An account with this email already exists." });
      }

      const user = {
        id: `usr_${crypto.randomBytes(6).toString("hex")}`,
        firstName: firstName || email.split("@")[0],
        lastName,
        email,
        phone,
        country,
        role: "customer",
        passwordHash: hashPassword(password),
        createdAt: new Date().toISOString(),
      };
      store.users.push(user);

      for (const ord of store.orders) {
        if (ord.billing?.email?.toLowerCase() === email && !ord.userId) {
          ord.userId = user.id;
        }
      }
      for (const sub of store.subscriptions) {
        if (sub.email?.toLowerCase() === email && !sub.userId) {
          sub.userId = user.id;
        }
      }

      writeStore(store);
      const token = createSessionToken(user.id);
      return sendJson(res, 201, { user: sanitizeUser(user) }, { "Set-Cookie": sessionCookieHeader(token) });
    }

    if (pathname === "/api/auth/login" && method === "POST") {
      const body = await readBody(req);
      const identifier = String(body.email || body.username || "").trim().toLowerCase();
      const rawPassword = String(body.password || "");
      const store = readStore();
      const user = store.users.find(
        (u) => u.email.toLowerCase() === identifier || u.email.split("@")[0].toLowerCase() === identifier
      );
      const valid =
        user &&
        (verifyPassword(rawPassword, user.passwordHash) ||
          (rawPassword.trim() !== rawPassword && verifyPassword(rawPassword.trim(), user.passwordHash)));
      if (!valid) {
        return sendJson(res, 401, { error: "Invalid email/username or password." });
      }
      const token = createSessionToken(user.id);
      return sendJson(res, 200, { user: sanitizeUser(user) }, { "Set-Cookie": sessionCookieHeader(token) });
    }

    if (pathname === "/api/auth/logout" && method === "POST") {
      return sendJson(res, 200, { ok: true }, { "Set-Cookie": clearSessionCookieHeader() });
    }

    if (pathname === "/api/auth/me" && method === "GET") {
      const store = readStore();
      const user = getSessionUser(req, store);
      if (!user) return sendJson(res, 200, { user: null, orders: [], subscriptions: [] });
      const orders = store.orders
        .filter((o) => o.userId === user.id || o.billing?.email?.toLowerCase() === user.email)
        .sort((a, b) => (b.createdAt || "").localeCompare(a.createdAt || ""));
      const subscriptions = store.subscriptions
        .filter((s) => s.userId === user.id || s.email?.toLowerCase() === user.email)
        .map((s) => ({
          ...s,
          includedTools: store.toolVault?.[s.productSlug]?.includedTools || [],
        }))
        .sort((a, b) => (b.createdAt || b.activatedAt || "").localeCompare(a.createdAt || a.activatedAt || ""));
      return sendJson(res, 200, { user: sanitizeUser(user), orders, subscriptions });
    }

    if (pathname === "/api/auth/me" && method === "PATCH") {
      const store = readStore();
      const user = getSessionUser(req, store);
      if (!user) return sendJson(res, 401, { error: "Authentication required." });
      const body = await readBody(req);
      if (body.firstName !== undefined) user.firstName = String(body.firstName).trim();
      if (body.lastName !== undefined) user.lastName = String(body.lastName).trim();
      if (body.phone !== undefined) user.phone = String(body.phone).trim();
      if (body.country !== undefined) user.country = String(body.country).trim();
      if (body.newPassword) {
        if (!body.currentPassword || !verifyPassword(String(body.currentPassword), user.passwordHash)) {
          return sendJson(res, 400, { error: "Current password is incorrect." });
        }
        if (String(body.newPassword).length < 6) {
          return sendJson(res, 400, { error: "New password must be at least 6 characters." });
        }
        user.passwordHash = hashPassword(String(body.newPassword));
      }
      writeStore(store);
      return sendJson(res, 200, { user: sanitizeUser(user) });
    }

    if (pathname === "/api/auth/forgot-password" && method === "POST") {
      const body = await readBody(req);
      const email = String(body.email || "").trim().toLowerCase();
      const store = readStore();
      const user = store.users.find((u) => u.email === email);
      if (!user) {
        return sendJson(res, 200, {
          ok: true,
          message: "If an account exists for that email, a reset code has been generated.",
        });
      }
      const code = String(Math.floor(100000 + Math.random() * 900000));
      store.resetTokens = store.resetTokens.filter((t) => t.email !== email);
      store.resetTokens.push({ email, code, expiresAt: Date.now() + 15 * 60 * 1000 });
      writeStore(store);
      return sendJson(res, 200, {
        ok: true,
        message: "Password reset code generated (demo code shown below for instant verification).",
        demoCode: code,
      });
    }

    if (pathname === "/api/auth/reset-password" && method === "POST") {
      const body = await readBody(req);
      const email = String(body.email || "").trim().toLowerCase();
      const code = String(body.code || "").trim();
      const newPassword = String(body.newPassword || "");
      if (newPassword.length < 6) {
        return sendJson(res, 400, { error: "Password must be at least 6 characters." });
      }
      const store = readStore();
      const token = store.resetTokens.find(
        (t) => t.email === email && t.code === code && t.expiresAt > Date.now()
      );
      if (!token) {
        return sendJson(res, 400, { error: "Invalid or expired reset code." });
      }
      const user = store.users.find((u) => u.email === email);
      if (!user) return sendJson(res, 404, { error: "Account not found." });
      user.passwordHash = hashPassword(newPassword);
      store.resetTokens = store.resetTokens.filter((t) => t.email !== email);
      writeStore(store);
      return sendJson(res, 200, { ok: true, message: "Password updated successfully. You can now sign in." });
    }

    if (pathname === "/api/coupons/validate" && method === "POST") {
      const body = await readBody(req);
      const code = String(body.code || "").trim().toUpperCase();
      const subtotal = Number(body.subtotal || 0);
      const store = readStore();
      const { discount, coupon } = calculateDiscount(subtotal, code, store.coupons);
      if (!coupon) {
        return sendJson(res, 404, { error: `Coupon "${code}" does not exist or is inactive.` });
      }
      return sendJson(res, 200, { coupon, discount });
    }

    if (pathname === "/api/orders" && method === "POST") {
      const body = await readBody(req);
      const billing = body.billing || {};
      const firstName = String(billing.firstName || "").trim();
      const lastName = String(billing.lastName || "").trim();
      const phone = String(billing.phone || "").trim();
      const email = String(billing.email || "").trim().toLowerCase();
      const items = Array.isArray(body.items) ? body.items : [];
      const paymentChannel = String(body.paymentChannel || "bKash").trim();

      if (!firstName || !lastName || !phone || !email || !email.includes("@")) {
        return sendJson(res, 400, {
          error: "Please fill in all required billing fields (First Name, Last Name, Phone, Email).",
        });
      }
      if (items.length === 0) {
        return sendJson(res, 400, { error: "Your cart is empty." });
      }

      const catalog = loadCatalog();
      const store = readStore();
      const verifiedItems = [];
      let subtotal = 0;

      for (const item of items) {
        const prod = catalog.products.find((p) => p.slug === item.slug);
        if (!prod) continue;
        const variation =
          prod.variations.find((v) => v.duration === item.duration) || prod.variations[0];
        const qty = Math.max(1, parseInt(item.quantity, 10) || 1);
        const unitPrice = variation ? Number(variation.price) : prod.price_min;
        subtotal += unitPrice * qty;
        verifiedItems.push({
          productId: prod.id,
          slug: prod.slug,
          name: prod.name,
          image: prod.image,
          duration: variation ? variation.duration : item.duration || "1 Month",
          unitPrice,
          quantity: qty,
          lineTotal: unitPrice * qty,
        });
      }

      if (verifiedItems.length === 0) {
        return sendJson(res, 400, { error: "No valid products found in order." });
      }

      const { discount, coupon } = calculateDiscount(subtotal, body.couponCode, store.coupons);
      const total = Math.max(0, subtotal - discount);

      const sessionUser = getSessionUser(req, store);
      const matchedUser = sessionUser || store.users.find((u) => u.email.toLowerCase() === email);
      const isAuto = store.settings?.fulfillmentMode === "auto";
      const orderId = `MT-${crypto.randomInt(100000, 999999)}`;
      const now = new Date();

      const order = {
        id: orderId,
        userId: matchedUser ? matchedUser.id : null,
        status: isAuto ? "Completed" : "Pending Approval",
        paymentStatus: "Paid",
        paymentMethod: `EPS — Visa/Mastercard/MFS (${paymentChannel})`,
        paymentChannel,
        transactionId: `EPS${crypto.randomBytes(5).toString("hex").toUpperCase()}`,
        billing: { firstName, lastName, phone, email },
        items: verifiedItems,
        couponCode: coupon ? coupon.code : null,
        subtotal,
        discount,
        total,
        createdAt: now.toISOString(),
      };
      store.orders.push(order);

      const createdSubs = [];
      for (const vi of verifiedItems) {
        const days = durationToDays(vi.duration);
        const expiresAt = new Date(now.getTime() + days * 24 * 60 * 60 * 1000).toISOString();
        const sub = {
          id: `sub_${crypto.randomBytes(5).toString("hex")}`,
          orderId,
          userId: matchedUser ? matchedUser.id : null,
          email,
          productSlug: vi.slug,
          productName: vi.name,
          image: vi.image,
          duration: vi.duration,
          status: isAuto ? "Active" : "Pending Approval",
          accessUrl: `/access/${vi.slug}`,
          activatedAt: isAuto ? now.toISOString() : null,
          expiresAt,
          customAccess: null,
          deliveryNote: isAuto
            ? `Activated for ${email}. Instant access enabled.`
            : `Order paid. Awaiting Admin approval to grant access.`,
          createdAt: now.toISOString(),
        };
        store.subscriptions.push(sub);
        createdSubs.push(sub);
      }

      writeStore(store);
      return sendJson(res, 201, { order, subscriptions: createdSubs });
    }

    if (pathname.startsWith("/api/orders/") && method === "GET") {
      const id = decodeURIComponent(pathname.slice("/api/orders/".length)).replace(/\/+$/, "");
      const store = readStore();
      const order = store.orders.find((o) => o.id === id);
      if (!order) return sendJson(res, 404, { error: "Order not found." });
      const subscriptions = store.subscriptions.filter((s) => s.orderId === order.id);
      return sendJson(res, 200, { order, subscriptions });
    }

    // ================= ACCESS PORTAL APIs =================
    if (pathname.startsWith("/api/access/") && method === "GET") {
      const slug = decodeURIComponent(pathname.slice("/api/access/".length)).replace(/\/+$/, "");
      const store = readStore();
      const user = getSessionUser(req, store);
      if (!user) {
        return sendJson(res, 401, {
          code: "SESSION_EXPIRED",
          error: "You are currently logged out. Please access your dashboard and login again.",
        });
      }

      const catalog = loadCatalog();
      const product = catalog.products.find((p) => p.slug === slug);
      if (!product) return sendJson(res, 404, { error: "Tool not found." });

      const isAdmin = user.role === "admin";
      const { subscription, grantedViaBundle } = findUserSubscriptionForTool(store, user, slug);

      if (!isAdmin) {
        if (!subscription) {
          return sendJson(res, 403, {
            code: "NO_SUBSCRIPTION",
            error: "You do not have an active subscription for this tool.",
            product: { slug: product.slug, name: product.name, image: product.image },
          });
        }
        if (subscription.status === "Pending Approval") {
          return sendJson(res, 403, {
            code: "PENDING_APPROVAL",
            error: "Your order is awaiting Admin approval.",
            subscription,
            product: { slug: product.slug, name: product.name, image: product.image },
          });
        }
        if (subscription.status !== "Active") {
          return sendJson(res, 403, {
            code: "SUSPENDED",
            error: `Your subscription is currently ${subscription.status}.`,
            subscription,
            product: { slug: product.slug, name: product.name, image: product.image },
          });
        }
        if (subscription.expiresAt && new Date(subscription.expiresAt).getTime() <= Date.now()) {
          return sendJson(res, 403, {
            code: "EXPIRED",
            error: "Your subscription has expired.",
            subscription,
            product: { slug: product.slug, name: product.name, image: product.image },
          });
        }
      }

      const vault = store.toolVault?.[slug] || {
        slug,
        requireExtension: true,
        instructions: "Make sure you have all of our latest extensions installed.",
        includedTools: [],
        slots: [],
      };

      const bundleChildren = (vault.includedTools || [])
        .map((childSlug) => catalog.products.find((p) => p.slug === childSlug))
        .filter(Boolean)
        .map((p) => ({ slug: p.slug, name: p.name, image: p.image }));

      return sendJson(res, 200, {
        authorized: true,
        adminPreview: isAdmin && (!subscription || subscription.status !== "Active"),
        grantedViaBundle,
        product: {
          slug: product.slug,
          name: product.name,
          image: product.image,
          categories: product.categories,
        },
        subscription: subscription || {
          id: "admin_preview",
          duration: "Admin Preview",
          status: "Active",
          expiresAt: new Date(Date.now() + 365 * 86400000).toISOString(),
        },
        vault,
        bundleChildren,
        settings: store.settings,
      });
    }

    if (pathname.startsWith("/api/access/") && pathname.endsWith("/launch") && method === "POST") {
      const slug = decodeURIComponent(
        pathname.slice("/api/access/".length, pathname.length - "/launch".length)
      ).replace(/\/+$/, "");
      const store = readStore();
      const user = getSessionUser(req, store);
      if (!user) {
        return sendJson(res, 401, { code: "SESSION_EXPIRED", error: "Session expired." });
      }

      const isAdmin = user.role === "admin";
      const { subscription } = findUserSubscriptionForTool(store, user, slug);
      if (!isAdmin && (!subscription || subscription.status !== "Active")) {
        return sendJson(res, 403, { error: "Active subscription required to launch tool." });
      }

      const body = await readBody(req);
      const slotId = String(body.slotId || "");
      const catalog = loadCatalog();
      const product = catalog.products.find((p) => p.slug === slug);
      const vault = store.toolVault?.[slug];

      let chosen = null;
      if (slotId === "custom" && subscription?.customAccess?.enabled) {
        chosen = {
          id: "custom",
          label: "Assigned Personal Access",
          providerTag: "Direct",
          ...subscription.customAccess,
        };
      } else {
        chosen = vault?.slots?.find((s) => s.id === slotId) || null;
      }

      if (!chosen) {
        return sendJson(res, 404, { error: "Access slot not found." });
      }
      if (chosen.status === "offline") {
        return sendJson(res, 400, { error: "This server is currently offline. Please select the next server." });
      }

      const {
        cookies: parsedCookies,
        localStorage: parsedLocalStorage,
        sessionStorage: parsedSessionStorage,
      } = parseSessionPayload(chosen.cookieData);
      const lsCount = Object.keys(parsedLocalStorage).length;
      const ssCount = Object.keys(parsedSessionStorage).length;
      const hasProSession = Boolean(
        parsedCookies.length > 0 || lsCount > 0 || ssCount > 0 || (chosen.email && chosen.password)
      );

      const targetUrl =
        (chosen.provideUrl && !chosen.provideUrl.includes("maxtoolapi.online")
          ? chosen.provideUrl
          : TOOL_OFFICIAL_URLS[slug]) || "https://chatgpt.com/";

      store.accessLogs.unshift({
        id: `log_${crypto.randomBytes(5).toString("hex")}`,
        timestamp: new Date().toISOString(),
        userId: user.id,
        userEmail: user.email,
        productSlug: slug,
        productName: product?.name || slug,
        slotId: chosen.id,
        slotLabel: chosen.label,
        providerTag: chosen.providerTag || "Direct",
        action: parsedCookies.length || lsCount || ssCount
          ? `Launched Pro Session (${parsedCookies.length} cookies, ${lsCount + ssCount} storage)`
          : chosen.email
          ? "Viewed Account Credentials"
          : "Opened Tool URL (No Pro Session Yet)",
      });
      if (store.accessLogs.length > 500) store.accessLogs.length = 500;
      try {
        writeStore(store);
      } catch (logErr) {
        console.warn("Access log skipped:", logErr?.code || logErr?.message);
      }

      return sendJson(res, 200, {
        ok: true,
        slot: chosen,
        targetUrl,
        parsedCookies,
        parsedLocalStorage,
        parsedSessionStorage,
        hasProSession,
      });
    }

    // ================= ADMIN PANEL APIs =================
    if (pathname.startsWith("/api/admin/")) {
      const store = readStore();
      const adminUser = getSessionUser(req, store);
      if (!adminUser || adminUser.role !== "admin") {
        return sendJson(res, 403, { error: "Admin privileges required." });
      }

      if (pathname === "/api/admin/overview" && method === "GET") {
        const totalRevenue = store.orders
          .filter((o) => o.status !== "Refunded" && o.status !== "Cancelled")
          .reduce((sum, o) => sum + Number(o.total || 0), 0);
        const pendingOrdersCount = store.orders.filter((o) => o.status === "Pending Approval").length;
        const activeSubsCount = store.subscriptions.filter((s) => s.status === "Active").length;

        return sendJson(res, 200, {
          stats: {
            totalRevenue,
            pendingOrdersCount,
            activeSubsCount,
            totalOrders: store.orders.length,
            totalUsers: store.users.length,
            totalLaunches: store.accessLogs.length,
          },
          settings: store.settings,
          orders: [...store.orders].sort((a, b) => (b.createdAt || "").localeCompare(a.createdAt || "")),
          subscriptions: [...store.subscriptions].sort((a, b) =>
            (b.createdAt || b.activatedAt || "").localeCompare(a.createdAt || a.activatedAt || "")
          ),
          users: store.users.map(sanitizeUser),
          toolVault: store.toolVault,
          vaultReadiness: buildVaultReadiness(store.toolVault),
          coupons: store.coupons,
          accessLogs: store.accessLogs.slice(0, 120),
        });
      }

      if (pathname === "/api/admin/settings" && method === "PATCH") {
        const body = await readBody(req);
        if (body.fulfillmentMode === "manual" || body.fulfillmentMode === "auto") {
          store.settings.fulfillmentMode = body.fulfillmentMode;
        }
        if (body.extensionDownloadUrl !== undefined) {
          store.settings.extensionDownloadUrl = String(body.extensionDownloadUrl).trim();
        }
        if (body.extensionVersion !== undefined) {
          store.settings.extensionVersion = String(body.extensionVersion).trim();
        }
        if (body.whatsappNumber !== undefined) {
          store.settings.whatsappNumber = String(body.whatsappNumber).trim();
        }
        if (body.accessNoticeBn !== undefined) {
          store.settings.accessNoticeBn = String(body.accessNoticeBn).trim();
        }
        writeStore(store);
        return sendJson(res, 200, { settings: store.settings });
      }

      if (pathname.startsWith("/api/admin/orders/") && pathname.endsWith("/approve") && method === "POST") {
        const orderId = decodeURIComponent(
          pathname.slice("/api/admin/orders/".length, pathname.length - "/approve".length)
        ).replace(/\/+$/, "");
        const body = await readBody(req);
        const order = store.orders.find((o) => o.id === orderId);
        if (!order) return sendJson(res, 404, { error: "Order not found." });

        const now = new Date();
        order.status = "Completed";
        order.approvedBy = adminUser.email;
        order.approvedAt = now.toISOString();

        const updatedSubs = [];
        for (const sub of store.subscriptions) {
          if (sub.orderId === order.id) {
            const days = durationToDays(sub.duration);
            sub.status = "Active";
            sub.activatedAt = now.toISOString();
            sub.expiresAt = new Date(now.getTime() + days * 24 * 60 * 60 * 1000).toISOString();
            sub.approvedBy = adminUser.email;
            sub.deliveryNote = `Approved & access granted by ${adminUser.email}.`;
            if (body.customAccess && body.customAccess.enabled) {
              sub.customAccess = {
                enabled: true,
                accessType: body.customAccess.accessType || "provide_link",
                provideUrl: String(body.customAccess.provideUrl || "").trim(),
                email: String(body.customAccess.email || "").trim(),
                password: String(body.customAccess.password || "").trim(),
                cookieData: String(body.customAccess.cookieData || "").trim(),
                note: String(body.customAccess.note || "").trim(),
              };
            }
            updatedSubs.push(sub);
          }
        }

        writeStore(store);
        return sendJson(res, 200, { order, subscriptions: updatedSubs });
      }

      if (pathname.startsWith("/api/admin/orders/") && pathname.endsWith("/status") && method === "POST") {
        const orderId = decodeURIComponent(
          pathname.slice("/api/admin/orders/".length, pathname.length - "/status".length)
        ).replace(/\/+$/, "");
        const body = await readBody(req);
        const order = store.orders.find((o) => o.id === orderId);
        if (!order) return sendJson(res, 404, { error: "Order not found." });

        order.status = String(body.status || "Pending Approval");
        for (const sub of store.subscriptions) {
          if (sub.orderId === order.id) {
            if (order.status === "Completed") sub.status = "Active";
            else if (order.status === "Pending Approval") sub.status = "Pending Approval";
            else sub.status = "Suspended";
          }
        }
        writeStore(store);
        return sendJson(res, 200, { order });
      }

      if (pathname === "/api/admin/subscriptions/grant" && method === "POST") {
        const body = await readBody(req);
        const email = String(body.email || "").trim().toLowerCase();
        const productSlug = String(body.productSlug || "").trim();
        const duration = String(body.duration || "1 Month").trim();
        if (!email || !email.includes("@")) {
          return sendJson(res, 400, { error: "Valid user email is required." });
        }
        const catalog = loadCatalog();
        const prod = catalog.products.find((p) => p.slug === productSlug);
        if (!prod) return sendJson(res, 400, { error: "Valid tool product is required." });

        const targetUser = store.users.find((u) => u.email.toLowerCase() === email);
        const now = new Date();
        const days = durationToDays(duration);
        const sub = {
          id: `sub_${crypto.randomBytes(5).toString("hex")}`,
          orderId: `ADMIN-${crypto.randomInt(10000, 99999)}`,
          userId: targetUser ? targetUser.id : null,
          email,
          productSlug: prod.slug,
          productName: prod.name,
          image: prod.image,
          duration,
          status: "Active",
          accessUrl: `/access/${prod.slug}`,
          activatedAt: now.toISOString(),
          expiresAt: new Date(now.getTime() + days * 24 * 60 * 60 * 1000).toISOString(),
          approvedBy: adminUser.email,
          customAccess: body.customAccess?.enabled
            ? {
                enabled: true,
                accessType: body.customAccess.accessType || "provide_link",
                provideUrl: String(body.customAccess.provideUrl || "").trim(),
                email: String(body.customAccess.email || "").trim(),
                password: String(body.customAccess.password || "").trim(),
                cookieData: String(body.customAccess.cookieData || "").trim(),
                note: String(body.customAccess.note || "").trim(),
              }
            : null,
          deliveryNote: `Manually granted by ${adminUser.email}.`,
          createdAt: now.toISOString(),
        };
        store.subscriptions.unshift(sub);
        writeStore(store);
        return sendJson(res, 201, { subscription: sub });
      }

      if (pathname.startsWith("/api/admin/subscriptions/") && method === "PATCH") {
        const subId = decodeURIComponent(pathname.slice("/api/admin/subscriptions/".length)).replace(/\/+$/, "");
        const body = await readBody(req);
        const sub = store.subscriptions.find((s) => s.id === subId);
        if (!sub) return sendJson(res, 404, { error: "Subscription not found." });

        if (body.status) {
          sub.status = String(body.status);
          if (sub.status === "Active" && !sub.activatedAt) {
            sub.activatedAt = new Date().toISOString();
          }
        }
        if (body.duration) sub.duration = String(body.duration);
        if (body.extendDays) {
          const base = Math.max(Date.now(), new Date(sub.expiresAt || Date.now()).getTime());
          sub.expiresAt = new Date(base + Number(body.extendDays) * 86400000).toISOString();
        }
        if (body.expiresAt) sub.expiresAt = new Date(body.expiresAt).toISOString();
        if (body.customAccess !== undefined) {
          sub.customAccess = body.customAccess?.enabled
            ? {
                enabled: true,
                accessType: body.customAccess.accessType || "provide_link",
                provideUrl: String(body.customAccess.provideUrl || "").trim(),
                email: String(body.customAccess.email || "").trim(),
                password: String(body.customAccess.password || "").trim(),
                cookieData: String(body.customAccess.cookieData || "").trim(),
                note: String(body.customAccess.note || "").trim(),
              }
            : null;
        }
        writeStore(store);
        return sendJson(res, 200, { subscription: sub });
      }

      if (pathname.startsWith("/api/admin/subscriptions/") && method === "DELETE") {
        const subId = decodeURIComponent(pathname.slice("/api/admin/subscriptions/".length)).replace(/\/+$/, "");
        store.subscriptions = store.subscriptions.filter((s) => s.id !== subId);
        writeStore(store);
        return sendJson(res, 200, { ok: true });
      }

      if (pathname.startsWith("/api/admin/vault/") && pathname.endsWith("/capture") && method === "POST") {
        const slug = decodeURIComponent(
          pathname.slice("/api/admin/vault/".length, pathname.length - "/capture".length)
        ).replace(/\/+$/, "");
        const body = await readBody(req);
        const vault = store.toolVault[slug];
        if (!vault) return sendJson(res, 404, { error: "Tool not found in vault." });

        const slotIndex = Math.max(0, parseInt(body.slotIndex, 10) || 0);
        const cookies = Array.isArray(body.cookies) ? body.cookies : [];
        const localStorage =
          body.localStorage && typeof body.localStorage === "object" && !Array.isArray(body.localStorage)
            ? body.localStorage
            : {};
        const sessionStorage =
          body.sessionStorage && typeof body.sessionStorage === "object" && !Array.isArray(body.sessionStorage)
            ? body.sessionStorage
            : {};
        if (cookies.length === 0 && Object.keys(localStorage).length === 0 && Object.keys(sessionStorage).length === 0) {
          return sendJson(res, 400, { error: "No cookies or storage keys were captured from that tab." });
        }

        const catalog = loadCatalog();
        const prod = catalog.products.find((p) => p.slug === slug);
        while (vault.slots.length <= slotIndex) {
          vault.slots.push({
            id: `slot_${slug}_${vault.slots.length + 1}`,
            label: `${prod?.name || slug} — Server ${vault.slots.length + 1}`,
            providerTag: "bMax",
            accessType: "cookie_session",
            provideUrl: TOOL_OFFICIAL_URLS[slug] || "https://chatgpt.com/",
            email: "",
            password: "",
            cookieData: "",
            note: "",
            status: "active",
          });
        }

        const targetSlot = vault.slots[slotIndex];
        targetSlot.accessType = "cookie_session";
        targetSlot.provideUrl = String(body.targetUrl || targetSlot.provideUrl || TOOL_OFFICIAL_URLS[slug] || "");
        targetSlot.cookieData = JSON.stringify({
          cookies,
          localStorage,
          sessionStorage,
          capturedFrom: targetSlot.provideUrl,
          capturedAt: new Date().toISOString(),
        });
        targetSlot.note = String(
          body.note || `Pro session synced on ${new Date().toLocaleDateString()}`
        );
        targetSlot.status = "active";

        writeStore(store);
        return sendJson(res, 200, {
          ok: true,
          slug,
          slotIndex,
          cookieCount: cookies.length,
          localStorageCount: Object.keys(localStorage).length,
          sessionStorageCount: Object.keys(sessionStorage).length,
        });
      }

      if (pathname.startsWith("/api/admin/vault/") && method === "PUT") {
        const slug = decodeURIComponent(pathname.slice("/api/admin/vault/".length)).replace(/\/+$/, "");
        const body = await readBody(req);
        const existing = store.toolVault[slug] || { slug, slots: [], includedTools: [] };

        store.toolVault[slug] = {
          slug,
          requireExtension: Boolean(body.requireExtension),
          instructions: String(body.instructions ?? existing.instructions ?? "").trim(),
          includedTools: Array.isArray(body.includedTools) ? body.includedTools : existing.includedTools || [],
          slots: Array.isArray(body.slots)
            ? body.slots.map((sl, i) => ({
                id: sl.id || `slot_${slug}_${Date.now()}_${i}`,
                label: String(sl.label || `Server ${i + 1}`).trim(),
                providerTag: String(sl.providerTag || "bMax").trim(),
                accessType: sl.accessType || "provide_link",
                provideUrl: String(sl.provideUrl || "").trim(),
                email: String(sl.email || "").trim(),
                password: String(sl.password || "").trim(),
                cookieData: String(sl.cookieData || "").trim(),
                note: String(sl.note || "").trim(),
                status: ["active", "snoozed", "offline"].includes(sl.status) ? sl.status : "active",
              }))
            : existing.slots,
        };
        writeStore(store);
        return sendJson(res, 200, { vault: store.toolVault[slug] });
      }

      if (pathname === "/api/admin/coupons" && method === "POST") {
        const body = await readBody(req);
        const code = String(body.code || "").trim().toUpperCase();
        const type = body.type === "fixed" ? "fixed" : "percent";
        const value = Math.max(1, Number(body.value || 10));
        if (!code) return sendJson(res, 400, { error: "Coupon code is required." });
        const label = type === "percent" ? `${value}% OFF` : `${value}.00৳ OFF`;
        store.coupons = store.coupons.filter((c) => c.code.toUpperCase() !== code);
        store.coupons.push({ code, type, value, label, active: true });
        writeStore(store);
        return sendJson(res, 201, { coupons: store.coupons });
      }

      if (pathname.startsWith("/api/admin/coupons/") && method === "DELETE") {
        const code = decodeURIComponent(pathname.slice("/api/admin/coupons/".length)).toUpperCase();
        store.coupons = store.coupons.filter((c) => c.code.toUpperCase() !== code);
        writeStore(store);
        return sendJson(res, 200, { coupons: store.coupons });
      }

      return sendJson(res, 404, { error: "Admin API route not found." });
    }

    if (pathname === "/api/reviews" && method === "GET") {
      const store = readStore();
      const productSlug = urlObj.searchParams.get("product");
      const reviews = productSlug
        ? store.reviews.filter((r) => r.productSlug === productSlug)
        : store.reviews;
      return sendJson(res, 200, {
        reviews: [...reviews].sort((a, b) => b.createdAt.localeCompare(a.createdAt)),
      });
    }

    if (pathname === "/api/reviews" && method === "POST") {
      const body = await readBody(req);
      const author = String(body.author || "").trim();
      const comment = String(body.comment || "").trim();
      const rating = Math.min(5, Math.max(1, parseInt(body.rating, 10) || 5));
      const productSlug = String(body.productSlug || "general").trim();
      const productName = String(body.productName || "MaxTool Platform").trim();

      if (!author || !comment) {
        return sendJson(res, 400, { error: "Please provide your name and review comment." });
      }
      const store = readStore();
      const review = {
        id: `rev_${crypto.randomBytes(5).toString("hex")}`,
        productSlug,
        productName,
        author,
        rating,
        comment,
        createdAt: new Date().toISOString(),
        verified: true,
      };
      store.reviews.unshift(review);
      writeStore(store);
      return sendJson(res, 201, { review });
    }

    if (pathname === "/api/newsletter" && method === "POST") {
      const body = await readBody(req);
      const email = String(body.email || "").trim().toLowerCase();
      if (!email || !email.includes("@")) {
        return sendJson(res, 400, { error: "Please enter a valid email address." });
      }
      const store = readStore();
      if (store.newsletter.some((n) => n.email === email)) {
        return sendJson(res, 200, { ok: true, message: "You are already subscribed to MaxTool offers!" });
      }
      store.newsletter.push({ email, subscribedAt: new Date().toISOString() });
      writeStore(store);
      return sendJson(res, 201, { ok: true, message: "Subscribed! Watch your inbox for exclusive MaxTool deals." });
    }

    return sendJson(res, 404, { error: "API route not found" });
  } catch (err) {
    console.error("API error:", err);
    if (err && err.code === "ENOSPC") {
      return sendJson(res, 507, {
        error: "Server disk is full (ENOSPC). Free some disk space on your Mac and try again.",
      });
    }
    return sendJson(res, 500, { error: "Internal server error" });
  }
}
