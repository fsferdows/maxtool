import { state, escapeHtml, formatPrice, showToast, notify } from "./store.js";
import { ICONS } from "./components.js";
import { getExtensionDownloadMeta } from "./access.js";

let adminLoading = false;

export async function fetchAdminOverview() {
  if (adminLoading) return;
  adminLoading = true;
  state.adminError = null;
  try {
    const res = await fetch("/api/admin/overview");
    if (!res.ok) {
      const errData = await res.json().catch(() => ({}));
      state.adminError = errData.error || `Failed to load Admin workspace (${res.status})`;
      return;
    }
    state.adminData = await res.json();
  } catch {
    state.adminError = "Network error loading Admin workspace.";
  } finally {
    adminLoading = false;
    notify();
  }
}

function statusPillClass(status = "") {
  const s = status.toLowerCase();
  if (s.includes("pending")) return "pending";
  if (s.includes("suspend") || s.includes("refund") || s.includes("cancel") || s.includes("expired")) {
    return "suspended";
  }
  if (modal.type === "edit-slot") {
    const sl = modal.slot || {};
    return `
      <div class="modal-backdrop" data-action="admin-close-modal">
        <div class="modal-card" style="max-width:600px;" onclick="event.stopPropagation()">
          <button type="button" class="modal-close-btn" data-action="admin-close-modal">${ICONS.close}</button>
          <h2 style="margin:0 0 16px;color:var(--ink);">Edit Access Slot: ${escapeHtml(sl.label || "")}</h2>
          <form id="admin-edit-slot-form" data-slug="${escapeHtml(modal.slug)}" data-index="${modal.index}">
            <div class="form-row-2">
              <div class="field-group">
                <label class="field-label">Server / Button Label *</label>
                <input type="text" name="label" class="field-input" required value="${escapeHtml(sl.label || "")}" />
              </div>
              <div class="field-group">
                <label class="field-label">Provider Tag</label>
                <input type="text" name="providerTag" class="field-input" value="${escapeHtml(sl.providerTag || "")}" />
              </div>
            </div>
            <div class="form-row-2">
              <div class="field-group">
                <label class="field-label">Access Type</label>
                <select name="accessType" class="field-input">
                  <option value="cookie_session" ${sl.accessType === "cookie_session" ? "selected" : ""}>1-Click Cookie Session (Extension)</option>
                  <option value="provide_link" ${sl.accessType === "provide_link" ? "selected" : ""}>Provide Link URL</option>
                  <option value="credentials" ${sl.accessType === "credentials" ? "selected" : ""}>Account Email &amp; Password</option>
                  <option value="personal_activation" ${sl.accessType === "personal_activation" ? "selected" : ""}>Personal Email Activation</option>
                </select>
              </div>
              <div class="field-group">
                <label class="field-label">Status</label>
                <select name="status" class="field-input">
                  <option value="active" ${sl.status === "active" ? "selected" : ""}>active</option>
                  <option value="snoozed" ${sl.status === "snoozed" ? "selected" : ""}>snoozed</option>
                  <option value="offline" ${sl.status === "offline" ? "selected" : ""}>offline</option>
                </select>
              </div>
            </div>
            <div class="field-group">
              <label class="field-label">Target Tool / Provide Link URL</label>
              <input type="url" name="provideUrl" class="field-input" value="${escapeHtml(sl.provideUrl || "")}" />
            </div>
            <div class="form-row-2">
              <div class="field-group">
                <label class="field-label">Account Email (optional)</label>
                <input type="text" name="email" class="field-input" value="${escapeHtml(sl.email || "")}" />
              </div>
              <div class="field-group">
                <label class="field-label">Account Password (optional)</label>
                <input type="text" name="password" class="field-input" value="${escapeHtml(sl.password || "")}" />
              </div>
            </div>
            <div class="field-group">
              <label class="field-label">Session Cookies JSON (paste exported JSON array)</label>
              <textarea name="cookieData" class="field-input" style="height:110px;padding:10px;font-family:monospace;font-size:12px;" placeholder='[{"name":"session_id","value":"...","domain":".chatgpt.com"}]'>${escapeHtml(sl.cookieData || "")}</textarea>
            </div>
            <div class="field-group">
              <label class="field-label">Usage Note</label>
              <input type="text" name="note" class="field-input" value="${escapeHtml(sl.note || "")}" />
            </div>
            <button type="submit" class="btn btn-teal" style="width:100%;">Save Access Slot</button>
          </form>
        </div>
      </div>
    `;
  }

  return "";
}

function renderAdminLoginScreen() {
  return `
    <div class="auth-split-page">
      <div class="auth-left">
        <div style="position:absolute;top:22px;left:28px;">
          <a href="/" data-link><img src="/images/logo.svg" alt="MaxTool" style="height:26px;" /></a>
        </div>
        <div class="auth-card">
          <h1>Admin Panel</h1>
          <p class="auth-subtitle">Sign in with your MaxTool Administrator account to manage orders, approve access, and configure tool provide links.</p>

          ${
            state.user && state.user.role !== "admin"
              ? `<div style="margin-bottom:16px;padding:12px 14px;background:#fff8e1;border:1px solid #ffe082;border-radius:10px;font-size:13px;color:#7c4d00;">
                  Currently signed in as customer <strong>${escapeHtml(state.user.email)}</strong>. Submit below to switch directly to your Admin account.
                </div>`
              : ""
          }

          <form id="admin-login-form">
            <div class="field-group">
              <label class="field-label">Admin Email</label>
              <div class="auth-input-wrap">
                <span class="auth-input-icon">${ICONS.user}</span>
                <input type="email" name="email" class="auth-input" value="admin@maxtool.io" required />
              </div>
            </div>

            <div class="field-group">
              <label class="field-label">Password</label>
              <div class="auth-input-wrap">
                <span class="auth-input-icon">🔒</span>
                <input type="password" id="admin-pass-input" name="password" class="auth-input" value="Admin@123" required />
                <button type="button" class="auth-eye-btn" data-action="toggle-password" data-target="admin-pass-input">${ICONS.eye}</button>
              </div>
            </div>

            <div id="admin-auth-err" style="color:#c62828;font-size:13.5px;margin-bottom:10px;"></div>
            <button type="submit" class="auth-submit-btn">SIGN IN TO ADMIN PANEL</button>
          </form>

          <div style="margin-top:18px;padding:12px 14px;background:#f8fafc;border:1px solid #e2e8f0;border-radius:10px;font-size:13px;color:var(--body);">
            <strong>Default Admin Credentials:</strong><br/>
            Email: <code>admin@maxtool.io</code> &bull; Password: <code>Admin@123</code>
          </div>
        </div>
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
            MaxTool Provisioning Engine — Approve customer orders, manage multi-server Provide Links (<code>bMax / dMax / xMax</code>), assign custom tool access, and monitor live access logs in real time.
          </div>
          <div class="auth-circle-badge">
            <img src="/images/logo-circle.avif" alt="MaxTool" />
            <span style="font-size:18px;font-weight:600;">MaxTool Admin</span>
          </div>
        </div>
      </div>
    </div>
  `;
}

