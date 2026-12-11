import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import { hashPassword } from "./auth.mjs";

const DATA_DIR = path.join(process.cwd(), "data");
const STORE_PATH = path.join(DATA_DIR, "store.json");

const DEFAULT_REVIEWS = [
  {
    id: "rev_1",
    productSlug: "chatgpt-plus",
    productName: "ChatGPT Plus",
    author: "Tanvir Ahmed",
    rating: 5,
    comment: "Received my ChatGPT Plus activation within 5 minutes on my own email. Works seamlessly across desktop and phone!",
    createdAt: "2026-11-18T10:20:00.000Z",
    verified: true,
  },
  {
    id: "rev_2",
    productSlug: "learning-package",
    productName: "Learning Package: 15+ Education Platforms & AI Tools in One Package",
    author: "Nusrat Jahan",
    rating: 5,
    comment: "Best value for university students in Bangladesh. Udemy, Coursera, Grammarly, and QuillBot all work smoothly.",
    createdAt: "2026-11-24T15:45:00.000Z",
    verified: true,
  },
  {
    id: "rev_3",
    productSlug: "ai-content-pack",
    productName: "AI Content Creation Package",
    author: "Rakibul Islam",
    rating: 5,
    comment: "Veo 3, Leonardo AI, ElevenLabs, and Sora all included at 949৳. WhatsApp support team helped me set up in 2 minutes.",
    createdAt: "2026-12-01T09:15:00.000Z",
    verified: true,
  },
  {
    id: "rev_4",
    productSlug: "coursera-plus",
    productName: "Coursera Plus",
    author: "Farhan Sadik",
    rating: 5,
    comment: "Activated directly on my personal email with verified certificate access. Completed two Google specializations already.",
    createdAt: "2026-12-04T18:30:00.000Z",
    verified: true,
  },
  {
    id: "rev_5",
    productSlug: "semrush-guru",
    productName: "Semrush Guru",
    author: "Mehedi Hasan",
    rating: 5,
    comment: "Fast delivery and 99.9% uptime. Using it daily for client SEO audits and keyword research.",
    createdAt: "2026-12-07T12:10:00.000Z",
    verified: true,
  },
  {
    id: "rev_6",
    productSlug: "figma-professional",
    productName: "Figma Professional",
    author: "Tasnim Tabassum",
    rating: 5,
    comment: "Instant access, super reliable, and saved our design team thousands of taka every month.",
    createdAt: "2026-12-09T14:05:00.000Z",
    verified: true,
  },
];

const DEFAULT_SETTINGS = {
  fulfillmentMode: "manual",
  extensionDownloadUrl: "/api/extension/download",
  extensionVersion: "3.6.1",
  whatsappNumber: "+880 1340-236113",
  accessNoticeBn: "💡 একটি অ্যাকাউন্ট কাজ না করলে, পরবর্তী অ্যাকাউন্টে লগইন করুন।",
};

export const TOOL_OFFICIAL_URLS = {
  "chatgpt-plus": "https://chatgpt.com/",
  "semrush-guru": "https://www.semrush.com/projects/",
  "udemy-business": "https://www.udemy.com/",
  "coursera-plus": "https://www.coursera.org/",
  "codecademy-pro": "https://www.codecademy.com/",
  "skillshare-premium": "https://www.skillshare.com/",
  "scribd-premium": "https://www.scribd.com/",
  "quillbot-premium": "https://quillbot.com/",
  "grok-ai": "https://grok.com/",
  "perplexity-pro": "https://www.perplexity.ai/",
  "leonardo-ai": "https://app.leonardo.ai/",
  "jasper-ai": "https://app.jasper.ai/",
  "jenni-ai": "https://app.jenni.ai/",
  "you-com": "https://you.com/",
  "cramly-ai": "https://www.cramly.ai/",
  "hix-ai": "https://hix.ai/",
  "wordtune-premium": "https://app.wordtune.com/",
  "writehuman-premium": "https://writehuman.ai/",
  "writerzen-premium": "https://app.writerzen.net/",
  "figma-professional": "https://www.figma.com/",
  "vistacreate-premium": "https://create.vista.com/",
  "helium-10-premium": "https://members.helium10.com/",
  "sell-the-trend": "https://www.sellthetrend.com/",
  "ai-content-pack": "https://app.leonardo.ai/",
  "learning-package": "https://www.udemy.com/",
};

