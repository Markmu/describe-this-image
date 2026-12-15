// Builds a localhost variant for development and the Playwright harness:
//   node extension/scripts/build-local.mjs [--site http://localhost:3000] [--storage-account <R2 account id>]
//        [--test-origins "http://127.0.0.1:8787/*"] [--grant-storage] [--prompts] [--out extension/.local]
// --grant-storage pre-grants the storage host in host_permissions for the harness (it cannot click
// Chrome's native permission prompt); the shipped build keeps it as an optional host permission.
// The shipped build is the extension/ folder itself; nothing in it points at localhost.
import { cp, mkdir, readdir, readFile, rm, writeFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import path from "node:path";

const root = fileURLToPath(new URL("../", import.meta.url));
const args = process.argv.slice(2);
const option = (name, fallback) => { const index = args.indexOf(name); return index >= 0 ? args[index + 1] : fallback; };
const site = option("--site", "http://localhost:3000").replace(/\/$/, "");
const testOrigins = (option("--test-origins", "") || "").split(",").map(s => s.trim()).filter(Boolean);
const grantStorage = args.includes("--grant-storage");
const prompts = args.includes("--prompts"); // keep site + storage optional, as shipped (a person answers the prompts)
const out = path.resolve(option("--out", path.join(root, ".local")));
const EXCLUDED = new Set(["tests", "scripts", "e2e", ".local", "dist", ".DS_Store"]);

// The storage host follows the R2 account of the local environment (the one the website's tickets use).
let storageAccount = option("--storage-account", process.env.R2_ACCOUNT_ID ?? "");
if (!storageAccount) {
  try { storageAccount = /^R2_ACCOUNT_ID="?([a-f0-9]{32})"?$/m.exec(await readFile(path.join(root, "..", ".env.local"), "utf8"))?.[1] ?? ""; }
  catch { /* keep the shipped origin */ }
}
const storageOrigin = storageAccount ? `https://${storageAccount}.r2.cloudflarestorage.com` : null;

await rm(out, { recursive: true, force: true });
await mkdir(out, { recursive: true });
// Copy entry by entry: fs.cp refuses to copy a directory into its own subdirectory.
for (const entry of await readdir(root)) {
  if (EXCLUDED.has(entry)) continue;
  await cp(path.join(root, entry), path.join(out, entry), { recursive: true });
}

let local = (await readFile(path.join(root, "config.js"), "utf8")).replace(/SITE_ORIGIN: "[^"]+"/, `SITE_ORIGIN: ${JSON.stringify(site)}`);
if (storageOrigin) local = local.replace(/STORAGE_ORIGIN: "[^"]+"/, `STORAGE_ORIGIN: ${JSON.stringify(storageOrigin)}`);
await writeFile(path.join(out, "config.js"), local);

const manifest = JSON.parse(await readFile(path.join(root, "manifest.json"), "utf8"));
const sitePattern = `${site}/*`;
const storagePattern = storageOrigin ? `${storageOrigin}/*` : null;
manifest.optional_host_permissions = storagePattern ? [sitePattern, storagePattern] : [sitePattern];
manifest.externally_connectable = { matches: [sitePattern] };
// Harness-only: lets the harness drive pages without a real toolbar/context-menu gesture and
// skips native host-permission prompts (the shipped build requests both on demand).
if (testOrigins.length) manifest.host_permissions = [...(prompts ? [] : [sitePattern]), ...testOrigins, ...(grantStorage && storagePattern ? [storagePattern] : [])];
await writeFile(path.join(out, "manifest.json"), JSON.stringify(manifest, null, 2) + "\n");
console.log(`Local build written to ${out}`);
console.log(`  site: ${sitePattern}${testOrigins.length ? `\n  test origins (host_permissions): ${testOrigins.join(", ")}` : ""}`);
console.log(storagePattern ? `  storage host (optional${grantStorage ? ", pre-granted for the harness" : ""}): ${storagePattern}` : "  storage host: shipped origin kept (no R2_ACCOUNT_ID found)");