function renderOverviewTab(data) {
  const { stats, orders, settings, accessLogs } = data;
  const pendingOrders = orders.filter((o) => o.status === "Pending Approval");

  return `
    <div class="admin-kpi-grid">
      <div class="admin-kpi-card">
        <div class="admin-kpi-label">Total Revenue</div>
        <div class="admin-kpi-value">${formatPrice(stats.totalRevenue)}</div>
      </div>
      <div class="admin-kpi-card">
        <div class="admin-kpi-label">Pending Approval Orders</div>
        <div class="admin-kpi-value" style="color:${stats.pendingOrdersCount > 0 ? "#b26a00" : "var(--teal)"};">${stats.pendingOrdersCount}</div>
      </div>
      <div class="admin-kpi-card">
        <div class="admin-kpi-label">Active Subscriptions</div>
        <div class="admin-kpi-value" style="color:var(--teal);">${stats.activeSubsCount}</div>
      </div>
      <div class="admin-kpi-card">
        <div class="admin-kpi-label">Tool Access Launches</div>
        <div class="admin-kpi-value">${stats.totalLaunches}</div>
      </div>
    </div>

    <div class="admin-panel-card" style="display:flex;align-items:center;justify-content:space-between;gap:16px;flex-wrap:wrap;">
      <div>
        <h3 style="margin:0 0 4px;color:var(--ink);">Order Fulfillment Mode</h3>
        <p style="margin:0;font-size:13.5px;color:var(--muted);">
          ${
            settings.fulfillmentMode === "manual"
              ? "Manual Admin Approval: Customer orders wait in Pending Approval until you click Grant Access."
              : "Auto-Grant on Checkout: Customers get immediate access to configured Tool Vault servers upon payment."
          }
        </p>
      </div>
      <div style="display:flex;gap:8px;">
        <button type="button" class="btn ${settings.fulfillmentMode === "manual" ? "btn-teal" : "btn-light"}" data-action="admin-set-mode" data-mode="manual">Manual Approval</button>
        <button type="button" class="btn ${settings.fulfillmentMode === "auto" ? "btn-teal" : "btn-light"}" data-action="admin-set-mode" data-mode="auto">Auto-Grant</button>
      </div>
    </div>

    <div class="admin-panel-card">
      <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:14px;">
        <h3 style="margin:0;color:var(--ink);">Pending Orders Waiting for Access (${pendingOrders.length})</h3>
        <button type="button" class="btn btn-outline" style="padding:7px 14px;font-size:13px;" data-action="admin-tab" data-tab="orders">View All Orders</button>
      </div>
      ${
        pendingOrders.length === 0
          ? `<p style="margin:0;color:var(--muted);">No pending orders right now.</p>`
          : `<div class="admin-table-wrap">
              <table class="admin-table">
                <thead>
                  <tr>
                    <th>Order ID</th>
                    <th>Customer</th>
                    <th>Purchased Tools</th>
                    <th>Total</th>
                    <th>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  ${pendingOrders
                    .map(
                      (o) => `
                    <tr>
                      <td><strong>${escapeHtml(o.id)}</strong></td>
                      <td>
                        <div><strong>${escapeHtml(o.billing.firstName)} ${escapeHtml(o.billing.lastName)}</strong></div>
                        <div style="font-size:12px;color:var(--muted);">${escapeHtml(o.billing.email)} &bull; ${escapeHtml(o.billing.phone)}</div>
                      </td>
                      <td>
                        ${o.items
                          .map((i) => {
                            const vr = data.vaultReadiness?.[i.slug];
                            const readyTag = vr?.ready
                              ? `<span class="status-pill" style="font-size:11px;padding:2px 7px;">✅ Pro Ready</span>`
                              : `<span class="status-pill pending" style="font-size:11px;padding:2px 7px;">⚠️ Needs Pro Session</span>`;
                            return `<div style="margin-bottom:4px;">${escapeHtml(i.name)} (${escapeHtml(i.duration)}) ${readyTag}</div>`;
                          })
                          .join("")}
                      </td>
                      <td><strong>${formatPrice(o.total)}</strong></td>
                      <td>
                        <div style="display:flex;gap:8px;flex-wrap:wrap;">
                          <button type="button" class="btn btn-teal" style="padding:7px 12px;font-size:12.5px;" data-action="admin-approve-order" data-id="${escapeHtml(o.id)}">Approve &amp; Grant Access</button>
                          <button type="button" class="btn btn-outline" style="padding:7px 12px;font-size:12.5px;" data-action="admin-open-approve-custom" data-id="${escapeHtml(o.id)}">Assign Custom Link</button>
                        </div>
                      </td>
                    </tr>
                  `
                    )
                    .join("")}
                </tbody>
              </table>
            </div>`
      }
    </div>

    <div class="admin-panel-card">
      <h3 style="margin:0 0 12px;color:var(--ink);">Recent Tool Access Activity</h3>
      ${
        accessLogs.length === 0
          ? `<p style="margin:0;color:var(--muted);">No tool launches recorded yet.</p>`
          : `<div class="admin-table-wrap">
              <table class="admin-table">
                <thead><tr><th>Time</th><th>User</th><th>Tool</th><th>Server / Provider</th><th>Action</th></tr></thead>
                <tbody>
                  ${accessLogs
                    .slice(0, 8)
                    .map(
                      (l) => `
                    <tr>
                      <td>${new Date(l.timestamp).toLocaleString()}</td>
                      <td>${escapeHtml(l.userEmail)}</td>
                      <td><strong>${escapeHtml(l.productName)}</strong></td>
                      <td><span class="status-pill">${escapeHtml(l.providerTag)}</span> ${escapeHtml(l.slotLabel)}</td>
                      <td>${escapeHtml(l.action)}</td>
                    </tr>
                  `
                    )
                    .join("")}
                </tbody>
              </table>
            </div>`
      }
    </div>
  `;
}