const DEFAULT_COUPONS = [
  { code: "MAX10", type: "percent", value: 10, label: "10% OFF", active: true },
  { code: "SAVE20", type: "percent", value: 20, label: "20% OFF", active: true },
  { code: "WELCOME50", type: "fixed", value: 50, label: "50.00৳ OFF", active: true },
];

const BUNDLE_INCLUDED_TOOLS = {
  "learning-package": [
    "udemy-business",
    "coursera-plus",
    "skillshare-premium",
    "codecademy-pro",
    "scribd-premium",
    "quillbot-premium",
    "chatgpt-plus",
    "wordtune-premium",
    "perplexity-pro",
    "jenni-ai",
    "cramly-ai",
  ],
  "ai-content-pack": [
    "leonardo-ai",
    "chatgpt-plus",
    "grok-ai",
    "perplexity-pro",
    "jasper-ai",
    "figma-professional",
    "vistacreate-premium",
  ],
};

function buildDefaultToolVault(products) {
  const vault = {};
  for (const p of products) {
    const isBundle = Boolean(BUNDLE_INCLUDED_TOOLS[p.slug]);
    const officialUrl = TOOL_OFFICIAL_URLS[p.slug] || "https://chatgpt.com/";
    vault[p.slug] = {
      slug: p.slug,
      requireExtension: !isBundle,
      instructions: "Make sure you have all of our latest extensions installed.",
      includedTools: BUNDLE_INCLUDED_TOOLS[p.slug] ? [...BUNDLE_INCLUDED_TOOLS[p.slug]] : [],
      slots: [
        {
          id: `slot_${p.slug}_1`,
          label: `${p.name} — Server 1`,
          providerTag: "bMax",
          accessType: "provide_link",
          provideUrl: officialUrl,
          email: "",
          password: "",
          cookieData: "",
          note: "Configure Cookies JSON or Account Credentials in Admin → Tool Access Vault for 1-click login",
          status: "active",
        },
        {
          id: `slot_${p.slug}_2`,
          label: `${p.name} — Server 2 (Backup)`,
          providerTag: "dMax",
          accessType: "provide_link",
          provideUrl: officialUrl,
          email: "",
          password: "",
          cookieData: "",
          note: "Backup server — configure backup cookies or credentials in Admin → Tool Access Vault",
          status: "active",
        },
      ],
    };
  }
  return vault;
}

export function loadCatalog() {
  const readJson = (file, fallback) => {
    const p = path.join(DATA_DIR, file);
    if (!fs.existsSync(p)) return fallback;
    return JSON.parse(fs.readFileSync(p, "utf8"));
  };
  return {
    products: readJson("products.json", []),
    categories: readJson("categories.json", []),
    pages: readJson("pages.json", {}),
  };
}

