// For the real-provider run: a local HTTPS reverse proxy for the R2 bucket host. Chromium maps the
// bucket host to it (--host-resolver-rules); it answers the extension origin's CORS preflight and
// streams every request to the real bucket unchanged. It stands in for the one deployment setting
// that is not in this repository: listing chrome-extension://<id> in the bucket's CORS rules.
import { createServer } from "node:https";
import { request as httpsRequest } from "node:https";
import { execFileSync } from "node:child_process";
import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";

export function startCorsRelay(targetHost, port = 8789) {
  const directory = mkdtempSync(path.join(tmpdir(), "dti-relay-"));
  execFileSync("openssl", ["req", "-x509", "-newkey", "rsa:2048", "-nodes", "-keyout", path.join(directory, "key.pem"), "-out", path.join(directory, "cert.pem"), "-days", "2", "-subj", `/CN=${targetHost}`], { stdio: "ignore" });
  const tls = { key: readFileSync(path.join(directory, "key.pem")), cert: readFileSync(path.join(directory, "cert.pem")) };
  rmSync(directory, { recursive: true, force: true });
  const log = [];
  const server = createServer(tls, (incoming, response) => {
    const origin = incoming.headers.origin;
    const allowed = origin && (/^chrome-extension:\/\/[a-p]{32}$/.test(origin) || origin === "http://localhost:3000");
    if (allowed) {
      response.setHeader("Access-Control-Allow-Origin", origin);
      response.setHeader("Access-Control-Allow-Methods", "PUT, GET, DELETE, OPTIONS");
      response.setHeader("Access-Control-Allow-Headers", incoming.headers["access-control-request-headers"] ?? "content-type, if-none-match");
      response.setHeader("Access-Control-Max-Age", "600");
    }
    response.setHeader("Vary", "Origin");
    if (incoming.method === "OPTIONS") { log.push(`OPTIONS ${incoming.url} ${origin}`); response.writeHead(allowed ? 204 : 403); response.end(); return; }
    const headers = { ...incoming.headers, host: targetHost };
    delete headers.origin;
    const outgoing = httpsRequest({ host: targetHost, port: 443, method: incoming.method, path: incoming.url, headers }, upstream => {
      log.push(`${incoming.method} ${incoming.url.split("?")[0]} → ${upstream.statusCode}`);
      response.writeHead(upstream.statusCode ?? 502, upstream.headers);
      upstream.pipe(response);
    });
    outgoing.on("error", error => { log.push(`${incoming.method} error ${error.message}`); if (!response.headersSent) response.writeHead(502); response.end(); });
    incoming.pipe(outgoing);
  });
  return new Promise(resolve => server.listen(port, "127.0.0.1", () => resolve({ server, log, port, close: () => new Promise(done => server.close(() => done())) })));
}