function renderOrdersTab(data) {
  const filter = state.ui.adminOrderFilter;
  const list = data.orders.filter((o) => (filter === "all" ? true : o.status === filter));

  return `
    <div class="admin-panel-card">
      <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:18px;flex-wrap:wrap;gap:12px;">
        <h3 style="margin:0;color:var(--ink);">Orders &amp; Approvals (${list.length})</h3>
        <div class="filter-pills">
          ${["all", "Pending Approval", "Completed", "Refunded"]
            .map(
              (f) => `
            <button type="button" class="filter-pill ${filter === f ? "active" : ""}" data-action="admin-order-filter" data-filter="${f}">
              ${f === "all" ? "All Orders" : f}
            </button>
          `
            )
            .join("")}
        </div>
      </div>

      <div class="admin-table-wrap">
        <table class="admin-table">
          <thead>
            <tr>
              <th>Order ID</th>
              <th>Date</th>
              <th>Customer</th>
              <th>Items</th>
              <th>Payment</th>
              <th>Total</th>
              <th>Status</th>
              <th>Actions</th>
            </tr>
          </thead>
          <tbody>
            ${
              list.length === 0
                ? `<tr><td colspan="8" style="text-align:center;color:var(--muted);padding:32px;">No orders in this filter.</td></tr>`
                : list
                    .map(
                      (o) => `
                  <tr>
                    <td><strong>${escapeHtml(o.id)}</strong></td>
                    <td>${new Date(o.createdAt).toLocaleDateString()}</td>
                    <td>
                      <div><strong>${escapeHtml(o.billing.firstName)} ${escapeHtml(o.billing.lastName)}</strong></div>
                      <div style="font-size:12px;color:var(--muted);">${escapeHtml(o.billing.email)}</div>
                      <div style="font-size:12px;color:var(--muted);">${escapeHtml(o.billing.phone)}</div>
                    </td>
                    <td>
                      ${o.items
                        .map((i) => {
                          const vr = data.vaultReadiness?.[i.slug];
                          const readyTag = vr?.ready
                            ? `<span class="status-pill" style="font-size:11px;padding:2px 7px;">✅ Pro Ready</span>`
                            : `<span class="status-pill pending" style="font-size:11px;padding:2px 7px;">⚠️ Needs Pro Session</span>`;
                          return `<div style="margin-bottom:4px;">${escapeHtml(i.name)} <small>(${escapeHtml(i.duration)} &times; ${i.quantity})</small> ${readyTag}</div>`;
                        })
                        .join("")}
                    </td>
                    <td>
                      <div>${escapeHtml(o.paymentChannel || "EPS")}</div>
                      <small style="color:var(--muted);">${escapeHtml(o.transactionId || "")}</small>
                    </td>
                    <td><strong>${formatPrice(o.total)}</strong></td>
                    <td><span class="status-pill ${statusPillClass(o.status)}">${escapeHtml(o.status)}</span></td>
                    <td>
                      <div style="display:flex;gap:6px;flex-wrap:wrap;">
                        ${
                          o.status !== "Completed"
                            ? `<button type="button" class="btn btn-teal" style="padding:6px 11px;font-size:12px;" data-action="admin-approve-order" data-id="${escapeHtml(o.id)}">Approve &amp; Grant</button>
                               <button type="button" class="btn btn-outline" style="padding:6px 11px;font-size:12px;" data-action="admin-open-approve-custom" data-id="${escapeHtml(o.id)}">Custom Link</button>`
                            : `<button type="button" class="btn btn-light" style="padding:6px 11px;font-size:12px;" data-action="admin-order-status" data-id="${escapeHtml(o.id)}" data-status="Refunded">Refund/Suspend</button>`
                        }
                      </div>
                    </td>
                  </tr>
                `
                    )
                    .join("")
            }
          </tbody>
        </table>
      </div>
    </div>
  `;
}

