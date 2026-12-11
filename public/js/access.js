import { state, escapeHtml, showToast, notify } from "./store.js";

let extVersionDetected =
  typeof document !== "undefined" ? document.documentElement.dataset.maxtoolExtVersion || null : null;
const pendingLaunchCallbacks = new Map();

if (typeof window !== "undefined") {
  window.addEventListener("message", (event) => {
    if (event.source !== window || !event.data || typeof event.data !== "object") return;
    if (event.data.type === "MAXTOOL_EXT_READY") {
      extVersionDetected = event.data.version || "3.5.0";
      notify();
      return;
    }
    if (event.data.type === "MAXTOOL_LAUNCH_RESULT") {
      const cb = pendingLaunchCallbacks.get(event.data.requestId);
      if (cb) {
        pendingLaunchCallbacks.delete(event.data.requestId);
        cb(event.data);
      }
    }
  });
}

export function isExtensionInstalled() {
  if (typeof document !== "undefined" && document.documentElement.dataset.maxtoolExtVersion) {
    extVersionDetected = document.documentElement.dataset.maxtoolExtVersion;
  }
  return extVersionDetected;
}

export function isVersionOutdated(installed, latest) {
  if (!installed || !latest) return false;
  const a = String(installed).split(".").map((n) => parseInt(n, 10) || 0);
  const b = String(latest).split(".").map((n) => parseInt(n, 10) || 0);
  const len = Math.max(a.length, b.length);
  for (let i = 0; i < len; i++) {
    const x = a[i] || 0;
    const y = b[i] || 0;
    if (x < y) return true;
    if (x > y) return false;
  }
  return false;
}

export function getExtensionDownloadMeta(settings) {
  const version = String(settings?.extensionVersion || "3.6.1").trim() || "3.6.1";
  const filename = `maxtool-extension-v${version}.zip`;
  const rawUrl = String(settings?.extensionDownloadUrl || "").trim();
  const url = !rawUrl || rawUrl === "/api/extension/download" ? `/api/extension/download/${filename}` : rawUrl;
  return { version, filename, url };
}

export function pingExtension() {
  if (typeof window !== "undefined") {
    window.postMessage({ type: "MAXTOOL_EXT_PING" }, "*");
  }
}

function parseSessionClient(rawCookieData) {
  if (!rawCookieData || !String(rawCookieData).trim()) return { cookies: [], lsCount: 0 };
  try {
    const parsed = JSON.parse(String(rawCookieData).trim());
    if (Array.isArray(parsed)) return { cookies: parsed, lsCount: 0 };
    if (parsed && typeof parsed === "object") {
      return {
        cookies: Array.isArray(parsed.cookies) ? parsed.cookies : [],
        lsCount:
          parsed.localStorage && typeof parsed.localStorage === "object"
            ? Object.keys(parsed.localStorage).length
            : 0,
      };
    }
  } catch {}
  return { cookies: [], lsCount: 0 };
}

function sendToExtensionLaunch({ targetUrl, cookies, localStorage, sessionStorage, toolName }) {
  return new Promise((resolve) => {
    const requestId = `req_${Date.now()}_${Math.random().toString(16).slice(2)}`;
    const timer = setTimeout(() => {
      pendingLaunchCallbacks.delete(requestId);
      resolve({ ok: false, timeout: true });
    }, 10500);

    pendingLaunchCallbacks.set(requestId, (res) => {
      clearTimeout(timer);
      resolve(res);
    });

    window.postMessage(
      {
        type: "MAXTOOL_LAUNCH_SESSION",
        requestId,
        targetUrl,
        cookies,
        localStorage: localStorage || {},
        sessionStorage: sessionStorage || {},
        toolName,
      },
      "*"
    );
  });
}

