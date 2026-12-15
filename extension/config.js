// Generated configuration. The shipped build targets the production site and the project's own
// storage bucket host only; `node scripts/build-local.mjs` writes a localhost variant into .local/.
export const CONFIG = {
  SITE_ORIGIN: "https://describethisimage.com",
  // Exact R2 bucket endpoint the website's signed upload tickets point at. Uploads need a host
  // permission for this one host (requested on demand) because the bucket's CORS rules do not
  // list the extension origin; with the permission Chrome skips the CORS preflight.
  STORAGE_ORIGIN: "https://a62e889995897548ce54349d872bcc96.r2.cloudflarestorage.com",
  EXTENSION_LABEL: "Chrome extension",
};
export const SITE_HOST_PATTERNS = [`${CONFIG.SITE_ORIGIN}/*`];
export const STORAGE_HOST_PATTERNS = [`${CONFIG.STORAGE_ORIGIN}/*`];