function renderVaultTab(data) {
  const search = state.ui.adminVaultSearch.trim().toLowerCase();
  const tools = state.products.filter((p) => (search ? p.name.toLowerCase().includes(search) : true));
  const selectedSlug = state.ui.adminSelectedToolSlug || state.products[0]?.slug;
  const selectedProd = state.products.find((p) => p.slug === selectedSlug) || state.products[0];
  const vault = data.toolVault[selectedSlug] || {
    slug: selectedSlug,
    requireExtension: true,
    instructions: "",
    includedTools: [],
    slots: [],
  };

  return `
    <div class="vault-editor-grid">
      <div class="vault-tool-list">
        <div style="padding:12px;border-bottom:1px solid #e2e8f0;">
          <input type="search" id="admin-vault-search" class="field-input" style="height:38px;" placeholder="Filter tools..." value="${escapeHtml(state.ui.adminVaultSearch)}" />
        </div>
        <div class="vault-tool-scroll">
          ${tools
            .map((p) => {
              const v = data.toolVault[p.slug];
              const count = v?.slots?.length || 0;
              return `
                <button type="button" class="vault-tool-btn ${p.slug === selectedSlug ? "active" : ""}" data-action="admin-select-vault-tool" data-slug="${escapeHtml(p.slug)}">
                  <span style="white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${escapeHtml(p.name)}</span>
                  <span style="font-size:11.5px;color:var(--muted);">${count}</span>
                </button>
              `;
            })
            .join("")}
        </div>
      </div>

      <div>
        <div class="admin-panel-card">
          <div style="display:flex;justify-content:space-between;align-items:center;gap:12px;flex-wrap:wrap;margin-bottom:16px;">
            <div style="display:flex;align-items:center;gap:12px;">
              <img src="${escapeHtml(selectedProd?.image || "")}" alt="${escapeHtml(selectedProd?.name || "")}" style="width:48px;height:48px;border-radius:10px;object-fit:cover;" />
              <div>
                <h2 style="margin:0;font-size:20px;color:var(--ink);">${escapeHtml(selectedProd?.name || selectedSlug)}</h2>
                <div style="font-size:12.5px;color:var(--muted);">Access Portal URL: <code>/access/${escapeHtml(selectedSlug)}</code></div>
              </div>
            </div>
            <a href="/access/${escapeHtml(selectedSlug)}" class="btn btn-outline" style="padding:8px 14px;font-size:13px;" data-link>Preview Access Portal &rarr;</a>
          </div>

          <form id="admin-vault-meta-form" data-slug="${escapeHtml(selectedSlug)}">
            <div style="display:grid;grid-template-columns:1fr 1fr;gap:16px;margin-bottom:14px;">
              <label style="display:flex;align-items:center;gap:10px;border:1px solid #e2e8f0;padding:12px;border-radius:10px;cursor:pointer;">
                <input type="checkbox" name="requireExtension" ${vault.requireExtension ? "checked" : ""} />
                <span><strong>Require Browser Extension Gate</strong><br/><small style="color:var(--muted);">Show the extension download guide above access buttons</small></span>
              </label>

              <div class="field-group" style="margin:0;">
                <label class="field-label">Portal Instruction Text</label>
                <input type="text" name="instructions" class="field-input" value="${escapeHtml(vault.instructions || "")}" />
              </div>
            </div>

            ${
              selectedSlug === "learning-package" || selectedSlug === "ai-content-pack" || (vault.includedTools && vault.includedTools.length > 0)
                ? `<div style="margin-bottom:16px;">
                    <label class="field-label">Included Package Tools (buying this package automatically unlocks these tools)</label>
                    <div style="display:grid;grid-template-columns:repeat(auto-fill,minmax(190px,1fr));gap:8px;max-height:170px;overflow-y:auto;border:1px solid #e2e8f0;padding:12px;border-radius:10px;">
                      ${state.products
                        .filter((p) => p.slug !== selectedSlug)
                        .map(
                          (p) => `
                        <label style="display:flex;align-items:center;gap:7px;font-size:13px;cursor:pointer;">
                          <input type="checkbox" name="includedTools" value="${escapeHtml(p.slug)}" ${(vault.includedTools || []).includes(p.slug) ? "checked" : ""} />
                          <span>${escapeHtml(p.name)}</span>
                        </label>
                      `
                        )
                        .join("")}
                    </div>
                  </div>`
                : ""
            }

            <button type="submit" class="btn btn-teal">Save Portal Settings</button>
          </form>
        </div>

        <!-- Slots List -->
        <div class="admin-panel-card">
          <div style="background:#eefaf7;border:1px solid #bce4dc;border-radius:10px;padding:12px 14px;font-size:13px;color:#0f5132;margin-bottom:16px;line-height:1.55;">
            <div style="display:flex;justify-content:space-between;align-items:flex-start;gap:12px;flex-wrap:wrap;">
              <div>
                <strong>How to Deliver Real Pro Accounts (Extension v${escapeHtml(getExtensionDownloadMeta(data.settings).version)}):</strong><br/>
                <strong>1) 1-Click Pro Push:</strong> Open your paid Pro tool account (e.g. ChatGPT Plus, Semrush) in a tab → click the <strong>MaxTool Extension v${escapeHtml(getExtensionDownloadMeta(data.settings).version)}</strong> icon → click <strong>Push Pro Session to Admin Vault</strong> (captures Cookies + localStorage automatically).<br/>
                <strong>2) Manual Paste / Credentials:</strong> Click <strong>Edit</strong> on any server below to paste Pro Session JSON or Email &amp; Password.
              </div>
              <a href="${escapeHtml(getExtensionDownloadMeta(data.settings).url)}" class="btn btn-teal" style="padding:7px 13px;font-size:12.5px;white-space:nowrap;" download="${escapeHtml(getExtensionDownloadMeta(data.settings).filename)}" data-action="download-extension" data-filename="${escapeHtml(getExtensionDownloadMeta(data.settings).filename)}">⬇ Download Extension v${escapeHtml(getExtensionDownloadMeta(data.settings).version)}</a>
            </div>
          </div>
          <h3 style="margin:0 0 14px;color:var(--ink);">Configured Provide Links &amp; Access Servers (${vault.slots.length})</h3>
          <div class="admin-table-wrap">
            <table class="admin-table">
              <thead>
                <tr>
                  <th>Provider</th>
                  <th>Label</th>
                  <th>Type</th>
                  <th>Provide Link / Credentials / Cookies</th>
                  <th>Status</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                ${
                  vault.slots.length === 0
                    ? `<tr><td colspan="6" style="text-align:center;color:var(--muted);">No servers configured yet. Add one below.</td></tr>`
                    : vault.slots
                        .map((sl, idx) => {
                          let cookieCount = 0;
                          let lsCount = 0;
                          try {
                            if (sl.cookieData) {
                              const p = JSON.parse(sl.cookieData);
                              if (Array.isArray(p)) cookieCount = p.length;
                              else if (p && typeof p === "object") {
                                cookieCount = Array.isArray(p.cookies) ? p.cookies.length : 0;
                                lsCount = p.localStorage ? Object.keys(p.localStorage).length : 0;
                              }
                            }
                          } catch {}
                          return `
                      <tr>
                        <td><strong>${escapeHtml(sl.providerTag)}</strong></td>
                        <td>${escapeHtml(sl.label)}</td>
                        <td>${escapeHtml(sl.accessType)}</td>
                        <td style="max-width:260px;word-break:break-all;">
                          ${
                            sl.provideUrl
                              ? `<div style="color:var(--teal);">${escapeHtml(sl.provideUrl)}</div>`
                              : ""
                          }
                          ${
                            cookieCount > 0 || lsCount > 0
                              ? `<div><span class="status-pill">🍪 ${cookieCount} cookies${lsCount ? ` + ${lsCount} storage` : ""} ready</span></div>`
                              : !sl.email
                              ? `<div><span class="status-pill pending">⚠️ No Pro Session Uploaded</span></div>`
                              : ""
                          }
                          ${sl.email ? `<div>Email: <code>${escapeHtml(sl.email)}</code></div>` : ""}
                          ${sl.note ? `<small style="color:var(--muted);">${escapeHtml(sl.note)}</small>` : ""}
                        </td>
                        <td>
                          <select class="shop-select" style="height:32px;font-size:12.5px;" data-action="admin-slot-status" data-slug="${escapeHtml(selectedSlug)}" data-index="${idx}">
                            <option value="active" ${sl.status === "active" ? "selected" : ""}>active</option>
                            <option value="snoozed" ${sl.status === "snoozed" ? "selected" : ""}>snoozed</option>
                            <option value="offline" ${sl.status === "offline" ? "selected" : ""}>offline</option>
                          </select>
                        </td>
                        <td>
                          <div style="display:flex;gap:6px;">
                            <button type="button" class="btn btn-outline" style="padding:5px 10px;font-size:12px;" data-action="admin-open-edit-slot" data-slug="${escapeHtml(selectedSlug)}" data-index="${idx}">Edit</button>
                            <button type="button" class="btn btn-light" style="padding:5px 10px;font-size:12px;color:#c62828;" data-action="admin-slot-delete" data-slug="${escapeHtml(selectedSlug)}" data-index="${idx}">Remove</button>
                          </div>
                        </td>
                      </tr>
                    `;
                        })
                        .join("")
                }
              </tbody>
            </table>
          </div>
        </div>

        <!-- Add Slot Form -->
        <div class="admin-panel-card">
          <h3 style="margin:0 0 14px;color:var(--ink);">+ Add Provide Link or Account Slot</h3>
          <form id="admin-add-slot-form" data-slug="${escapeHtml(selectedSlug)}">
            <div class="form-row-2">
              <div class="field-group">
                <label class="field-label">Server / Button Label *</label>
                <input type="text" name="label" class="field-input" required placeholder="e.g. Server 3 — VIP Link" />
              </div>
              <div class="field-group">
                <label class="field-label">Provider Tag</label>
                <input type="text" name="providerTag" class="field-input" value="dMax" placeholder="bMax, dMax, xMax, Direct" />
              </div>
            </div>

            <div class="form-row-2">
              <div class="field-group">
                <label class="field-label">Access Type</label>
                <select name="accessType" class="field-input">
                  <option value="cookie_session">1-Click Cookie Session (Extension)</option>
                  <option value="provide_link">Provide Link URL</option>
                  <option value="credentials">Account Email &amp; Password</option>
                  <option value="personal_activation">Personal Email Activation</option>
                </select>
              </div>
              <div class="field-group">
                <label class="field-label">Status</label>
                <select name="status" class="field-input">
                  <option value="active">active</option>
                  <option value="snoozed">snoozed</option>
                  <option value="offline">offline</option>
                </select>
              </div>
            </div>

            <div class="field-group">
              <label class="field-label">Target Tool / Provide Link URL</label>
              <input type="url" name="provideUrl" class="field-input" placeholder="https://chatgpt.com/" />
            </div>

            <div class="form-row-2">
              <div class="field-group">
                <label class="field-label">Account Email (optional)</label>
                <input type="text" name="email" class="field-input" placeholder="shared-account@example.com" />
              </div>
              <div class="field-group">
                <label class="field-label">Account Password (optional)</label>
                <input type="text" name="password" class="field-input" placeholder="Account password" />
              </div>
            </div>

            <div class="field-group">
              <label class="field-label">Session Cookies JSON (optional — paste from MaxTool Extension)</label>
              <textarea name="cookieData" class="field-input" style="height:82px;padding:10px;font-family:monospace;font-size:12px;" placeholder='[{"name":"session_id","value":"...","domain":".chatgpt.com"}]'></textarea>
            </div>

            <div class="field-group">
              <label class="field-label">Usage Note (optional)</label>
              <input type="text" name="note" class="field-input" placeholder="Helpful note for user..." />
            </div>

            <button type="submit" class="btn btn-teal">Add Server Slot &amp; Save</button>
          </form>
        </div>
      </div>
    </div>
  `;
}