export function renderSessionExpiredPage() {
  return `
    <div class="session-expired-page">
      <h1>You are currently logged out.</h1>
      <h1>Please access your dashboard and login again.</h1>
      <div style="display:flex;gap:12px;margin-top:26px;">
        <a href="/login" class="btn btn-teal" data-link>Sign In to Dashboard</a>
        <a href="/" class="btn btn-outline" data-link>Return Home</a>
      </div>
    </div>
  `;
}

export async function fetchAccessPortal(slug, force = false) {
  if (!force && state.accessCache[slug]?.loading) return;
  state.accessCache[slug] = { loading: true };
  pingExtension();
  try {
    const res = await fetch(`/api/access/${encodeURIComponent(slug)}`);
    const data = await res.json();
    state.accessCache[slug] = { loading: false, status: res.status, data };
  } catch {
    state.accessCache[slug] = {
      loading: false,
      status: 500,
      data: { error: "Could not load access portal." },
    };
  }
  notify();
}

export async function launchAccessSlot(slug, slotId) {
  try {
    const res = await fetch(`/api/access/${encodeURIComponent(slug)}/launch`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ slotId }),
    });
    const data = await res.json();
    if (!res.ok) {
      showToast(data.error || "Cannot launch this slot");
      return;
    }

    const slot = data.slot;
    const targetUrl = data.targetUrl || slot.provideUrl;
    const parsedCookies = Array.isArray(data.parsedCookies) ? data.parsedCookies : [];
    const parsedLocalStorage = data.parsedLocalStorage && typeof data.parsedLocalStorage === "object" ? data.parsedLocalStorage : {};
    const parsedSessionStorage =
      data.parsedSessionStorage && typeof data.parsedSessionStorage === "object" ? data.parsedSessionStorage : {};
    const lsCount = Object.keys(parsedLocalStorage).length;
    const ssCount = Object.keys(parsedSessionStorage).length;
    const hasProSession = Boolean(data.hasProSession);
    const extVer = isExtensionInstalled();

    state.ui.accessCredentialReveal = {
      mode: parsedCookies.length || lsCount || ssCount ? "cookies" : slot.email || slot.password ? "credentials" : "link",
      slot: { ...slot, provideUrl: targetUrl },
      cookieCount: parsedCookies.length,
      lsCount,
      ssCount,
      hasProSession,
      extUsed: false,
    };

    if ((parsedCookies.length > 0 || lsCount > 0 || ssCount > 0) && extVer) {
      const extRes = await sendToExtensionLaunch({
        targetUrl,
        cookies: parsedCookies,
        localStorage: parsedLocalStorage,
        sessionStorage: parsedSessionStorage,
        toolName: slot.label,
      });
      if (extRes?.ok) {
        state.ui.accessCredentialReveal.extUsed = true;
        state.ui.accessCredentialReveal.cleared = extRes.cleared || 0;
        state.ui.accessCredentialReveal.injected = extRes.injected || 0;
        state.ui.accessCredentialReveal.injectedLs = (extRes.localStorageCount || 0) + (extRes.sessionStorageCount || 0);
        showToast(
          `Cleared ${extRes.cleared || 0} old cookies, injected ${extRes.injected || 0} Pro cookies & opened ${slot.label}!`,
          "teal"
        );
        notify();
        return;
      }
      showToast(extRes?.error || "Extension failed to inject session. Reload Extension v3.6.1 and try again.");
      notify();
      return;
    }

    if ((parsedCookies.length > 0 || lsCount > 0 || ssCount > 0) && !extVer) {
      showToast("Install & enable MaxTool Extension v3.6.1 to auto-login into the Pro account.");
      notify();
      return;
    }

    if (!hasProSession) {
      showToast("Pro session is not active on this server yet. Please try another server or contact support.");
      notify();
      return;
    }

    showToast(`Loaded Pro login credentials for ${slot.label}`, "teal");
    notify();
  } catch {
    showToast("Network error launching tool access");
  }
}

