// Builds a localhost variant for development and the Playwright harness:
//   node extension/scripts/build-local.mjs [--site http://localhost:3000] [--test-origins "http://127.0.0.1:8787/*"] [--out extension/.local]
// The shipped build is the extension/ folder itself; nothing in it points at localhost.
import { cp, mkdir, readdir, readFile, rm, writeFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import path from "node:path";

const root = fileURLToPath(new URL("../", import.meta.url));
const args = process.argv.slice(2);
const option = (name, fallback) => { const index = args.indexOf(name); return index >= 0 ? args[index + 1] : fallback; };
const site = option("--site", "http://localhost:3000").replace(/\/$/, "");
const testOrigins = (option("--test-origins", "") || "").split(",").map(s => s.trim()).filter(Boolean);
const out = path.resolve(option("--out", path.join(root, ".local")));
const EXCLUDED = new Set(["tests", "scripts", ".local", "dist", ".DS_Store"]);

await rm(out, { recursive: true, force: true });
await mkdir(out, { recursive: true });
// Copy entry by entry: fs.cp refuses to copy a directory into its own subdirectory.
for (const entry of await readdir(root)) {
  if (EXCLUDED.has(entry)) continue;
  await cp(path.join(root, entry), path.join(out, entry), { recursive: true });
}

const config = await readFile(path.join(root, "config.js"), "utf8");
await writeFile(path.join(out, "config.js"), config
  .replace(/SITE_ORIGIN: "[^"]+"/, `SITE_ORIGIN: ${JSON.stringify(site)}`)
  .replace(/export const SITE_HOST_PATTERNS = \[`\$\{CONFIG\.SITE_ORIGIN\}\/\*`\];/, `export const SITE_HOST_PATTERNS = [\`\${CONFIG.SITE_ORIGIN}/*\`];`));

const manifest = JSON.parse(await readFile(path.join(root, "manifest.json"), "utf8"));
const sitePattern = `${site}/*`;
manifest.optional_host_permissions = [sitePattern];
manifest.externally_connectable = { matches: [sitePattern] };
// Harness-only: lets the harness drive pages without a real toolbar/context-menu gesture and
// skips the native host-permission prompt for the site (the shipped build requests it on demand).
if (testOrigins.length) manifest.host_permissions = [sitePattern, ...testOrigins];
await writeFile(path.join(out, "manifest.json"), JSON.stringify(manifest, null, 2) + "\n");
console.log(`Local build written to ${out}`);
console.log(`  site: ${sitePattern}${testOrigins.length ? `\n  test origins (host_permissions): ${testOrigins.join(", ")}` : ""}`);