function renderSubscriptionsTab(data) {
  const filter = state.ui.adminSubFilter;
  const search = state.ui.adminSubSearch.trim().toLowerCase();
  const list = data.subscriptions.filter((s) => {
    if (filter !== "all" && s.status !== filter) return false;
    if (search) {
      return (
        s.email.toLowerCase().includes(search) ||
        s.productName.toLowerCase().includes(search) ||
        (s.orderId || "").toLowerCase().includes(search)
      );
    }
    return true;
  });

  return `
    <div class="admin-panel-card">
      <div style="display:flex;justify-content:space-between;align-items:center;gap:12px;flex-wrap:wrap;margin-bottom:16px;">
        <h3 style="margin:0;color:var(--ink);">User Subscriptions (${list.length})</h3>
        <button type="button" class="btn btn-teal" data-action="admin-open-grant-modal">+ Grant Manual Access</button>
      </div>

      <div style="display:flex;justify-content:space-between;align-items:center;gap:12px;flex-wrap:wrap;margin-bottom:16px;">
        <div class="filter-pills">
          ${["all", "Pending Approval", "Active", "Suspended"]
            .map(
              (f) => `
            <button type="button" class="filter-pill ${filter === f ? "active" : ""}" data-action="admin-sub-filter" data-filter="${f}">
              ${f === "all" ? "All" : f}
            </button>
          `
            )
            .join("")}
        </div>
        <input type="search" id="admin-sub-search" class="field-input" style="max-width:260px;height:38px;" placeholder="Search email or tool..." value="${escapeHtml(state.ui.adminSubSearch)}" />
      </div>

      <div class="admin-table-wrap">
        <table class="admin-table">
          <thead>
            <tr>
              <th>User Email</th>
              <th>Tool</th>
              <th>Duration</th>
              <th>Order ID</th>
              <th>Expires</th>
              <th>Status</th>
              <th>Actions</th>
            </tr>
          </thead>
          <tbody>
            ${
              list.length === 0
                ? `<tr><td colspan="7" style="text-align:center;color:var(--muted);padding:32px;">No matching subscriptions.</td></tr>`
                : list
                    .map(
                      (s) => `
                  <tr>
                    <td><strong>${escapeHtml(s.email)}</strong></td>
                    <td>
                      <div><strong>${escapeHtml(s.productName)}</strong></div>
                      ${s.customAccess?.enabled ? `<small style="color:var(--teal);">Custom link/creds assigned</small>` : ""}
                    </td>
                    <td>${escapeHtml(s.duration)}</td>
                    <td><code>${escapeHtml(s.orderId)}</code></td>
                    <td>${s.expiresAt ? new Date(s.expiresAt).toLocaleDateString() : "—"}</td>
                    <td><span class="status-pill ${statusPillClass(s.status)}">${escapeHtml(s.status)}</span></td>
                    <td>
                      <div style="display:flex;gap:6px;flex-wrap:wrap;">
                        ${
                          s.status !== "Active"
                            ? `<button type="button" class="btn btn-teal" style="padding:5px 10px;font-size:12px;" data-action="admin-sub-status" data-id="${escapeHtml(s.id)}" data-status="Active">Activate</button>`
                            : `<button type="button" class="btn btn-light" style="padding:5px 10px;font-size:12px;" data-action="admin-sub-status" data-id="${escapeHtml(s.id)}" data-status="Suspended">Suspend</button>`
                        }
                        <button type="button" class="btn btn-outline" style="padding:5px 10px;font-size:12px;" data-action="admin-open-edit-sub" data-id="${escapeHtml(s.id)}">Custom Access</button>
                        <button type="button" class="btn btn-light" style="padding:5px 10px;font-size:12px;" data-action="admin-sub-extend" data-id="${escapeHtml(s.id)}">+30d</button>
                        <button type="button" class="btn btn-light" style="padding:5px 10px;font-size:12px;color:#c62828;" data-action="admin-sub-delete" data-id="${escapeHtml(s.id)}">Delete</button>
                      </div>
                    </td>
                  </tr>
                `
                    )
                    .join("")
            }
          </tbody>
        </table>
      </div>
    </div>
  `;
}

