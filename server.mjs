import http from "node:http";
import fs from "node:fs";
import path from "node:path";
import { handleApiRequest } from "./src/routes-api.mjs";

const PORT = Number(process.env.PORT || 3000);
const HOST = process.env.HOST || "";
const PUBLIC_DIR = path.join(process.cwd(), "public");

const MIME_TYPES = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".js": "application/javascript; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".webp": "image/webp",
  ".avif": "image/avif",
  ".ico": "image/x-icon",
  ".woff2": "font/woff2",
};

function serveFile(res, filePath) {
  const ext = path.extname(filePath).toLowerCase();
  const mime = MIME_TYPES[ext] || "application/octet-stream";
  const isAsset = filePath.includes(`${path.sep}images${path.sep}`);
  res.writeHead(200, {
    "Content-Type": mime,
    "Cache-Control": isAsset ? "public, max-age=86400" : "no-store, no-cache, must-revalidate",
  });
  fs.createReadStream(filePath).pipe(res);
}

const server = http.createServer(async (req, res) => {
  const urlObj = new URL(req.url || "/", `http://${req.headers.host || `127.0.0.1:${PORT}`}`);
  const pathname = decodeURIComponent(urlObj.pathname);

  if (pathname.startsWith("/api/")) {
    return handleApiRequest(req, res, urlObj);
  }

  // Try serving static file inside public/
  const safePath = path.normalize(pathname).replace(/^(\.\.[/\\])+/, "");
  const candidate = path.join(PUBLIC_DIR, safePath);
  if (candidate.startsWith(PUBLIC_DIR) && fs.existsSync(candidate) && fs.statSync(candidate).isFile()) {
    return serveFile(res, candidate);
  }

  // If requesting missing image/css/js file, return 404 instead of index.html
  const ext = path.extname(pathname).toLowerCase();
  if (ext && ext !== ".html") {
    res.writeHead(404, { "Content-Type": "text/plain; charset=utf-8" });
    res.end("Not found");
    return;
  }

  // SPA fallback for all MaxTool routes
  const indexFile = path.join(PUBLIC_DIR, "index.html");
  if (fs.existsSync(indexFile)) {
    return serveFile(res, indexFile);
  }

  res.writeHead(500, { "Content-Type": "text/plain" });
  res.end("Missing public/index.html");
});

const onListen = () => {
  console.log(`MaxTool server listening at http://${HOST || "127.0.0.1"}:${PORT}`);
};
if (HOST) server.listen(PORT, HOST, onListen);
else server.listen(PORT, onListen);
