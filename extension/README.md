# Describe This Image — Chrome extension (V1, Manifest V3)

Loads unpacked from this folder (`chrome://extensions` → Developer mode → Load unpacked). The
extension ID is pinned by the public `key` in `manifest.json`: `hdihappfehblojnnenpbeieniclbkjag`.
The production build talks only to `https://describethisimage.com`; the site origin is an
*optional* host permission requested when the user connects an account.

| Path | Role |
| --- | --- |
| `background.js` | Service worker: context menus, per-tab selection mailbox, tab isolation, authorization code hand-over (`externally_connectable`). |
| `sidepanel.*` | Side panel UI (Chinese/English): single image and page-images (batch) modes, all states. |
| `content/pick.js` | Point-and-click picker injected on demand (hover outline, click, Esc). |
| `lib/injected.js` | Functions serialized into the page by `chrome.scripting.executeScript`: scan and image read. |
| `lib/scan.js`, `lib/csv.js`, `lib/plan.js`, `lib/queue.js` | Pure logic with unit tests in `tests/`. |
| `lib/api.js` | Bearer-token API client with single-flight refresh and failure classification. |
| `scripts/build-local.mjs` | Writes a localhost build to `.local/` for development and the harness. |
| `scripts/pack.mjs` | Copies the loadable folder and writes a ZIP (dev files and secrets are refused). |
| `e2e/` | Playwright harness: `node extension/e2e/run.mjs` (offline provider stubs) or `REAL_PROVIDERS=1`. |

Server side (same repository): `src/lib/extension/`, `src/app/api/extension/`, `src/app/(private)/extension/authorize/`,
migration `010_extension_grants.sql`, env `CHROME_EXTENSION_IDS`. The R2 bucket CORS must list
`chrome-extension://hdihappfehblojnnenpbeieniclbkjag` for `PUT`.

Checks: `pnpm test:extension` (unit), `pnpm test`, `pnpm test:billing`, `pnpm lint`, `pnpm build`.