function renderUsersAndLogsTab(data) {
  return `
    <div class="admin-panel-card">
      <h3 style="margin:0 0 14px;color:var(--ink);">Registered Users (${data.users.length})</h3>
      <div class="admin-table-wrap">
        <table class="admin-table">
          <thead><tr><th>Name</th><th>Email</th><th>Phone</th><th>Role</th><th>Action</th></tr></thead>
          <tbody>
            ${data.users
              .map(
                (u) => `
              <tr>
                <td><strong>${escapeHtml(u.firstName)} ${escapeHtml(u.lastName)}</strong></td>
                <td>${escapeHtml(u.email)}</td>
                <td>${escapeHtml(u.phone || "—")}</td>
                <td><span class="status-pill ${u.role === "admin" ? "" : "pending"}">${escapeHtml(u.role)}</span></td>
                <td>
                  <button type="button" class="btn btn-teal" style="padding:5px 10px;font-size:12px;" data-action="admin-open-grant-modal" data-email="${escapeHtml(u.email)}">Grant Tool</button>
                </td>
              </tr>
            `
              )
              .join("")}
          </tbody>
        </table>
      </div>
    </div>

    <div class="admin-panel-card">
      <h3 style="margin:0 0 14px;color:var(--ink);">Tool Access Launch Logs (${data.accessLogs.length})</h3>
      <div class="admin-table-wrap">
        <table class="admin-table">
          <thead><tr><th>Timestamp</th><th>User</th><th>Tool</th><th>Server / Provider</th><th>Action</th></tr></thead>
          <tbody>
            ${
              data.accessLogs.length === 0
                ? `<tr><td colspan="5" style="text-align:center;color:var(--muted);">No tool launches recorded yet.</td></tr>`
                : data.accessLogs
                    .map(
                      (l) => `
                  <tr>
                    <td>${new Date(l.timestamp).toLocaleString()}</td>
                    <td>${escapeHtml(l.userEmail)}</td>
                    <td><strong>${escapeHtml(l.productName)}</strong></td>
                    <td><span class="status-pill">${escapeHtml(l.providerTag)}</span> ${escapeHtml(l.slotLabel)}</td>
                    <td>${escapeHtml(l.action)}</td>
                  </tr>
                `
                    )
                    .join("")
            }
          </tbody>
        </table>
      </div>
    </div>
  `;
}

function renderSettingsTab(data) {
  const { settings, coupons } = data;
  return `
    <div style="display:grid;grid-template-columns:1fr 1fr;gap:22px;align-items:start;">
      <form id="admin-settings-form" class="admin-panel-card">
        <h3 style="margin:0 0 16px;color:var(--ink);">Portal &amp; Fulfillment Settings</h3>
        <div class="field-group">
          <label class="field-label">Order Fulfillment Mode</label>
          <select name="fulfillmentMode" class="field-input">
            <option value="manual" ${settings.fulfillmentMode === "manual" ? "selected" : ""}>Manual Approval (Admin Grants Access After Payment)</option>
            <option value="auto" ${settings.fulfillmentMode === "auto" ? "selected" : ""}>Auto-Grant Immediately on Checkout</option>
          </select>
        </div>
        <div class="field-group">
          <label class="field-label">Extension Version</label>
          <input type="text" name="extensionVersion" class="field-input" value="${escapeHtml(settings.extensionVersion)}" />
        </div>
        <div class="field-group">
          <label class="field-label">Extension Download URL</label>
          <input type="text" name="extensionDownloadUrl" class="field-input" value="${escapeHtml(settings.extensionDownloadUrl)}" />
          <div style="margin-top:8px;">
            <a href="${escapeHtml(getExtensionDownloadMeta(settings).url)}" class="btn btn-outline" style="padding:6px 12px;font-size:12.5px;" download="${escapeHtml(getExtensionDownloadMeta(settings).filename)}" data-action="download-extension" data-filename="${escapeHtml(getExtensionDownloadMeta(settings).filename)}">⬇ Test / Download Extension v${escapeHtml(getExtensionDownloadMeta(settings).version)} ZIP</a>
          </div>
        </div>
        <div class="field-group">
          <label class="field-label">Support WhatsApp Number</label>
          <input type="text" name="whatsappNumber" class="field-input" value="${escapeHtml(settings.whatsappNumber)}" />
        </div>
        <div class="field-group">
          <label class="field-label">Access Portal Instruction Tip</label>
          <input type="text" name="accessNoticeBn" class="field-input" value="${escapeHtml(settings.accessNoticeBn)}" />
        </div>
        <button type="submit" class="btn btn-teal">Save Global Settings</button>
      </form>

      <div class="admin-panel-card">
        <h3 style="margin:0 0 16px;color:var(--ink);">Discount Coupons (${coupons.length})</h3>
        <div style="margin-bottom:18px;">
          ${coupons
            .map(
              (c) => `
            <div style="display:flex;justify-content:space-between;align-items:center;padding:10px 12px;border:1px solid #e2e8f0;border-radius:10px;margin-bottom:8px;">
              <div><strong>${escapeHtml(c.code)}</strong> &bull; <span style="color:var(--teal);">${escapeHtml(c.label)}</span></div>
              <button type="button" class="btn btn-light" style="padding:4px 10px;font-size:12px;color:#c62828;" data-action="admin-delete-coupon" data-code="${escapeHtml(c.code)}">Delete</button>
            </div>
          `
            )
            .join("")}
        </div>
        <form id="admin-add-coupon-form">
          <h4 style="margin:0 0 10px;color:var(--ink);">Create New Coupon</h4>
          <div class="form-row-2">
            <div class="field-group">
              <label class="field-label">Code *</label>
              <input type="text" name="code" class="field-input" required placeholder="EID25" />
            </div>
            <div class="field-group">
              <label class="field-label">Type</label>
              <select name="type" class="field-input">
                <option value="percent">Percent (%)</option>
                <option value="fixed">Fixed Amount (৳)</option>
              </select>
            </div>
          </div>
          <div class="field-group">
            <label class="field-label">Value *</label>
            <input type="number" name="value" class="field-input" min="1" required placeholder="25" />
          </div>
          <button type="submit" class="btn btn-teal">Save Coupon</button>
        </form>
      </div>
    </div>
  `;
}

