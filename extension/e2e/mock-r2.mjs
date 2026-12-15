// Local stand-in for the private R2 bucket with the same PUT/GET/DELETE object semantics as the
// signed URLs the website issues. Two listeners share one object store:
//   HTTPS on 8789 — the browser reaches it through --host-resolver-rules mapping the real
//                   bucket host to 127.0.0.1 (Chromium ignores the self-signed certificate), so the
//                   extension's PUT crosses a real origin boundary and real CORS checks.
//   HTTP  on 8790 — the provider stub inside the website process rewrites its R2 reads here.
import { createServer } from "node:http";
import { createServer as createHttpsServer } from "node:https";
import { execFileSync } from "node:child_process";
import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";

const objects = new Map();
const puts = [];

function certificate() {
  const directory = mkdtempSync(path.join(tmpdir(), "dti-r2-"));
  try {
    execFileSync("openssl", ["req", "-x509", "-newkey", "rsa:2048", "-nodes", "-keyout", path.join(directory, "key.pem"), "-out", path.join(directory, "cert.pem"), "-days", "2", "-subj", "/CN=r2.mock.local"], { stdio: "ignore" });
    return { key: readFileSync(path.join(directory, "key.pem")), cert: readFileSync(path.join(directory, "cert.pem")) };
  } finally { rmSync(directory, { recursive: true, force: true }); }
}

function handler(request, response) {
  const origin = request.headers.origin;
  // Mirror a bucket CORS rule that lists the extension origin and the website.
  const allowed = origin && /^chrome-extension:\/\/[a-p]{32}$/.test(origin) || origin === "http://localhost:3000";
  response.setHeader("Vary", "Origin");
  if (allowed) {
    response.setHeader("Access-Control-Allow-Origin", origin);
    response.setHeader("Access-Control-Allow-Methods", "PUT, GET, DELETE, OPTIONS");
    response.setHeader("Access-Control-Allow-Headers", request.headers["access-control-request-headers"] ?? "content-type, if-none-match");
    response.setHeader("Access-Control-Max-Age", "600");
  }
  if (request.method === "OPTIONS") { response.writeHead(allowed ? 204 : 403); response.end(); return; }
  const key = new URL(request.url, "http://x").pathname;
  if (request.method === "PUT") {
    const chunks = [];
    request.on("data", chunk => chunks.push(chunk));
    request.on("end", () => {
      const body = Buffer.concat(chunks);
      if (request.headers["if-none-match"] === "*" && objects.has(key)) { response.writeHead(412); response.end(); return; }
      objects.set(key, { body, type: request.headers["content-type"], length: body.length });
      puts.push({ key, body, type: request.headers["content-type"], origin });
      response.writeHead(200); response.end();
    });
  } else if (request.method === "GET") {
    const object = objects.get(key);
    if (!object) { response.writeHead(404); response.end(); return; }
    response.setHeader("Content-Type", object.type); response.setHeader("Content-Length", String(object.length));
    response.writeHead(200); response.end(object.body);
  } else if (request.method === "DELETE") { objects.delete(key); response.writeHead(204); response.end(); }
  else { response.writeHead(405); response.end(); }
}

export function startMockR2({ httpsPort = 8789, httpPort = 8790 } = {}) {
  const https = createHttpsServer(certificate(), handler);
  const http = createServer(handler);
  return new Promise(resolve => https.listen(httpsPort, "127.0.0.1", () => http.listen(httpPort, "127.0.0.1", () => resolve({
    servers: [https, http], objects, puts, port: httpPort, httpsPort,
    close: () => new Promise(done => { https.close(() => http.close(() => done())); }),
  }))));
}
