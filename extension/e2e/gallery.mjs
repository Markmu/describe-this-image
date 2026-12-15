// Local gallery pages for the end-to-end run. `/` reproduces the acceptance page from
// Design.md §5: four sample images, two without an alt attribute, one with alt="", one with alt.
import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import path from "node:path";

const IMAGES = fileURLToPath(new URL("../../public/images/editorial/", import.meta.url));
const TYPES = { ".jpg": "image/jpeg", ".png": "image/png", ".html": "text/html; charset=utf-8" };

const page = (title, body, script = "") => `<!doctype html><html lang="zh-CN"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${title}</title>
<style>body{margin:0;padding:24px 6%;font:15px/1.5 -apple-system,"PingFang SC",sans-serif;color:#202120;background:#f6f6f4}h1{font:bold 34px Georgia;margin:0 0 18px}.gallery{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:22px}.photo img{width:100%;height:240px;object-fit:cover;display:block;border-radius:5px}.photo span{display:flex;justify-content:space-between;font:18px Georgia;margin-top:8px}.photo small{font:12px -apple-system}.grid{display:grid;grid-template-columns:repeat(6,1fr);gap:8px}.grid img{width:100%;height:70px;object-fit:cover}</style>
<h1>${title}</h1>${body}${script ? `<script>${script}</script>` : ""}</html>`;
const photo = (file, caption, size, alt) => `<figure class="photo" style="margin:0"><img src="/images/${file}"${alt === undefined ? "" : ` alt="${alt}"`}><span>${caption}<small>${size}</small></span></figure>`;

const PAGES = {
  "/": page("Selected works", `<div class="gallery">${photo("landscape.jpg", "Last light", "1600 × 1068")}${photo("product.jpg", "In time", "1600 × 1162", "Two white watches")}${photo("portrait.jpg", "Blue hour", "1600 × 2000")}${photo("infographic.jpg", "Signals", "1600 × 1067", "")}</div>
    <!-- skipped by the scan: hidden but loaded, and a broken source -->
    <img src="/images/product.jpg" alt="hidden" style="display:none"><img src="/images/missing.jpg" alt="broken">`),
  "/other.html": page("Another page", `<div class="gallery">${photo("product.jpg", "In time", "1600 × 1162", "In time")}</div>`),
  "/many.html": page("Many images", `<div class="grid">${Array.from({ length: 60 }, (_, i) => `<img src="/images/landscape.jpg?i=${i + 1}" width="1600" height="1068">`).join("")}</div>`),
  "/cross-nocors.html": page("Cross-origin, no CORS", `<div class="gallery"><img src="http://127.0.0.1:8788/images/product.jpg" width="1600" height="1162"></div>`),
  "/cross-cors.html": page("Cross-origin, CORS", `<div class="gallery"><img src="http://127.0.0.1:8788/images/product.jpg?cors=1" width="1600" height="1162"></div>`),
  "/spa.html": page("SPA-like", `<div class="gallery">${photo("infographic.jpg", "Signals", "1600 × 1067", "Signals")}</div>`,
    `setTimeout(() => history.pushState({}, "", "/spa.html?route=2"), 1500);`),
};

async function serve(request, response, { cors }) {
  const url = new URL(request.url, "http://x");
  if (cors) { response.setHeader("Access-Control-Allow-Origin", "*"); response.setHeader("Access-Control-Allow-Methods", "GET, OPTIONS"); }
  if (request.method === "OPTIONS") { response.writeHead(204); response.end(); return; }
  if (url.pathname.startsWith("/images/")) {
    try {
      const file = await readFile(path.join(IMAGES, path.basename(url.pathname)));
      response.setHeader("Content-Type", TYPES[".jpg"]); response.setHeader("Content-Length", String(file.length)); response.setHeader("Cache-Control", "no-store");
      response.writeHead(200); response.end(file);
    } catch { response.writeHead(404); response.end("not found"); }
    return;
  }
  const html = PAGES[url.pathname] ?? page("Not found", "<p>No such page</p>");
  response.writeHead(200, { "Content-Type": TYPES[".html"], "Cache-Control": "no-store" });
  response.end(html);
}

export function startGallery({ mainPort = 8787, crossPort = 8788 } = {}) {
  const main = createServer((req, res) => serve(req, res, { cors: true }));
  const cross = createServer((req, res) => serve(req, res, { cors: new URL(req.url, "http://x").searchParams.has("cors") }));
  return new Promise(resolve => {
    main.listen(mainPort, "127.0.0.1", () => cross.listen(crossPort, "127.0.0.1", () => resolve({
      servers: [main, cross],
      close: () => new Promise(done => { main.close(() => cross.close(() => done())); }),
    })));
  });
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  await startGallery();
  console.log("gallery on http://127.0.0.1:8787/ (cross origin on :8788)");
}
