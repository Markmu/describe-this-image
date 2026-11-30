// Run after publishing added, changed or removed pages.
const origin = "https://describethisimage.com";
const key = "61518e1224e29dca5f521d8b5f936ba7";
const urls = process.argv.slice(2).map((input) => new URL(input, origin));

if (!urls.length || urls.length > 10000 || urls.some((url) => url.origin !== origin)) {
  throw new Error("Pass 1 to 10,000 published paths or URLs on describethisimage.com.");
}

const response = await fetch("https://api.indexnow.org/indexnow", {
  method: "POST",
  headers: { "Content-Type": "application/json; charset=utf-8" },
  body: JSON.stringify({
    host: new URL(origin).host,
    key,
    urlList: [...new Set(urls.map((url) => url.href))],
  }),
});

console.log(`IndexNow HTTP ${response.status}`);
if (!response.ok) throw new Error(await response.text());
