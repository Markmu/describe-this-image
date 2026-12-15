// Mints a temporary signed website session for a throwaway test identity, the way the repo's
// browser verification does it. No authentication bypass exists in application code: this uses
// the same AUTH_SECRET and JWT encoding as a real Google sign-in would produce.
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";
const require = createRequire(import.meta.url);
const { encode } = require(require.resolve("next-auth/jwt", { paths: [fileURLToPath(new URL("../../package.json", import.meta.url))] }));

export const SESSION_COOKIE = process.env.SESSION_COOKIE_NAME ?? "authjs.session-token";

export async function mintSessionCookie(secret, userId, { name = "E2E User", email = "e2e@example.test", maxAge = 60 * 60 } = {}) {
  const token = await encode({ token: { id: userId, name, email, sub: userId.replace(/^google:/, "") }, secret, salt: SESSION_COOKIE, maxAge });
  return { name: SESSION_COOKIE, value: token, domain: "localhost", path: "/", httpOnly: true, sameSite: "Lax" };
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const cookie = await mintSessionCookie(process.env.AUTH_SECRET ?? "", process.argv[2] ?? "google:e2e-basic-manual1");
  const response = await fetch("http://localhost:3000/api/auth/session", { headers: { cookie: `${cookie.name}=${cookie.value}` } });
  console.log(response.status, await response.text());
}