function ensureAdminAndDefaults(store) {
  const catalog = loadCatalog();
  let mutated = false;

  if (!Array.isArray(store.users)) {
    store.users = [];
    mutated = true;
  }
  for (const u of store.users) {
    if (!u.role) {
      u.role = "customer";
      mutated = true;
    }
  }
  if (!store.users.some((u) => u.role === "admin")) {
    store.users.unshift({
      id: "usr_admin_default",
      firstName: "MaxTool",
      lastName: "Admin",
      email: "admin@maxtool.io",
      phone: "+880 1340-236113",
      country: "Bangladesh",
      role: "admin",
      passwordHash: hashPassword("Admin@123"),
      createdAt: new Date().toISOString(),
    });
    mutated = true;
  }

  if (!store.settings || typeof store.settings !== "object") {
    store.settings = { ...DEFAULT_SETTINGS };
    mutated = true;
  } else {
    for (const [k, v] of Object.entries(DEFAULT_SETTINGS)) {
      if (store.settings[k] === undefined) {
        store.settings[k] = v;
        mutated = true;
      }
    }
    if (
      store.settings.extensionVersion === "3.4.2" ||
      store.settings.extensionVersion === "3.5.0" ||
      store.settings.extensionVersion === "3.6.0"
    ) {
      store.settings.extensionVersion = "3.6.1";
      mutated = true;
    }
  }

  if (!Array.isArray(store.coupons) || store.coupons.length === 0) {
    store.coupons = DEFAULT_COUPONS.map((c) => ({ ...c }));
    mutated = true;
  }

  if (!store.toolVault || typeof store.toolVault !== "object") {
    store.toolVault = buildDefaultToolVault(catalog.products);
    mutated = true;
  } else {
    const defaults = buildDefaultToolVault(catalog.products);
    for (const [slug, entry] of Object.entries(defaults)) {
      if (!store.toolVault[slug]) {
        store.toolVault[slug] = entry;
        mutated = true;
      } else if (Array.isArray(store.toolVault[slug].slots)) {
        const officialUrl = TOOL_OFFICIAL_URLS[slug] || "https://chatgpt.com/";
        for (const sl of store.toolVault[slug].slots) {
          if (sl.provideUrl && sl.provideUrl.includes("maxtoolapi.online")) {
            sl.provideUrl = officialUrl;
            sl.note = "Configure Cookies JSON or Account Credentials in Admin → Tool Access Vault for 1-click login";
            mutated = true;
          }
        }
      }
    }
  }

  if (!Array.isArray(store.accessLogs)) {
    store.accessLogs = [];
    mutated = true;
  }
  if (!Array.isArray(store.orders)) {
    store.orders = [];
    mutated = true;
  }
  for (const o of store.orders) {
    if (!o.createdAt) {
      o.createdAt = new Date().toISOString();
      mutated = true;
    }
  }
  if (!Array.isArray(store.subscriptions)) {
    store.subscriptions = [];
    mutated = true;
  }
  for (const s of store.subscriptions) {
    if (!s.createdAt) {
      s.createdAt = s.activatedAt || new Date().toISOString();
      mutated = true;
    }
  }
  if (!Array.isArray(store.reviews) || store.reviews.length === 0) {
    store.reviews = DEFAULT_REVIEWS;
    mutated = true;
  }
  if (!Array.isArray(store.newsletter)) {
    store.newsletter = [];
    mutated = true;
  }
  if (!Array.isArray(store.resetTokens)) {
    store.resetTokens = [];
    mutated = true;
  }

  return mutated;
}

let memoryStore = null;
let memoryDirty = false;

export function readStore() {
  if (memoryDirty && memoryStore) {
    return memoryStore;
  }
  fs.mkdirSync(DATA_DIR, { recursive: true });
  let store;
  if (!fs.existsSync(STORE_PATH)) {
    store = {};
    ensureAdminAndDefaults(store);
    try {
      writeStore(store);
    } catch {}
    memoryStore = store;
    return store;
  }
  try {
    const raw = fs.readFileSync(STORE_PATH, "utf8");
    store = JSON.parse(raw);
    if (ensureAdminAndDefaults(store)) {
      try {
        writeStore(store);
      } catch {}
    }
    memoryStore = store;
    memoryDirty = false;
    return store;
  } catch {
    if (memoryStore) return memoryStore;
    store = {};
    ensureAdminAndDefaults(store);
    try {
      writeStore(store);
    } catch {}
    memoryStore = store;
    return store;
  }
}

export function writeStore(data) {
  memoryStore = data;
  fs.mkdirSync(DATA_DIR, { recursive: true });
  try {
    for (const f of fs.readdirSync(DATA_DIR)) {
      if (f.startsWith("store.json.") && f.endsWith(".tmp")) {
        try {
          fs.unlinkSync(path.join(DATA_DIR, f));
        } catch {}
      }
    }
  } catch {}

  const serialized = JSON.stringify(data, null, 2);
  const tmpPath = `${STORE_PATH}.${crypto.randomBytes(4).toString("hex")}.tmp`;
  try {
    fs.writeFileSync(tmpPath, serialized, "utf8");
    fs.renameSync(tmpPath, STORE_PATH);
    memoryDirty = false;
  } catch (err) {
    try {
      if (fs.existsSync(tmpPath)) fs.unlinkSync(tmpPath);
    } catch {}
    if (err && err.code === "ENOSPC") {
      try {
        fs.writeFileSync(STORE_PATH, serialized, "utf8");
        memoryDirty = false;
        return;
      } catch (err2) {
        memoryDirty = true;
        throw err2;
      }
    }
    throw err;
  }
}
