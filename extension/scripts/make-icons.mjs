// Rasterizes the website's src/app/icon.svg into the sizes Chrome needs. Requires the website's
// node_modules (sharp); run from the repository root: node extension/scripts/make-icons.mjs
import { readFile, writeFile } from "node:fs/promises";
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";
const require = createRequire(import.meta.url);
const sharp = require("sharp");
const svg = await readFile(new URL("../../src/app/icon.svg", import.meta.url));
for (const size of [16, 32, 48, 128]) {
  const png = await sharp(svg, { density: Math.ceil(size * 72 / 64) }).resize(size, size).png().toBuffer();
  await writeFile(fileURLToPath(new URL(`../icons/icon${size}.png`, import.meta.url)), png);
  console.log(`icon${size}.png ${png.length} bytes`);
}
