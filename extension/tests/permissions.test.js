import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { isStorageUrl } from "../lib/api.js";
import { CONFIG, STORAGE_HOST_PATTERNS, SITE_HOST_PATTERNS } from "../config.js";

const manifest = JSON.parse(readFileSync(new URL("../manifest.json", import.meta.url), "utf8"));

test("the manifest requests host permissions for exactly two origins, both on demand", () => {
  assert.equal(manifest.host_permissions, undefined, "no host permission is granted at install time");
  assert.deepEqual(manifest.permissions, ["activeTab", "scripting", "contextMenus", "sidePanel", "storage"]);
  assert.deepEqual(manifest.optional_host_permissions, ["https://describethisimage.com/*", "https://a62e889995897548ce54349d872bcc96.r2.cloudflarestorage.com/*"]);
  for (const pattern of manifest.optional_host_permissions) {
    assert.ok(!pattern.includes("<all_urls>") && !pattern.includes("*."), "no wildcard hosts");
    assert.match(pattern, /^https:\/\/[a-z0-9.-]+\/\*$/, "scheme + exact host + path only");
  }
  assert.deepEqual(STORAGE_HOST_PATTERNS, ["https://a62e889995897548ce54349d872bcc96.r2.cloudflarestorage.com/*"]);
  assert.deepEqual(SITE_HOST_PATTERNS, ["https://describethisimage.com/*"]);
  assert.equal(manifest.version, "1.0.2");
});

test("upload tickets are only followed to the project's exact storage origin", () => {
  const object = `${CONFIG.STORAGE_ORIGIN}/describethisimage/image-uploads/abc?X-Amz-Signature=x`;
  assert.equal(isStorageUrl(object), true);
  for (const other of [
    object.replace(CONFIG.STORAGE_ORIGIN, "https://evil.example"),
    object.replace(CONFIG.STORAGE_ORIGIN, "http://a62e889995897548ce54349d872bcc96.r2.cloudflarestorage.com"),
    object.replace(CONFIG.STORAGE_ORIGIN, "https://a62e889995897548ce54349d872bcc96.r2.cloudflarestorage.com.evil.example"),
    object.replace(CONFIG.STORAGE_ORIGIN, "https://other.r2.cloudflarestorage.com"),
    "https://user@a62e889995897548ce54349d872bcc96.r2.cloudflarestorage.com/x",
    "https://a62e889995897548ce54349d872bcc96.r2.cloudflarestorage.com:8443/x",
    "not a url",
  ]) assert.equal(isStorageUrl(other), false, other);
});
