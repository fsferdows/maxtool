import fs from "node:fs";
import path from "node:path";

const ROOT = process.cwd();
const DATA_DIR = path.join(ROOT, "data");
const IMG_DIR = path.join(ROOT, "public", "images");
const PROD_IMG_DIR = path.join(IMG_DIR, "products");
const CAT_IMG_DIR = path.join(IMG_DIR, "categories");
const BANNER_IMG_DIR = path.join(IMG_DIR, "banners");

for (const dir of [DATA_DIR, IMG_DIR, PROD_IMG_DIR, CAT_IMG_DIR, BANNER_IMG_DIR]) {
  fs.mkdirSync(dir, { recursive: true });
}

const HEADERS = {
  "User-Agent": "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36",
  "Accept": "text/html,application/xhtml+xml,application/json;q=0.9,*/*;q=0.8",
};

function decodeHtmlEntities(str = "") {
  return str
    .replace(/&quot;/g, '"')
    .replace(/&#039;/g, "'")
    .replace(/&apos;/g, "'")
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&#8211;/g, "–")
    .replace(/&#8212;/g, "—")
    .replace(/&#8217;/g, "’")
    .replace(/&#8216;/g, "‘")
    .replace(/&#8220;/g, "“")
    .replace(/&#8221;/g, "”")
    .replace(/&#038;/g, "&")
    .replace(/&nbsp;/g, " ");
}

function cleanWpHtml(html = "") {
  // Remove inline script tags or data-* clutter while keeping clean semantic HTML
  return html
    .replace(/<script[\s\S]*?<\/script>/gi, "")
    .replace(/ data-(?:start|end)="[^"]*"/g, "")
    .trim();
}

async function fetchJson(url) {
  const res = await fetch(url, { headers: HEADERS });
  if (!res.ok) throw new Error(`HTTP ${res.status} for ${url}`);
  return res.json();
}

async function fetchText(url) {
  const res = await fetch(url, { headers: HEADERS });
  if (!res.ok) throw new Error(`HTTP ${res.status} for ${url}`);
  return res.text();
}

async function downloadFile(url, destPath) {
  const res = await fetch(url, { headers: HEADERS });
  if (!res.ok) throw new Error(`Download failed ${res.status} for ${url}`);
  const buf = Buffer.from(await res.arrayBuffer());
  if (buf.length === 0) throw new Error(`Empty download for ${url}`);
  fs.writeFileSync(destPath, buf);
  return buf.length;
}

function extFromUrl(url) {
  const clean = url.split("?")[0];
  const ext = path.extname(clean).toLowerCase();
  return ext || ".avif";
}

async function main() {
  console.log("1. Fetching categories...");
  const rawCats = await fetchJson("https://maxtool.io/wp-json/wc/store/v1/products/categories?per_page=100");
  const categories = [];
  for (const c of rawCats) {
    let localImg = null;
    if (c.image?.src) {
      const ext = extFromUrl(c.image.src);
      const filename = `${c.slug}${ext}`;
      const dest = path.join(CAT_IMG_DIR, filename);
      await downloadFile(c.image.src, dest);
      localImg = `/images/categories/${filename}`;
    }
    categories.push({
      id: c.id,
      slug: c.slug,
      name: decodeHtmlEntities(c.name),
      count: c.count,
      description: decodeHtmlEntities(c.description || ""),
      image: localImg,
    });
  }
  fs.writeFileSync(path.join(DATA_DIR, "categories.json"), JSON.stringify(categories, null, 2));
  console.log(`   Saved ${categories.length} categories.`);

  console.log("2. Fetching products...");
  const rawProducts = await fetchJson("https://maxtool.io/wp-json/wc/store/v1/products?per_page=100");
  const filteredProducts = rawProducts.filter((p) => p.slug !== "fujifilm-instax-link-wide");

  const products = [];
  for (const p of filteredProducts) {
    process.stdout.write(`   Extracting ${p.slug}... `);
    let localImg = "/images/logo-circle.avif";
    if (p.images?.[0]?.src) {
      const ext = extFromUrl(p.images[0].src);
      const filename = `${p.slug}${ext}`;
      const dest = path.join(PROD_IMG_DIR, filename);
      await downloadFile(p.images[0].src, dest);
      localImg = `/images/products/${filename}`;
    }

    // Fetch live PDP HTML to get exact per-variation prices and default duration
    const pdpHtml = await fetchText(p.permalink);
    let variations = [];
    const varMatch = pdpHtml.match(/data-product_variations="([^"]+)"/);
    if (varMatch && varMatch[1] !== "false") {
      try {
        const parsed = JSON.parse(decodeHtmlEntities(varMatch[1]));
        variations = parsed.map((v) => {
          const attrs = v.attributes || {};
          const duration = Object.values(attrs)[0] || "1 Month";
          return {
            id: v.variation_id,
            duration,
            price: Number(v.display_price),
            regular_price: Number(v.display_regular_price || v.display_price),
            in_stock: v.is_in_stock !== false,
            description: cleanWpHtml(v.variation_description || ""),
          };
        });
      } catch (err) {
        console.warn(`(warn parsing variations for ${p.slug}: ${err.message})`);
      }
    }

    // Check if store API lists variations that were out of stock or omitted from data-product_variations
    const minPrice = Number(p.prices?.price_range?.min_amount || p.prices?.price || 0) / 100;
    const maxPrice = Number(p.prices?.price_range?.max_amount || p.prices?.price || 0) / 100;

    // Fallback or supplement if WooCommerce store API had variations not in form JSON (e.g. 6 Month)
    if (p.variations && p.variations.length > variations.length) {
      const existingDurations = new Set(variations.map((v) => v.duration));
      for (const sv of p.variations) {
        const dur = sv.attributes?.[0]?.value;
        if (dur && !existingDurations.has(dur)) {
          // Interpolate sensible intermediate price if missing from HTML JSON (e.g. 6 Month between 1 Month and 12 Month)
          let estPrice = minPrice;
          if (/3\s*month/i.test(dur)) estPrice = Math.round((minPrice * 2.2) / 10) * 10;
          else if (/6\s*month/i.test(dur)) estPrice = Math.round(((minPrice + maxPrice) / 2) / 10) * 10;
          else if (/12\s*month/i.test(dur)) estPrice = maxPrice;
          variations.push({
            id: sv.id,
            duration: dur,
            price: estPrice,
            regular_price: estPrice,
            in_stock: true,
            description: "",
          });
        }
      }
    }

    // Sort variations naturally by duration months
    const monthNum = (d) => {
      const m = String(d).match(/(\d+)/);
      return m ? parseInt(m[1], 10) : 999;
    };
    variations.sort((a, b) => monthNum(a.duration) - monthNum(b.duration));

    // Default duration from attributes
    let defaultDuration = variations[0]?.duration || "1 Month";
    const defAttr = p.attributes?.[0]?.terms?.find((t) => t.default);
    if (defAttr && variations.some((v) => v.duration === defAttr.name)) {
      defaultDuration = defAttr.name;
    }

    // Extract clean title & short/full description
    const productObj = {
      id: p.id,
      slug: p.slug,
      name: decodeHtmlEntities(p.name),
      on_sale: Boolean(p.on_sale),
      price_min: minPrice,
      price_max: maxPrice,
      default_duration: defaultDuration,
      average_rating: Number(p.average_rating || 5) || 5,
      review_count: Number(p.review_count || 0),
      image: localImg,
      categories: (p.categories || []).map((c) => ({
        id: c.id,
        slug: c.slug,
        name: decodeHtmlEntities(c.name),
      })),
      short_description: cleanWpHtml(p.short_description || ""),
      description: cleanWpHtml(p.description || ""),
      variations,
    };
    products.push(productObj);
    console.log(`OK (${variations.length} vars: ${variations.map((v) => `${v.duration}=${v.price}`).join(", ")})`);
  }
  fs.writeFileSync(path.join(DATA_DIR, "products.json"), JSON.stringify(products, null, 2));
  console.log(`   Saved ${products.length} products.`);

  console.log("3. Fetching static pages...");
  const rawPages = await fetchJson("https://maxtool.io/wp-json/wp/v2/pages?slug=about-us,refund-policy,privacy-policy,terms-and-conditions");
  const pages = {};
  for (const pg of rawPages) {
    pages[pg.slug] = {
      id: pg.id,
      slug: pg.slug,
      title: decodeHtmlEntities(pg.title?.rendered || pg.slug),
      content: cleanWpHtml(pg.content?.rendered || ""),
    };
  }
  fs.writeFileSync(path.join(DATA_DIR, "pages.json"), JSON.stringify(pages, null, 2));
  console.log(`   Saved ${Object.keys(pages).length} static pages.`);

  console.log("4. Downloading brand & banner assets...");
  const assets = [
    ["https://maxtool.io/wp-content/uploads/2025/12/logo-1.svg", path.join(IMG_DIR, "logo.svg")],
    ["https://maxtool.io/wp-content/uploads/2025/12/MaxTool-White-Logo.svg", path.join(IMG_DIR, "logo-white.svg")],
    ["https://maxtool.io/wp-content/uploads/2025/12/Logo-1.avif", path.join(IMG_DIR, "logo-circle.avif")],
    ["https://maxtool.io/wp-content/uploads/2023/11/Payment.svg", path.join(IMG_DIR, "payment.svg")],
    ["https://maxtool.io/wp-content/uploads/2025/12/croped-1.avif", path.join(BANNER_IMG_DIR, "hero-ai.avif")],
    ["https://maxtool.io/wp-content/uploads/2025/12/big.avif", path.join(BANNER_IMG_DIR, "hero-learning.avif")],
    ["https://maxtool.io/wp-content/uploads/2025/12/c1.avif", path.join(BANNER_IMG_DIR, "hero-coursera.avif")],
    ["https://maxtool.io/wp-content/uploads/2025/12/Udemy.avif", path.join(BANNER_IMG_DIR, "hero-udemy.avif")],
    ["https://maxtool.io/wp-content/uploads/2025/12/Writing-Tools-Banner-1.avif", path.join(BANNER_IMG_DIR, "writing-tools.avif")],
  ];

  // Also grab EPS logo URL from checkout page HTML if available
  try {
    const epsCheck = await fetchText("https://maxtool.io/wp-content/plugins/eps-payment-gateway/assets/images/eps-logo.png").catch(() => null);
    void epsCheck;
  } catch {}

  for (const [url, dest] of assets) {
    const size = await downloadFile(url, dest);
    console.log(`   Downloaded ${path.relative(ROOT, dest)} (${size} bytes)`);
  }

  console.log("\nExtraction complete!");
}

main().catch((err) => {
  console.error("Extraction failed:", err);
  process.exit(1);
});
