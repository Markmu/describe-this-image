// Packages the shipped extension: copies the loadable folder and writes a ZIP of it.
//   node extension/scripts/pack.mjs --out /path/to/deliverable/extension [--zip /path/to/file.zip]
// Dev-only files (tests, scripts, .local) are excluded; manifest.json stays at the root.
import { cp, mkdir, readFile, rm, readdir, stat } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import path from "node:path";
import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";

const root = fileURLToPath(new URL("../", import.meta.url));
const args = process.argv.slice(2);
const option = (name, fallback) => { const index = args.indexOf(name); return index >= 0 ? args[index + 1] : fallback; };
const out = path.resolve(option("--out", path.join(root, "dist", "extension")));
const zip = option("--zip", null);
const EXCLUDED = new Set(["tests", "scripts", "e2e", ".local", "dist", "evidence", ".DS_Store"]);

const manifest = JSON.parse(await readFile(path.join(root, "manifest.json"), "utf8"));
const keyHash = createHash("sha256").update(Buffer.from(manifest.key, "base64")).digest("hex").slice(0, 32);
const extensionId = [...keyHash].map(c => String.fromCharCode(97 + parseInt(c, 16))).join("");

await rm(out, { recursive: true, force: true });
await mkdir(out, { recursive: true });
await cp(root, out, { recursive: true, filter: source => !EXCLUDED.has(path.basename(source)) });

async function walk(directory, base = "") {
  const entries = [];
  for (const name of (await readdir(directory)).sort()) {
    if (EXCLUDED.has(name)) continue;
    const relative = path.join(base, name);
    if ((await stat(path.join(directory, name))).isDirectory()) entries.push(...await walk(path.join(directory, name), relative));
    else entries.push(relative);
  }
  return entries;
}
const files = await walk(out);
if (!files.includes("manifest.json")) throw new Error("manifest.json must be at the root of the package");
const secrets = [];
for (const file of files) {
  if (/\.(pem|key|p12|env)$/i.test(file)) secrets.push(file);
  const text = /\.(js|json|html)$/.test(file) ? await readFile(path.join(out, file), "utf8") : "";
  if (/BEGIN (RSA |)PRIVATE KEY/.test(text) || /AUTH_SECRET|VISION_API_KEY|SEEAPI_API_KEY|R2_SECRET/.test(text)) secrets.push(file);
}
if (secrets.length) throw new Error(`Refusing to package secrets: ${secrets.join(", ")}`);

if (zip) {
  await mkdir(path.dirname(zip), { recursive: true });
  await rm(zip, { force: true });
  execFileSync("zip", ["-X", "-q", "-r", zip, "."], { cwd: out });
  console.log(`ZIP: ${zip}`);
}
console.log(`Unpacked extension: ${out}`);
console.log(`Files: ${files.length} · Extension ID: ${extensionId}`);
