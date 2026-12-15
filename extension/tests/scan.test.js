import test from "node:test";
import assert from "node:assert/strict";
import { classifyImages, groupImages, defaultSelection, fileNameFor, matchBySrc, altStateOf } from "../lib/scan.js";

const img = (index, src, extra = {}) => ({ index, src, alt: null, complete: true, naturalWidth: 1600, naturalHeight: 1000, renderedWidth: 400, renderedHeight: 250, visible: true, ...extra });

test("scan keeps loaded, visible, sized images in document order and counts every skip reason", () => {
  const raw = [
    img(0, "https://a.example/1.jpg"),
    img(1, "https://a.example/lazy.jpg", { complete: false }),
    img(2, "https://a.example/broken.jpg", { naturalWidth: 0, naturalHeight: 0 }),
    img(3, "https://a.example/hidden.jpg", { visible: false, renderedWidth: 0, renderedHeight: 0 }),
    img(4, "https://a.example/display-none.png", { renderedWidth: 0, renderedHeight: 0 }),
    img(5, "data:image/png;base64,AAAA"),
    img(6, "https://a.example/2.jpg"),
    img(7, "", { naturalWidth: 0 }),
  ];
  const { images, skipped, skippedTotal } = classifyImages(raw);
  assert.deepEqual(images.map(image => image.index), [0, 5, 6]);
  assert.deepEqual(skipped, { notLoaded: 1, zeroSize: 2, hidden: 2 });
  assert.equal(skippedTotal, 5);
});

test("same resource merges into one group while each position keeps its own alt and file name", () => {
  const { images } = classifyImages([
    img(0, "https://cdn.example/photo.jpg", { alt: null }),
    img(1, "https://cdn.example/photo.jpg", { alt: "A photo" }),
    img(2, "https://cdn.example/photo.jpg", { alt: "" }),
    img(3, "https://cdn.example/other.png", { alt: "Other" }),
  ]);
  const groups = groupImages(images);
  assert.equal(groups.length, 2);
  assert.equal(groups[0].occurrences.length, 3);
  assert.deepEqual(groups[0].occurrences.map(o => [o.index, o.alt]), [[0, null], [1, "A photo"], [2, ""]]);
  assert.equal(groups[0].altState, "missing", "any missing attribute makes the group missing");
  assert.equal(groups[1].altState, "present");
  assert.equal(altStateOf(["", "  "]), "empty");
  assert.equal(altStateOf(["", "text"]), "present");
});

test("acceptance page: two missing, one empty, one present alt → four groups, two selected by default", () => {
  const { images } = classifyImages([
    img(0, "http://gallery.test/landscape.jpg", { alt: null }),
    img(1, "http://gallery.test/product.jpg", { alt: "Two white watches" }),
    img(2, "http://gallery.test/portrait.jpg", { alt: null }),
    img(3, "http://gallery.test/infographic.jpg", { alt: "" }),
  ]);
  const groups = groupImages(images);
  assert.deepEqual(groups.map(g => g.altState), ["missing", "present", "missing", "empty"]);
  const selected = defaultSelection(groups);
  assert.deepEqual([...selected], ["http://gallery.test/landscape.jpg", "http://gallery.test/portrait.jpg"]);
  assert.equal(selected.size, 2, "estimate for a fresh batch is 2 images");
});

test("file names come from the URL, are sanitized and get an extension when missing", () => {
  assert.equal(fileNameFor("https://cdn.example/images/landscape.jpg?x=1"), "landscape.jpg");
  assert.equal(fileNameFor("https://cdn.example/%E5%9B%BE%E7%89%87.png"), "图片.png");
  assert.equal(fileNameFor("https://cdn.example/path/noext"), "noext.jpg");
  assert.equal(fileNameFor("https://cdn.example/path/noext", "image/webp"), "noext.webp");
  assert.equal(fileNameFor("data:image/gif;base64,R0lG", "image/gif"), "image.gif");
  assert.equal(fileNameFor("https://cdn.example/a:b*c.jpg"), "a_b_c.jpg");
  assert.equal(matchBySrc([{ src: "https://x/a.jpg" }, { src: "https://x/b.jpg" }], "https://x/b.jpg")?.src, "https://x/b.jpg");
  assert.equal(matchBySrc([{ src: "https://x/a.jpg#1" }], "https://x/a.jpg")?.src, "https://x/a.jpg#1");
  assert.equal(matchBySrc([], "https://x/zzz.jpg"), null);
});
