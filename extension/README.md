# Describe This Image — Chrome extension (V1, Manifest V3)

Loads unpacked from this folder (`chrome://extensions` → Developer mode → Load unpacked). The
extension ID is pinned by the public `key` in `manifest.json`: `hdihappfehblojnnenpbeieniclbkjag`.
The production build talks only to `https://describethisimage.com` and uploads to the project's
exact storage host `https://a62e889995897548ce54349d872bcc96.r2.cloudflarestorage.com`; both are
*optional* host permissions requested on demand (site: when connecting an account; storage: on the
first Generate click), so no host permission is granted at install time.

| Path | Role |
| --- | --- |
| `background.js` | Service worker: context menus (titles follow the chosen interface language), per-tab selection mailbox, tab isolation, authorization code hand-over (`externally_connectable`). |
| `sidepanel.*` | Side panel UI in the website's 11 interface languages (English, 简体中文, 繁體中文, Español, Français, Deutsch, 日本語, 한국어, Português, Italiano, Русский), chosen with the chip at the bottom of the panel: single image and page-images (batch) modes, all states. Every string is bundled (`lib/locales/`), nothing is fetched to render the UI. Output type and output language are site-style comboboxes (trigger + listbox in `#menu-layer`, keyboard accessible) that stay open across re-renders; the output language is a separate choice and never changes with the interface language. |
| `lib/i18n.js`, `lib/locales/*.js` | Interface languages: the 11 message tables, first-use detection from the browser UI language (zh-CN/zh-Hans→zh, zh-TW/zh-HK→zh-Hant→zh-tw, pt-BR/pt-PT→pt, exact or primary tag, else English), legacy-tolerant preference normalisation, plural forms, and the wording of failures by kind/code. |
| `lib/injected.js` | Functions serialized into the page by `chrome.scripting.executeScript`: scan, image read and the point-and-click picker (`startPicker`, hover outline, click, Esc) whose hint is passed in the chosen interface language. |
| `lib/scan.js`, `lib/csv.js`, `lib/plan.js`, `lib/queue.js`, `lib/estimate.js`, `lib/menu.js` | Pure logic with unit tests in `tests/`: `estimate.js` decides when the batch estimate is (re)requested (keyed by the count that still needs generating, so a re-render never re-asks); `menu.js` places the dropdown menus; `languages.js` `batchType()` keeps a task remembered from single-image mode (Q&A, prompt, OCR) from being sent as a batch task. |
| `lib/api.js` | Bearer-token API client with single-flight refresh and failure classification. |
| `scripts/build-local.mjs` | Writes a localhost build to `.local/` for development and the harness. |
| `scripts/pack.mjs` | Copies the loadable folder and writes a ZIP (dev files and secrets are refused). |
| `e2e/` | Playwright harness: `node extension/e2e/run.mjs` (offline provider stubs), `REAL_PROVIDERS=1` (real providers through a local CORS relay) or `DIRECT_UPLOAD=1` (direct upload to the real bucket under the storage host permission, no relay). `prompt-test.mjs` drives the real permission prompt, which must be accepted manually. `production-smoke.mjs` checks the live site: unattended (no login, no credits) or `--assisted`, which waits for a person to complete Google sign-in and then runs one minimal generation, Pro gating or one batch with CSV, idempotent replay and logout revocation. `dropdowns.mjs` (no generation) covers the output-type/output-language dropdowns and the estimate request count, with artificial latency on the estimate endpoint. `languages.mjs` covers the interface languages: first-use detection in one fresh profile per browser language, touch, the selector (keyboard, mouse, geometry), all 11 languages switched through on the connect screen, single-image and page-images views at 380 px and 320 px, persistence and legacy preferences, state kept across a switch, error states, generation states and toasts, stability during async re-renders, and that a later output change never bounces the language. |

Server side (same repository): `src/lib/extension/`, `src/app/api/extension/`, `src/app/(private)/extension/authorize/`,
migration `010_extension_grants.sql`, env `CHROME_EXTENSION_IDS`. No bucket CORS change is needed:
the bucket's preflight for the extension origin is 403, but an actual PUT with that `Origin`
succeeds, and with the storage host permission Chrome sends no preflight (`DIRECT_UPLOAD=1`
proves it: three PUTs to the real bucket host → 200, preflight 403 before and after).
`lib/api.js` refuses any upload URL whose origin is not exactly the configured storage host.

Checks: `pnpm test:extension` (unit), `pnpm test`, `pnpm test:billing`, `pnpm lint`, `pnpm build`.
