// Website API client. Every request carries the extension's own bearer token and never
// cookies; the server identifies the build by the Origin header Chrome adds for extensions.
import { CONFIG, SITE_HOST_PATTERNS, STORAGE_HOST_PATTERNS } from "../config.js";

const AUTH_KEY = "auth";
const REFRESH_MARGIN_MS = 60_000;

export class ApiError extends Error {
  constructor(message, { code, status, kind = "failed", requestId } = {}) {
    super(message);
    this.name = "ApiError";
    this.code = code;
    this.status = status;
    this.kind = kind;
    this.requestId = requestId;
  }
}

/** How the UI treats a failure: "ambiguous" means the server may have charged, so a retry must reuse the key. */
export function classifyFailure({ status = 0, code } = {}) {
  if (status === 401) return "auth";
  if (code === "EXTENSION_ORIGIN_REJECTED") return "permission";
  if (code === "PRO_REQUIRED") return "pro";
  if (code === "QUOTA_EXCEEDED") return "balance";
  if (code === "CONTENT_BLOCKED") return "blocked";
  if (code === "REQUEST_IN_PROGRESS") return "in-progress";
  if (code === "RATE_LIMITED") return "rate";
  if (code === "REQUEST_FAILED" || code === "REQUEST_ALREADY_USED") return "failed";
  if (status === 0) return "ambiguous";
  if (status >= 500) return "failed";
  return "failed";
}

const storage = () => chrome.storage.local;

export async function getAuth() {
  const data = await storage().get(AUTH_KEY);
  return data[AUTH_KEY] ?? null;
}

export async function setAuth(auth) {
  await storage().set({ [AUTH_KEY]: auth });
  return auth;
}

export async function clearAuth() {
  await storage().remove(AUTH_KEY);
}

function toApiError(data, status, requestId) {
  return new ApiError(data?.error || `Request failed (${status}).`, { code: data?.code, status, kind: classifyFailure({ status, code: data?.code }), requestId });
}

async function parse(response, requestId) {
  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw toApiError(data, response.status, requestId ?? response.headers.get("x-request-id"));
  return data;
}

function withTimeout(signal, ms) {
  const timeout = AbortSignal.timeout(ms);
  return signal ? AbortSignal.any([signal, timeout]) : timeout;
}

async function fetchJson(path, { body, method = "POST", timeout = 30_000, signal, auth }) {
  const headers = { "Content-Type": "application/json" };
  if (auth) headers.Authorization = `Bearer ${auth}`;
  let response;
  try {
    response = await fetch(`${CONFIG.SITE_ORIGIN}/api/extension${path}`, {
      method, headers, body: body === undefined ? undefined : JSON.stringify(body), credentials: "omit", cache: "no-store",
      redirect: "error", referrerPolicy: "no-referrer", signal: withTimeout(signal, timeout),
    });
  } catch (error) {
    if (signal?.aborted) throw new ApiError("Cancelled", { kind: "aborted" });
    throw new ApiError("Network request failed.", { kind: "ambiguous", code: error?.name === "TimeoutError" ? "TIMEOUT" : "NETWORK" });
  }
  return parse(response, response.headers.get("x-request-id"));
}

let refreshing = null;
async function refresh(auth, signal) {
  if (!auth?.refreshToken) { await clearAuth(); throw new ApiError("Not signed in.", { kind: "auth" }); }
  const data = await fetchJson("/token", { body: { grant_type: "refresh_token", refresh_token: auth.refreshToken }, signal });
  return setAuth({
    accessToken: data.access_token, refreshToken: data.refresh_token, expiresAt: Date.now() + data.expires_in * 1000,
    account: data.account ?? auth.account ?? null, usage: data.usage ?? null, limits: data.limits ?? null, languages: data.languages ?? null,
  });
}

