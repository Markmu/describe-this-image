// Offline provider stub for the local end-to-end run. Preloaded into the Next.js dev server
// process with `node --import ./extension/e2e/providers-stub.mjs ...` so the website's real
// route handlers, billing, moderation flow and storage code run unchanged while the three
// external providers are replaced:
//   - R2 object storage  → the local HTTP mock (e2e/mock-r2.mjs)
//   - Gemini vision      → deterministic JSON keyed by a hash of the image bytes
//   - SeeAPI moderation  → an immediate "succeeded" task, pass or block by mode file
// Behaviour is steered at runtime through the JSON file named by DTI_STUB_MODE_FILE.
import { readFile } from "node:fs/promises";
import { createHash } from "node:crypto";

const realFetch = globalThis.fetch;
const MODE_FILE = process.env.DTI_STUB_MODE_FILE ?? "/tmp/dti-e2e-mode.json";
const R2_MOCK = process.env.DTI_R2_MOCK ?? "http://127.0.0.1:8790";
const delay = ms => new Promise(resolve => setTimeout(resolve, ms));
const sha = value => createHash("sha256").update(value).digest("hex").slice(0, 8);
const counter = { r2: 0, gemini: 0, seeapi: 0 };
async function mode() { try { return JSON.parse(await readFile(MODE_FILE, "utf8")); } catch { return {}; } }
function body(input, init) {
  if (typeof init?.body === "string") return JSON.parse(init.body);
  return input instanceof Request ? input.clone().json() : JSON.parse(String(init?.body ?? "{}"));
}

async function r2(input, init) {
  const source = input instanceof Request ? input : new Request(input, init);
  const target = R2_MOCK + new URL(source.url).pathname;
  counter.r2++;
  console.log(`[stub] r2 ${source.method} ${new URL(source.url).pathname} (#${counter.r2})`);
  return realFetch(new Request(target, { method: source.method, headers: source.headers, body: source.body, duplex: "half", signal: source.signal }));
}

async function gemini(input, init) {
  const settings = await mode();
  counter.gemini++;
  if (settings.gemini === "fail") { console.log(`[stub] gemini #${counter.gemini} → 500`); return Response.json({ error: { message: "stub failure" } }, { status: 500 }); }
  const data = body(input, init);
  const image = data.contents?.[0]?.parts?.[0]?.inlineData?.data ?? "";
  const request = data.contents?.[0]?.parts?.[1]?.text ?? "";
  const system = JSON.stringify(data.systemInstruction ?? "");
  const hash = sha(image);
  await delay(settings.geminiDelayMs ?? 300);
  let value;
  if (data.generationConfig?.responseSchema?.required?.[0] === "text") {
    if (/Transcribe/.test(system)) value = { text: `Text ${hash}\nsecond line` };
    else if (/"question"/.test(request)) value = { text: `Answer (${hash}): ${JSON.parse(request).question}` };
    else value = { text: `Prompt ${hash}` };
  } else value = { detailed: `Detailed ${hash}`, short: `Caption ${hash}`, alt: `Alt ${hash}`, social: `Social ${hash}` };
  console.log(`[stub] gemini #${counter.gemini} image ${hash} → ok`);
  const candidate = { finishReason: "STOP", content: { parts: [{ text: JSON.stringify(value) }] } };
  return Response.json({ candidates: [candidate] });
}

async function seeapi(input, init) {
  const settings = await mode();
  counter.seeapi++;
  const data = body(input, init);
  const hash = sha(String(data.input?.image_url ?? "").split(",")[1] ?? "");
  await delay(settings.seeapiDelayMs ?? 100);
  const blocked = settings.seeapi === "block";
  console.log(`[stub] seeapi #${counter.seeapi} image ${hash} → ${blocked ? "blocked" : "pass"}`);
  return Response.json({ id: `task_${hash}`, model: data.model, endpoint: data.endpoint, provider: data.provider, status: "succeeded", error: null,
    result: { type: "json", data: { flagged: blocked, categories: { nsfw: blocked ? ["nudity"] : [], special_care: [] } } } });
}

globalThis.fetch = async function stubbedFetch(input, init) {
  const url = typeof input === "string" ? input : input instanceof URL ? input.href : input.url;
  if (/r2\.cloudflarestorage\.com/.test(url)) return r2(input, init);
  if (/generativelanguage\.googleapis\.com/.test(url)) return gemini(input, init);
  if (/api\.seeapi\.com/.test(url)) return seeapi(input, init);
  return realFetch(input, init);
};
console.log(`[stub] provider stub active in pid ${process.pid}`);