export function renderAdminModalOverlay() {
  const modal = state.ui.adminModal;
  if (!modal) return "";

  if (modal.type === "grant") {
    return `
      <div class="modal-backdrop" data-action="admin-close-modal">
        <div class="modal-card" style="max-width:560px;" onclick="event.stopPropagation()">
          <button type="button" class="modal-close-btn" data-action="admin-close-modal">${ICONS.close}</button>
          <h2 style="margin:0 0 16px;color:var(--ink);">Grant Tool Access Manually</h2>
          <form id="admin-grant-form">
            <div class="field-group">
              <label class="field-label">Customer Email *</label>
              <input type="email" name="email" class="field-input" required value="${escapeHtml(modal.email || "")}" placeholder="customer@example.com" />
            </div>
            <div class="form-row-2">
              <div class="field-group">
                <label class="field-label">Select Tool *</label>
                <select name="productSlug" class="field-input">
                  ${state.products.map((p) => `<option value="${escapeHtml(p.slug)}">${escapeHtml(p.name)}</option>`).join("")}
                </select>
              </div>
              <div class="field-group">
                <label class="field-label">Duration *</label>
                <select name="duration" class="field-input">
                  <option value="1 Month">1 Month</option>
                  <option value="3 Month">3 Month</option>
                  <option value="6 Month">6 Month</option>
                  <option value="12 Month">12 Month</option>
                  <option value="Lifetime">Lifetime</option>
                </select>
              </div>
            </div>
            <div class="field-group">
              <label class="field-label">Optional Personal Provide Link (leave empty to use Tool Vault servers)</label>
              <input type="url" name="provideUrl" class="field-input" placeholder="https://..." />
            </div>
            <div class="form-row-2">
              <div class="field-group">
                <label class="field-label">Optional Account Email</label>
                <input type="text" name="customEmail" class="field-input" placeholder="login@tool.com" />
              </div>
              <div class="field-group">
                <label class="field-label">Optional Account Password</label>
                <input type="text" name="customPassword" class="field-input" placeholder="Password" />
              </div>
            </div>
            <div class="field-group">
              <label class="field-label">Delivery Note</label>
              <input type="text" name="note" class="field-input" placeholder="Instructions for user..." />
            </div>
            <button type="submit" class="btn btn-teal" style="width:100%;">Grant Immediate Access</button>
          </form>
        </div>
      </div>
    `;
  }

  if (modal.type === "approve-custom" || modal.type === "edit-sub") {
    const sub = modal.subscription;
    const ca = sub?.customAccess || {};
    const title = modal.type === "approve-custom" ? `Approve Order ${modal.orderId} & Assign Access` : `Edit Custom Access for ${sub?.email}`;

    return `
      <div class="modal-backdrop" data-action="admin-close-modal">
        <div class="modal-card" style="max-width:560px;" onclick="event.stopPropagation()">
          <button type="button" class="modal-close-btn" data-action="admin-close-modal">${ICONS.close}</button>
          <h2 style="margin:0 0 16px;color:var(--ink);">${escapeHtml(title)}</h2>
          <form id="${modal.type === "approve-custom" ? "admin-approve-custom-form" : "admin-edit-sub-form"}" data-id="${escapeHtml(modal.orderId || sub?.id || "")}">
            <label style="display:flex;align-items:center;gap:8px;margin-bottom:14px;cursor:pointer;">
              <input type="checkbox" name="enabled" ${modal.type === "approve-custom" || ca.enabled ? "checked" : ""} />
              <span><strong>Enable Custom Personal Provide Link / Credentials for this User</strong></span>
            </label>
            <div class="field-group">
              <label class="field-label">Custom Provide Link URL</label>
              <input type="url" name="provideUrl" class="field-input" value="${escapeHtml(ca.provideUrl || "")}" placeholder="https://..." />
            </div>
            <div class="form-row-2">
              <div class="field-group">
                <label class="field-label">Assigned Account Email</label>
                <input type="text" name="email" class="field-input" value="${escapeHtml(ca.email || "")}" />
              </div>
              <div class="field-group">
                <label class="field-label">Assigned Password</label>
                <input type="text" name="password" class="field-input" value="${escapeHtml(ca.password || "")}" />
              </div>
            </div>
            <div class="field-group">
              <label class="field-label">Cookie JSON / Session Token (optional)</label>
              <textarea name="cookieData" class="field-input" style="height:70px;padding:10px;">${escapeHtml(ca.cookieData || "")}</textarea>
            </div>
            <div class="field-group">
              <label class="field-label">Note for User</label>
              <input type="text" name="note" class="field-input" value="${escapeHtml(ca.note || "")}" placeholder="Use Chrome / do not log out..." />
            </div>
            <button type="submit" class="btn btn-teal" style="width:100%;">Save &amp; Grant Access</button>
          </form>
        </div>
      </div>
    `;
  }

  if (modal.type === "edit-slot") {
    const sl = modal.slot || {};
    return `
      <div class="modal-backdrop" data-action="admin-close-modal">
        <div class="modal-card" style="max-width:600px;" onclick="event.stopPropagation()">
          <button type="button" class="modal-close-btn" data-action="admin-close-modal">${ICONS.close}</button>
          <h2 style="margin:0 0 16px;color:var(--ink);">Edit Access Slot: ${escapeHtml(sl.label || "")}</h2>
          <form id="admin-edit-slot-form" data-slug="${escapeHtml(modal.slug)}" data-index="${modal.index}">
            <div class="form-row-2">
              <div class="field-group">
                <label class="field-label">Server / Button Label *</label>
                <input type="text" name="label" class="field-input" required value="${escapeHtml(sl.label || "")}" />
              </div>
              <div class="field-group">
                <label class="field-label">Provider Tag</label>
                <input type="text" name="providerTag" class="field-input" value="${escapeHtml(sl.providerTag || "")}" />
              </div>
            </div>
            <div class="form-row-2">
              <div class="field-group">
                <label class="field-label">Access Type</label>
                <select name="accessType" class="field-input">
                  <option value="cookie_session" ${sl.accessType === "cookie_session" ? "selected" : ""}>1-Click Cookie Session (Extension)</option>
                  <option value="provide_link" ${sl.accessType === "provide_link" ? "selected" : ""}>Provide Link URL</option>
                  <option value="credentials" ${sl.accessType === "credentials" ? "selected" : ""}>Account Email &amp; Password</option>
                  <option value="personal_activation" ${sl.accessType === "personal_activation" ? "selected" : ""}>Personal Email Activation</option>
                </select>
              </div>
              <div class="field-group">
                <label class="field-label">Status</label>
                <select name="status" class="field-input">
                  <option value="active" ${sl.status === "active" ? "selected" : ""}>active</option>
                  <option value="snoozed" ${sl.status === "snoozed" ? "selected" : ""}>snoozed</option>
                  <option value="offline" ${sl.status === "offline" ? "selected" : ""}>offline</option>
                </select>
              </div>
            </div>
            <div class="field-group">
              <label class="field-label">Target Tool / Provide Link URL</label>
              <input type="url" name="provideUrl" class="field-input" value="${escapeHtml(sl.provideUrl || "")}" />
            </div>
            <div class="form-row-2">
              <div class="field-group">
                <label class="field-label">Account Email (optional)</label>
                <input type="text" name="email" class="field-input" value="${escapeHtml(sl.email || "")}" />
              </div>
              <div class="field-group">
                <label class="field-label">Account Password (optional)</label>
                <input type="text" name="password" class="field-input" value="${escapeHtml(sl.password || "")}" />
              </div>
            </div>
            <div class="field-group">
              <label class="field-label">Session Cookies JSON (paste exported JSON array)</label>
              <textarea name="cookieData" class="field-input" style="height:110px;padding:10px;font-family:monospace;font-size:12px;" placeholder='[{"name":"session_id","value":"...","domain":".chatgpt.com"}]'>${escapeHtml(sl.cookieData || "")}</textarea>
            </div>
            <div class="field-group">
              <label class="field-label">Usage Note</label>
              <input type="text" name="note" class="field-input" value="${escapeHtml(sl.note || "")}" />
            </div>
            <button type="submit" class="btn btn-teal" style="width:100%;">Save Access Slot</button>
          </form>
        </div>
      </div>
    `;
  }

  return "";
}