/** Returns a valid access token, refreshing once when it is about to expire. */
export async function ensureAccessToken({ signal } = {}) {
  const auth = await getAuth();
  if (!auth?.accessToken) throw new ApiError("Not signed in.", { kind: "auth" });
  if (auth.expiresAt - REFRESH_MARGIN_MS > Date.now()) return auth.accessToken;
  if (!refreshing) {
    refreshing = refresh(auth, signal).finally(() => { refreshing = null; });
  }
  return (await refreshing).accessToken;
}

/** Signed request; a revoked or expired session clears the stored credentials and reports kind "auth". */
export async function api(path, body, { timeout, signal } = {}) {
  const token = await ensureAccessToken({ signal });
  try {
    return await fetchJson(path, { body, auth: token, timeout, signal });
  } catch (error) {
    if (error instanceof ApiError && error.kind === "auth") await clearAuth();
    throw error;
  }
}

export const exchangeCode = (code, signal) => fetchJson("/token", { body: { grant_type: "authorization_code", code }, signal })
  .then(async data => setAuth({
    accessToken: data.access_token, refreshToken: data.refresh_token, expiresAt: Date.now() + data.expires_in * 1000,
    account: data.account ?? null, usage: data.usage ?? null, limits: data.limits ?? null, languages: data.languages ?? null,
  }));

export async function revoke() {
  try { await api("/revoke", {}); } finally { await clearAuth(); }
}

export const session = () => api("/session", {});
export const estimate = (count, batch) => api("/estimate", { count, batch });
export const createUpload = (type, size, batch) => api("/upload", { type, size, batch });
export const describe = (payload, signal) => api("/describe", payload, { timeout: 125_000, signal });

/** The upload ticket must point at the project's exact storage host; anything else is refused. */
export function isStorageUrl(url) {
  try {
    const parsed = new URL(url);
    return parsed.origin === CONFIG.STORAGE_ORIGIN && !parsed.username && !parsed.password && !parsed.port;
  } catch { return false; }
}

export function hasStoragePermission() {
  return chrome.permissions.contains({ origins: STORAGE_HOST_PATTERNS });
}

/** Must run inside a user gesture (the Generate click). Resolves false when the user declines. */
export async function requestStoragePermission() {
  if (await hasStoragePermission()) return true;
  try { return await chrome.permissions.request({ origins: STORAGE_HOST_PATTERNS }); } catch { return false; }
}

/** PUT the file to the signed storage URL. This is the only request that leaves the website's API
 * origin. It goes to the exact storage host, which the user granted as a host permission, so the
 * browser does not apply the bucket's CORS rules. */
export async function putObject(url, headers, blob, signal) {
  if (!isStorageUrl(url)) throw new ApiError("Unexpected upload address.", { kind: "failed", code: "STORAGE_URL_REJECTED" });
  let response;
  try {
    response = await fetch(url, { method: "PUT", headers, body: blob, credentials: "omit", redirect: "error", referrerPolicy: "no-referrer", signal: withTimeout(signal, 90_000) });
  } catch (error) {
    if (signal?.aborted) throw new ApiError("Cancelled", { kind: "aborted" });
    throw new ApiError("Image upload failed.", { kind: error?.name === "TimeoutError" ? "ambiguous" : "failed", code: "IMAGE_UPLOAD_FAILED" });
  }
  await response.body?.cancel();
  if (!response.ok) throw new ApiError("Image upload failed.", { kind: "failed", code: "IMAGE_UPLOAD_FAILED", status: response.status });
}

export function hasHostPermission() {
  return chrome.permissions.contains({ origins: SITE_HOST_PATTERNS });
}

/** Must run inside a user gesture. Resolves false when the user declines. */
export async function requestHostPermission() {
  if (await hasHostPermission()) return true;
  try { return await chrome.permissions.request({ origins: SITE_HOST_PATTERNS }); } catch { return false; }
}

export function authorizeUrl(state) {
  const url = new URL("/extension/authorize", CONFIG.SITE_ORIGIN);
  url.searchParams.set("client", chrome.runtime.id);
  url.searchParams.set("state", state);
  return url.toString();
}
