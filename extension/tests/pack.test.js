// Builds both packages with scripts/pack.mjs and checks that the Chrome Web Store upload is the
// default package with exactly the manifest "key" removed (the store refuses a manifest with one).
import test from "node:test";
import assert from "node:assert/strict";
import { execFileSync, spawnSync } from "node:child_process";
import { mkdtemp, readFile, readdir, rm, stat } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

const extension = fileURLToPath(new URL("../", import.meta.url));
const pack = path.join(extension, "scripts", "pack.mjs");
const PINNED_ID = "hdihappfehblojnnenpbeieniclbkjag";
const DEV_ONLY = ["tests", "scripts", "e2e", ".local", "dist", "evidence"];
const SHIPPED = ["manifest.json", "background.js", "config.js", "sidepanel.html", "sidepanel.js", "sidepanel.css", "lib/api.js", "lib/locales/en.js", "icons/icon128.png", "README.md"];
const source = JSON.parse(await readFile(path.join(extension, "manifest.json"), "utf8"));
const installed = command => spawnSync(command, ["-v"], { stdio: ["ignore", "ignore", "ignore"] }).status === 0;
const zipTools = installed("zip") && installed("unzip");
const work = await mkdtemp(path.join(tmpdir(), "dti-extension-pack-"));
test.after(() => rm(work, { recursive: true, force: true }));

async function walk(directory, base = "") {
  const entries = [];
  for (const name of (await readdir(directory)).sort()) {
    const relative = base ? `${base}/${name}` : name;
    if ((await stat(path.join(directory, name))).isDirectory()) entries.push(...await walk(path.join(directory, name), relative));
    else entries.push(relative);
  }
  return entries;
}

async function build(name, ...flags) {
  const out = path.join(work, name);
  const zip = zipTools ? path.join(work, `${name}.zip`) : null;
  const stdout = execFileSync(process.execPath, [pack, "--out", out, ...(zip ? ["--zip", zip] : []), ...flags], { encoding: "utf8" });
  const manifestText = await readFile(path.join(out, "manifest.json"), "utf8");
  return { name, out, zip, stdout, manifestText, manifest: JSON.parse(manifestText), files: await walk(out) };
}

const normal = await build("default");
const store = await build("store", "--store");
const withoutKey = manifest => { const copy = { ...manifest }; delete copy.key; return copy; };
const unzipped = (zip, file) => execFileSync("unzip", ["-p", zip, file], { encoding: "utf8" });

test("the repo manifest pins the extension ID and every package is version 1.0.6", () => {
  assert.equal(typeof source.key, "string");
  assert.equal(source.version, "1.0.6");
  for (const { name, manifest } of [normal, store]) assert.equal(manifest.version, "1.0.6", `${name} package version`);
});

test("the default package keeps the key: its manifest is the repo manifest, byte for byte", () => {
  assert.deepEqual(normal.manifest, source);
  assert.equal(normal.manifest.key, source.key);
  assert.equal(normal.manifestText, JSON.stringify(source, null, 2) + "\n");
  assert.match(normal.stdout, new RegExp(`Extension ID: ${PINNED_ID}`));
});

test("the store package is the default package with only the manifest key removed", () => {
  assert.equal(Object.hasOwn(store.manifest, "key"), false, "the store manifest has no key field");
  assert.deepEqual(store.manifest, withoutKey(source));
  assert.deepEqual(Object.keys(store.manifest), Object.keys(source).filter(key => key !== "key"), "same fields in the same order");
  assert.equal(store.manifestText, normal.manifestText.replace(/^ {2}"key": "[^"]*",\n/m, ""), "the default manifest minus its key line, byte for byte");
  assert.deepEqual(store.files, normal.files, "the same files");
  assert.match(store.stdout, /Chrome Web Store/);
  assert.doesNotMatch(store.stdout, new RegExp(`Extension ID: ${PINNED_ID}`));
});

test("both packages ship only the loadable files: 11 locales, no dev, test or secret files", () => {
  for (const { name, files } of [normal, store]) {
    assert.deepEqual(files.filter(file => /^_locales\/[^/]+\/messages\.json$/.test(file)).sort(),
      ["de", "en", "es", "fr", "it", "ja", "ko", "pt", "ru", "zh_CN", "zh_TW"].map(locale => `_locales/${locale}/messages.json`), `${name}: the 11 locales`);
    for (const file of SHIPPED) assert.ok(files.includes(file), `${name}: ${file}`);
    for (const file of files) {
      assert.ok(!file.split("/").some(segment => DEV_ONLY.includes(segment)), `${name}: ${file} is dev-only`);
      assert.ok(!/\.(pem|key|p12|env)$/i.test(file) && !file.endsWith(".DS_Store"), `${name}: ${file}`);
    }
  }
});

test("the ZIPs hold exactly the packaged files and the store ZIP's manifest has no key", { skip: !zipTools && "zip and unzip are required for the ZIP checks" }, () => {
  for (const { name, zip, files } of [normal, store]) {
    const listed = execFileSync("unzip", ["-Z1", zip], { encoding: "utf8" }).split("\n").filter(entry => entry && !entry.endsWith("/")).sort();
    assert.deepEqual(listed, [...files].sort(), `${name}: ZIP entries`);
  }
  assert.equal(unzipped(store.zip, "manifest.json"), store.manifestText);
  assert.equal(Object.hasOwn(JSON.parse(unzipped(store.zip, "manifest.json")), "key"), false);
  assert.equal(unzipped(normal.zip, "manifest.json"), normal.manifestText);
});