export function renderAccessPortalPage(slug) {
  const entry = state.accessCache[slug];
  if (!entry || entry.loading) {
    return `
      <div class="access-portal-page">
        <div class="access-portal-shell" style="text-align:center;padding-top:90px;">
          <h2 style="color:var(--ink);">Verifying your MaxTool access...</h2>
        </div>
      </div>
    `;
  }

  if (entry.status === 401 || entry.data?.code === "SESSION_EXPIRED") {
    return renderSessionExpiredPage();
  }

  if (entry.status === 403 && entry.data?.code === "PENDING_APPROVAL") {
    const prod = entry.data.product || {};
    const sub = entry.data.subscription || {};
    return `
      <div class="access-portal-page">
        <div class="access-portal-shell">
          <div class="access-topbar">
            <a href="/my-subscriptions" class="access-close-btn" data-link title="Back to Dashboard">✕</a>
            <span class="status-pill pending">Pending Activation</span>
          </div>
          <div class="access-option-card" style="text-align:center;padding:46px 28px;">
            ${prod.image ? `<img src="${escapeHtml(prod.image)}" alt="${escapeHtml(prod.name)}" style="width:84px;height:84px;border-radius:14px;margin:0 auto 18px;object-fit:cover;" />` : ""}
            <h1 style="margin:0 0 10px;color:var(--ink);font-size:24px;">Subscription Pending Activation</h1>
            <p style="max-width:560px;margin:0 auto 22px;color:var(--body);">
              Your purchase for <strong>${escapeHtml(prod.name || slug)}</strong> (${escapeHtml(sub.duration || "")}) is confirmed! Our team is activating your Pro subscription. Once activated, refresh this page to launch immediately.
            </p>
            <div style="display:flex;justify-content:center;gap:12px;flex-wrap:wrap;">
              <button type="button" class="btn btn-teal" data-action="refresh-access" data-slug="${escapeHtml(slug)}">Refresh Status</button>
              <a href="https://wa.me/8801340236113?text=${encodeURIComponent(`Hi MaxTool Support, please activate my order ${sub.orderId || ""} for ${prod.name || slug}`)}" target="_blank" rel="noopener noreferrer" class="btn btn-outline">Contact Support on WhatsApp</a>
              <a href="/my-subscriptions" class="btn btn-light" data-link>Back to My Subscriptions</a>
            </div>
          </div>
        </div>
      </div>
    `;
  }

  if (entry.status >= 400 || !entry.data?.authorized) {
    const prod = entry.data?.product;
    return `
      <div class="access-portal-page">
        <div class="access-portal-shell">
          <div class="access-topbar">
            <a href="/my-subscriptions" class="access-close-btn" data-link title="Back">✕</a>
          </div>
          <div class="access-option-card" style="text-align:center;padding:46px 28px;">
            <h1 style="margin:0 0 10px;color:var(--ink);">Active Subscription Required</h1>
            <p style="margin:0 0 22px;color:var(--body);">${escapeHtml(entry.data?.error || "You do not have active access for this tool.")}</p>
            <div style="display:flex;justify-content:center;gap:12px;">
              ${prod ? `<a href="/product/${escapeHtml(prod.slug)}" class="btn btn-teal" data-link>Get ${escapeHtml(prod.name)}</a>` : ""}
              <a href="/shop" class="btn btn-outline" data-link>Browse Shop</a>
            </div>
          </div>
        </div>
      </div>
    `;
  }

  const { product, subscription, vault, bundleChildren, settings, adminPreview, grantedViaBundle } = entry.data;
  const custom = subscription?.customAccess?.enabled ? subscription.customAccess : null;
  const slots = vault?.slots || [];
  const extVer = isExtensionInstalled();
  const dl = getExtensionDownloadMeta(settings);
  const outdated = extVer ? isVersionOutdated(extVer, dl.version) : false;

  return `
    <div class="access-portal-page">
      <div class="access-portal-shell">
        <div class="access-topbar">
          <a href="${adminPreview ? "/admin" : "/my-subscriptions"}" class="access-close-btn" data-link title="Close Portal">✕</a>
          <div style="display:flex;align-items:center;gap:10px;flex-wrap:wrap;">
            ${
              !extVer
                ? `<a href="${escapeHtml(dl.url)}" class="status-pill pending" download="${escapeHtml(dl.filename)}" data-action="download-extension" data-filename="${escapeHtml(dl.filename)}">⬇ Download Extension v${escapeHtml(dl.version)}</a>`
                : outdated
                ? `<span class="status-pill pending">⚠️ Old Extension v${escapeHtml(extVer)}</span>
                   <a href="${escapeHtml(dl.url)}" class="status-pill" style="background:#0b1c6d;color:#fff;" download="${escapeHtml(dl.filename)}" data-action="download-extension" data-filename="${escapeHtml(dl.filename)}">⬇ Update to v${escapeHtml(dl.version)}</a>`
                : `<span class="status-pill">✅ MaxTool Extension v${escapeHtml(extVer)} Connected</span>
                   <a href="${escapeHtml(dl.url)}" class="status-pill" style="background:#eefaf7;color:#0f5132;border:1px solid #bce4dc;" download="${escapeHtml(dl.filename)}" data-action="download-extension" data-filename="${escapeHtml(dl.filename)}">⬇ Download ZIP</a>`
            }
            ${adminPreview ? `<span class="status-pill pending">Preview Mode</span>` : `<span class="status-pill">Active Access</span>`}
            ${grantedViaBundle ? `<span class="status-pill">Included in ${escapeHtml(grantedViaBundle)}</span>` : ""}
          </div>
        </div>

        <!-- Logo Card -->
        <div class="access-logo-card">
          <div class="access-logo-left">
            <img src="${escapeHtml(product.image)}" alt="${escapeHtml(product.name)}" />
            <div>
              <h2 style="margin:0 0 4px;font-size:20px;color:var(--ink);">${escapeHtml(product.name)}</h2>
              <div style="font-size:13px;color:var(--muted);">
                ${(product.categories || []).map((c) => escapeHtml(c.name)).join(" • ")}
                ${subscription?.duration ? ` &bull; Plan: <strong>${escapeHtml(subscription.duration)}</strong>` : ""}
              </div>
            </div>
          </div>
          <div style="font-size:13px;color:var(--muted);text-align:right;">
            <div>Valid Until</div>
            <strong style="color:var(--ink);">${subscription?.expiresAt ? new Date(subscription.expiresAt).toLocaleDateString() : "Active"}</strong>
          </div>
        </div>

        ${
          vault.requireExtension && (!extVer || outdated) && !state.ui.accessBypassExtension
            ? `
              <!-- Extension Gate Card -->
              <div class="access-extension-card">
                <h2>${outdated ? `Update to MaxTool Extension v${escapeHtml(dl.version)} (v${escapeHtml(extVer)} detected)` : "Download the extension below to access"}</h2>
                <div class="access-extension-guide">
                  <strong>Quick Setup Guide:</strong><br/>
                  1. Download the extension file below. 2. Extract (unzip) the downloaded ZIP file. 3. Open your browser and go to <code>chrome://extensions</code> (or <code>brave://extensions</code>).<br/>
                  4. Enable Developer mode. 5. Click "Load unpacked" and select the extracted <code>maxtool-extension</code> folder. 6. Refresh this page.
                </div>
                <div style="display:flex;justify-content:center;gap:12px;flex-wrap:wrap;">
                  <a href="${escapeHtml(dl.url)}" class="access-ext-btn" download="${escapeHtml(dl.filename)}" data-action="download-extension" data-filename="${escapeHtml(dl.filename)}">
                    Download Extension (v${escapeHtml(dl.version)})
                  </a>
                  <button type="button" class="btn btn-outline" data-action="bypass-ext-gate" style="border-radius:12px;padding:12px 22px;">
                    Continue Without Extension &rarr;
                  </button>
                </div>
                <p class="access-ext-note-bn">
                  💡 ইতিমধ্যে আমাদের কোন এক্সটেনশন আপনার ব্রাউজারে থেকে থাকলে রিমুভ করে নতুন এক্সটেনশন ইন্সটল করুন।
                </p>
              </div>
            `
            : ""
        }

        ${
          custom
            ? `
              <div class="access-option-card" style="border:2px solid var(--teal);background:#f3fbf9;">
                <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:14px;flex-wrap:wrap;gap:10px;">
                  <div>
                    <span class="status-pill" style="margin-bottom:6px;">Personal Assigned Access</span>
                    <h2 style="margin:4px 0 0;font-size:20px;color:var(--ink);">Direct Pro Access Assigned</h2>
                  </div>
                  ${
                    custom.provideUrl || custom.cookieData
                      ? `<button type="button" class="btn btn-teal" data-action="launch-slot" data-slug="${escapeHtml(product.slug)}" data-slot-id="custom">Launch Assigned Access &rarr;</button>`
                      : ""
                  }
                </div>
                ${
                  custom.email || custom.password
                    ? `<div style="display:grid;grid-template-columns:1fr 1fr;gap:12px;background:#fff;padding:14px;border-radius:10px;border:1px solid #d9ece8;margin-bottom:10px;">
                        <div>
                          <div style="font-size:12px;color:var(--muted);">Account Email / Username</div>
                          <div style="font-weight:700;color:var(--ink);display:flex;align-items:center;justify-content:space-between;gap:8px;">
                            <span>${escapeHtml(custom.email || "—")}</span>
                            ${custom.email ? `<button type="button" class="btn btn-light" style="padding:4px 10px;font-size:12px;" data-action="copy-text" data-text="${escapeHtml(custom.email)}">Copy</button>` : ""}
                          </div>
                        </div>
                        <div>
                          <div style="font-size:12px;color:var(--muted);">Account Password</div>
                          <div style="font-weight:700;color:var(--ink);display:flex;align-items:center;justify-content:space-between;gap:8px;">
                            <span>${escapeHtml(custom.password || "—")}</span>
                            ${custom.password ? `<button type="button" class="btn btn-light" style="padding:4px 10px;font-size:12px;" data-action="copy-text" data-text="${escapeHtml(custom.password)}">Copy</button>` : ""}
                          </div>
                        </div>
                      </div>`
                    : ""
                }
                ${custom.cookieData ? `<div style="margin-bottom:10px;"><div style="font-size:12px;color:var(--muted);margin-bottom:4px;">Session Cookie / Token Ready</div><pre style="margin:0;background:#fff;border:1px solid #d9ece8;padding:10px;border-radius:8px;font-size:12px;overflow-x:auto;max-height:110px;">${escapeHtml(custom.cookieData)}</pre></div>` : ""}
                ${custom.note ? `<div style="font-size:13.5px;color:var(--body);"><strong>Usage Note:</strong> ${escapeHtml(custom.note)}</div>` : ""}
              </div>
            `
            : ""
        }

        <!-- Main Access Buttons Grid -->
        <div id="maxtoolAccountAccessOption" class="access-option-card">
          <div class="access-option-header">
            <h1>Click on the button below to access</h1>
            <p>${escapeHtml(vault.instructions || "Select any active server below to launch your tool session.")}</p>
          </div>

          ${
            slots.length === 0
              ? `<p style="text-align:center;color:var(--muted);">No server slots configured yet for this tool.</p>`
              : `<div class="access-button-grid">
                  ${slots
                    .map((sl) => {
                      const isOffline = sl.status === "offline";
                      const isSnoozed = sl.status === "snoozed";
                      const { cookies: slCookies, lsCount: slLsCount } = parseSessionClient(sl.cookieData);
                      const hasSession = slCookies.length > 0 || slLsCount > 0;
                      const hasCreds = Boolean(sl.email && sl.password);
                      return `
                        <button
                          type="button"
                          class="access-server-btn ${isSnoozed ? "snoozed" : ""} ${isOffline ? "offline" : ""}"
                          data-action="launch-slot"
                          data-slug="${escapeHtml(product.slug)}"
                          data-slot-id="${escapeHtml(sl.id)}"
                          ${isOffline ? "disabled" : ""}
                        >
                          <span class="access-provider-tag">
                            <span>${escapeHtml(sl.providerTag || "MaxTool")}</span>
                            <span class="status-pill ${escapeHtml(sl.status)}">${escapeHtml(sl.status)}</span>
                          </span>
                          <span class="access-server-title">${escapeHtml(sl.label)}</span>
                          <span style="font-size:12.5px;color:${hasSession || hasCreds ? "var(--teal)" : "#b26a00"};font-weight:600;">
                            ${
                              hasSession
                                ? `🟢 Pro Session Ready (${slCookies.length} cookies)`
                                : hasCreds
                                ? "🔑 Pro Login Credentials Ready"
                                : "⚠️ Pro Session Not Uploaded Yet"
                            }
                          </span>
                        </button>
                      `;
                    })
                    .join("")}
                </div>`
          }

          ${
            state.ui.accessCredentialReveal
              ? (() => {
                  const rev = state.ui.accessCredentialReveal;
                  const sl = rev.slot;
                  return `
                    <div style="background:#f8fafc;border:1.5px solid var(--teal);border-radius:12px;padding:18px;margin-bottom:18px;">
                      <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:10px;">
                        <strong style="color:var(--ink);">Active Session Details: ${escapeHtml(sl.label)}</strong>
                        <button type="button" class="btn btn-light" style="padding:4px 10px;font-size:12px;" data-action="close-access-reveal">Hide</button>
                      </div>
                      ${
                        rev.extUsed
                          ? `<div style="padding:10px 12px;background:#e6f6ee;color:#157347;border-radius:8px;font-size:13.5px;margin-bottom:10px;">
                              ✅ Cleared <strong>${rev.cleared || 0}</strong> stale cookies, injected <strong>${rev.injected}</strong> Pro cookies${rev.injectedLs ? ` + <strong>${rev.injectedLs}</strong> storage keys` : ""} via MaxTool Extension and opened <strong>${escapeHtml(sl.provideUrl)}</strong>!
                            </div>`
                          : rev.cookieCount > 0 || rev.lsCount > 0
                          ? `<div style="padding:10px 12px;background:#fff8e1;color:#7c4d00;border-radius:8px;font-size:13.5px;margin-bottom:10px;">
                              🍪 This slot has <strong>${rev.cookieCount} Pro session cookies</strong> ready for 1-click login. Load <a href="${escapeHtml(dl.url)}" style="text-decoration:underline;font-weight:700;" download="${escapeHtml(dl.filename)}" data-action="download-extension" data-filename="${escapeHtml(dl.filename)}">MaxTool Extension (v${escapeHtml(dl.version)})</a> and refresh to auto-login!
                            </div>`
                          : !rev.hasProSession
                          ? `<div style="padding:12px 14px;background:#fff8e1;border:1px solid #ffe082;color:#7c4d00;border-radius:8px;font-size:13.5px;margin-bottom:10px;">
                              <strong>⚠️ Pro Session Not Uploaded Yet:</strong> Opening the bare website without a paid Pro cookie/account will only show the Free/logged-out version.
                              ${
                                state.user?.role === "admin"
                                  ? `<div style="margin-top:8px;"><a href="/admin" class="btn btn-teal" style="padding:6px 12px;font-size:12.5px;" data-link>Configure Pro Session in Vault &rarr;</a></div>`
                                  : `<div style="margin-top:6px;">Please contact Support on WhatsApp to activate the Pro session for <strong>${escapeHtml(product.name)}</strong>.</div>`
                              }
                            </div>`
                          : ""
                      }
                      ${
                        sl.provideUrl
                          ? `<div style="margin-bottom:10px;font-size:13.5px;">
                              <strong>Target URL:</strong>
                              <a href="${escapeHtml(sl.provideUrl)}" target="_blank" rel="noopener noreferrer" style="color:var(--teal);text-decoration:underline;word-break:break-all;">${escapeHtml(sl.provideUrl)}</a>
                              <button type="button" class="btn btn-light" style="padding:3px 9px;font-size:12px;margin-left:8px;" data-action="copy-text" data-text="${escapeHtml(sl.provideUrl)}">Copy URL</button>
                            </div>`
                          : ""
                      }
                      ${
                        sl.email || sl.password
                          ? `<div style="display:grid;grid-template-columns:1fr 1fr;gap:12px;margin-bottom:10px;">
                              <div><strong>Email:</strong> ${escapeHtml(sl.email || "—")} ${sl.email ? `<button type="button" class="btn btn-light" style="padding:2px 8px;font-size:11px;" data-action="copy-text" data-text="${escapeHtml(sl.email)}">Copy</button>` : ""}</div>
                              <div><strong>Password:</strong> ${escapeHtml(sl.password || "—")} ${sl.password ? `<button type="button" class="btn btn-light" style="padding:2px 8px;font-size:11px;" data-action="copy-text" data-text="${escapeHtml(sl.password)}">Copy</button>` : ""}</div>
                            </div>`
                          : ""
                      }
                      ${
                        sl.cookieData
                          ? `<div style="margin-bottom:8px;">
                              <div style="display:flex;justify-content:space-between;align-items:center;">
                                <strong>Cookie Data (JSON):</strong>
                                <button type="button" class="btn btn-light" style="padding:2px 8px;font-size:11px;" data-action="copy-text" data-text="${escapeHtml(sl.cookieData)}">Copy Cookies</button>
                              </div>
                              <pre style="margin:4px 0 0;background:#fff;padding:8px;border-radius:6px;border:1px solid #e2e8f0;font-size:12px;overflow-x:auto;max-height:110px;">${escapeHtml(sl.cookieData)}</pre>
                            </div>`
                          : ""
                      }
                      ${sl.note ? `<div style="font-size:13px;color:var(--body);">${escapeHtml(sl.note)}</div>` : ""}
                    </div>
                  `;
                })()
              : ""
          }

          <div class="access-instruction-bar">
            ${escapeHtml(settings.accessNoticeBn || "💡 একটি অ্যাকাউন্ট কাজ না করলে, পরবর্তী অ্যাকাউন্টে লগইন করুন।")}
          </div>
        </div>

        ${
          bundleChildren && bundleChildren.length > 0
            ? `
              <div class="access-option-card">
                <div class="access-option-header" style="margin-bottom:18px;">
                  <h2 style="margin:0 0 6px;font-size:21px;color:var(--ink);">Included Tools in This Package (${bundleChildren.length})</h2>
                  <p>Click any tool below to open its dedicated access servers immediately.</p>
                </div>
                <div class="access-button-grid">
                  ${bundleChildren
                    .map(
                      (ch) => `
                    <a href="/access/${escapeHtml(ch.slug)}" class="access-server-btn" data-link style="flex-direction:row;align-items:center;gap:12px;">
                      <img src="${escapeHtml(ch.image)}" alt="${escapeHtml(ch.name)}" style="width:46px;height:46px;border-radius:8px;object-fit:cover;" />
                      <div>
                        <div class="access-server-title" style="font-size:14.5px;">${escapeHtml(ch.name)}</div>
                        <div style="font-size:12.5px;color:var(--teal);font-weight:600;">Open Access &rarr;</div>
                      </div>
                    </a>
                  `
                    )
                    .join("")}
                </div>
              </div>
            `
            : ""
        }
      </div>
    </div>
  `;
}
