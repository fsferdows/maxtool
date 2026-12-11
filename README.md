# MaxTool — Digital Tools Storefront, Admin Panel & Access Extension

Zero-dependency full-stack Node.js web application for **MaxTool**, featuring the storefront, cart & EPS checkout flow, member subscriptions portal, **Admin Panel** (`/admin`), **Tool Access Vault**, and a built-in **Manifest V3 Browser Extension** (`v3.5.0`) for 1-click session cookie injection.

## Quick Start

Requires Node.js 20+ (tested on Node.js 22). No `npm install` needed.

```bash
npm start
```

Open `http://127.0.0.1:3000` (or `http://localhost:3000`).

## Key Routes

- **Storefront**: `/`, `/shop`, `/product/:slug`, `/product-category/:slug`, `/cart`, `/checkout`, `/order-status/:id`
- **Auth & Member Portal**: `/login`, `/register`, `/lost-password`, `/my-subscriptions`, `/wishlist`, `/compare`
- **Tool Access Portal**: `/access/:slug`, `/session-expired`
- **Admin Panel**: `/admin`
  - Default Admin Credentials (auto-seeded in `data/store.json` on startup):
    - Email: `admin@maxtool.io`
    - Password: `Admin@123`
- **Extension Download**: `/api/extension/download` (serves `maxtool-extension-v3.5.0.zip`)

## Refreshing Catalog & Assets

```bash
npm run extract
```