export function renderAdminPage(currentPath) {
  if (!state.user || state.user.role !== "admin") {
    return renderAdminLoginScreen();
  }

  if (!state.adminData) {
    if (state.adminError) {
      return `
        <div style="min-height:100vh;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:14px;">
          <h2 style="margin:0;color:#b71c1c;">${escapeHtml(state.adminError)}</h2>
          <button type="button" class="btn btn-teal" data-action="admin-refresh">Retry</button>
        </div>
      `;
    }
    fetchAdminOverview();
    return `
      <div style="min-height:100vh;display:flex;align-items:center;justify-content:center;">
        <h2>Loading MaxTool Admin Workspace...</h2>
      </div>
    `;
  }

  let tab = state.ui.adminTab;
  if (currentPath === "/admin/orders") tab = "orders";
  else if (currentPath === "/admin/vault") tab = "vault";
  else if (currentPath === "/admin/subscriptions") tab = "subscriptions";
  else if (currentPath === "/admin/logs") tab = "logs";
  else if (currentPath === "/admin/settings") tab = "settings";

  const data = state.adminData;
  const pendingCount = data.stats.pendingOrdersCount;
  const dl = getExtensionDownloadMeta(data.settings);

  return `
    <div class="admin-shell">
      <aside class="admin-sidebar">
        <div class="admin-brand">
          <a href="/" data-link><img src="/images/logo-white.svg" alt="MaxTool" /></a>
          <span class="admin-badge-pill">ADMIN</span>
        </div>

        <nav class="admin-nav-list">
          <button type="button" class="admin-nav-item ${tab === "overview" ? "active" : ""}" data-action="admin-tab" data-tab="overview">
            <span>📊 Overview</span>
          </button>
          <button type="button" class="admin-nav-item ${tab === "orders" ? "active" : ""}" data-action="admin-tab" data-tab="orders">
            <span>🛍️ Orders &amp; Approvals</span>
            ${pendingCount > 0 ? `<span class="admin-badge-pill" style="background:#f59e0b;">${pendingCount}</span>` : ""}
          </button>
          <button type="button" class="admin-nav-item ${tab === "vault" ? "active" : ""}" data-action="admin-tab" data-tab="vault">
            <span>🔑 Tool Access Vault</span>
          </button>
          <button type="button" class="admin-nav-item ${tab === "subscriptions" ? "active" : ""}" data-action="admin-tab" data-tab="subscriptions">
            <span>⚡ Subscriptions</span>
          </button>
          <button type="button" class="admin-nav-item ${tab === "logs" ? "active" : ""}" data-action="admin-tab" data-tab="logs">
            <span>👥 Users &amp; Logs</span>
          </button>
          <button type="button" class="admin-nav-item ${tab === "settings" ? "active" : ""}" data-action="admin-tab" data-tab="settings">
            <span>⚙️ Settings &amp; Coupons</span>
          </button>
        </nav>

        <div style="border-top:1px solid rgba(255,255,255,0.08);padding-top:14px;display:flex;flex-direction:column;gap:8px;">
          <a href="${escapeHtml(dl.url)}" class="admin-nav-item" download="${escapeHtml(dl.filename)}" data-action="download-extension" data-filename="${escapeHtml(dl.filename)}">⬇ Download Extension v${escapeHtml(dl.version)}</a>
          <a href="/" class="admin-nav-item" data-link>🏪 View Storefront</a>
          <button type="button" class="admin-nav-item" data-action="logout" style="color:#fca5a5;">🚪 Sign Out</button>
        </div>
      </aside>

      <main class="admin-main">
        <div class="admin-topbar">
          <h1>
            ${
              tab === "orders"
                ? "Orders & Access Approvals"
                : tab === "vault"
                ? "Tool Access Vault (Provide Links & Servers)"
                : tab === "subscriptions"
                ? "Subscriptions & Manual Grant"
                : tab === "logs"
                ? "Customers & Access Audit Logs"
                : tab === "settings"
                ? "Platform Settings & Coupons"
                : "Admin Dashboard Overview"
            }
          </h1>
          <div style="display:flex;align-items:center;gap:10px;flex-wrap:wrap;">
            <a href="${escapeHtml(dl.url)}" class="btn btn-outline" style="padding:8px 14px;font-size:13px;" download="${escapeHtml(dl.filename)}" data-action="download-extension" data-filename="${escapeHtml(dl.filename)}">⬇ Download Extension v${escapeHtml(dl.version)}</a>
            <button type="button" class="btn btn-outline" style="padding:8px 14px;font-size:13px;" data-action="admin-refresh">↻ Refresh</button>
            <button type="button" class="btn btn-teal" style="padding:8px 16px;font-size:13px;" data-action="admin-open-grant-modal">+ Grant Tool Access</button>
          </div>
        </div>

        ${
          tab === "orders"
            ? renderOrdersTab(data)
            : tab === "vault"
            ? renderVaultTab(data)
            : tab === "subscriptions"
            ? renderSubscriptionsTab(data)
            : tab === "logs"
            ? renderUsersAndLogsTab(data)
            : tab === "settings"
            ? renderSettingsTab(data)
            : renderOverviewTab(data)
        }
      </main>
    </div>
  `;
}
