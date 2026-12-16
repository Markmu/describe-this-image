# Describe This Image — Chrome extension (V1, Manifest V3)

Loads unpacked from this folder (`chrome://extensions` → Developer mode → Load unpacked). The
local unpacked/test package has the ID pinned by the public `key` in `manifest.json`:
`hdihappfehblojnnenpbeieniclbkjag`. The Chrome Web Store build (`pack --store`, no `key`) has its own
store-assigned ID, `kcgocmpfphfmpagfdndaejmppalmhhig`; see *Extension IDs and `CHROME_EXTENSION_IDS`* below.
The production build talks only to `https://describethisimage.com` and uploads to the project's
exact storage host `https://a62e889995897548ce54349d872bcc96.r2.cloudflarestorage.com`; both are
*optional* host permissions requested on demand (site: when connecting an account; storage: on the
first Generate click), so no host permission is granted at install time.

**Batch access (1.0.7).** Page-images mode (batches of up to 50) and CSV export are open to every signed-in account
with enough credits: welcome, daily, Starter or Pro. The panel no longer intercepts `estimate.canBatch`, shows no
Pro requirement and no plans prompt; the only thing that disables Generate is an insufficient balance
(`QUOTA_EXCEEDED`, nothing charged). The website's `PRO_REQUIRED` gate is retired: `usage.canBatch` is true for
any signed-in account, and a signed-out visitor is asked to sign in (`LOGIN_REQUIRED`), never to subscribe.

| Path | Role |
| --- | --- |
| `background.js` | Service worker: context menus (titles follow the chosen interface language), per-tab selection mailbox, tab isolation, authorization code hand-over (`externally_connectable`). |
| `sidepanel.*` | Side panel UI in the website's 11 interface languages (English, 简体中文, 繁體中文, Español, Français, Deutsch, 日本語, 한국어, Português, Italiano, Русский), chosen with the chip at the bottom of the panel: single image and page-images (batch) modes, all states. Every string is bundled (`lib/locales/`), nothing is fetched to render the UI. Output type and output language are site-style comboboxes (trigger + listbox in `#menu-layer`, keyboard accessible) that stay open across re-renders; the output language is a separate choice and never changes with the interface language. |
| `lib/i18n.js`, `lib/locales/*.js` | Interface languages: the 11 message tables, first-use detection from the browser UI language (zh-CN/zh-Hans→zh, zh-TW/zh-HK→zh-Hant→zh-tw, pt-BR/pt-PT→pt, exact or primary tag, else English), legacy-tolerant preference normalisation, plural forms, and the wording of failures by kind/code. |
| `lib/injected.js` | Functions serialized into the page by `chrome.scripting.executeScript`: scan, image read and the point-and-click picker (`startPicker`, hover outline, click, Esc) whose hint is passed in the chosen interface language. |
| `lib/scan.js`, `lib/csv.js`, `lib/plan.js`, `lib/queue.js`, `lib/estimate.js`, `lib/menu.js` | Pure logic with unit tests in `tests/`: `estimate.js` decides when the batch estimate is (re)requested (keyed by the count that still needs generating, so a re-render never re-asks); `menu.js` places the dropdown menus; `languages.js` `batchType()` keeps a task remembered from single-image mode (Q&A, prompt, OCR) from being sent as a batch task. |
| `lib/api.js` | Bearer-token API client with single-flight refresh and failure classification. |
| `scripts/build-local.mjs` | Writes a localhost build to `.local/` for development and the harness. |
| `scripts/pack.mjs` | Packages the loadable folder: copies it to `--out` and writes a ZIP with `--zip` (dev files and secrets are refused). `--store` builds the Chrome Web Store upload, the same package without the manifest `key`; see *Packaging* below. |
| `e2e/` | Playwright harness: `node extension/e2e/run.mjs` (offline provider stubs), `REAL_PROVIDERS=1` (real providers through a local CORS relay) or `DIRECT_UPLOAD=1` (direct upload to the real bucket under the storage host permission, no relay). `prompt-test.mjs` drives the real permission prompt, which must be accepted manually. `production-smoke.mjs` checks the live site: unattended (no login, no credits) or `--assisted`, which waits for a person to complete Google sign-in and then runs one minimal generation, one batch with CSV export, idempotent replay and logout revocation. `dropdowns.mjs` (no generation) covers the output-type/output-language dropdowns and the estimate request count, with artificial latency on the estimate endpoint. `languages.mjs` covers the interface languages: first-use detection in one fresh profile per browser language, touch, the selector (keyboard, mouse, geometry), all 11 languages switched through on the connect screen, single-image and page-images views at 380 px and 320 px, persistence and legacy preferences, state kept across a switch, error states, generation states and toasts, stability during async re-renders, and that a later output change never bounces the language. |

Server side (same repository): `src/lib/extension/`, `src/app/api/extension/`, `src/app/(private)/extension/authorize/`,
migration `010_extension_grants.sql`, env `CHROME_EXTENSION_IDS`. No bucket CORS change is needed:
the bucket's preflight for the extension origin is 403, but an actual PUT with that `Origin`
succeeds, and with the storage host permission Chrome sends no preflight (`DIRECT_UPLOAD=1`
proves it: three PUTs to the real bucket host → 200, preflight 403 before and after).
`lib/api.js` refuses any upload URL whose origin is not exactly the configured storage host.

## Packaging

Both packages come from this folder and differ only in the packaged `manifest.json`:

| Command | Use | `key` in the packaged `manifest.json` | Extension ID |
| --- | --- | --- | --- |
| `pnpm pack:extension` (`node extension/scripts/pack.mjs`) | Unpacked installs and the test ZIP (for example `Describe-This-Image-Chrome-v1.0.7.zip`) | kept | pinned: `hdihappfehblojnnenpbeieniclbkjag` |
| `pnpm pack:store` (`node extension/scripts/pack.mjs --store`) | Chrome Web Store upload (for example `Describe-This-Image-Chrome-1.0.7-store.zip`) | removed | assigned by the store: `kcgocmpfphfmpagfdndaejmppalmhhig` |

The store rejects a manifest that contains `key` ("清单文件中不得包含 key 字段"), so `--store` strips it and
nothing else: same files, version, permissions, `optional_host_permissions`, locales and code, and the same
manifest fields in the same order. The default build, `.local/` builds and this folder's `manifest.json` keep the
key, so unpacked installs keep the same ID. `--out` is wiped and `--zip` replaces the file at that path, so give a
store build its own destinations and never build it over the unpacked folder:

    pnpm pack:store --out /tmp/dti-store/extension --zip ~/Downloads/DTI-Chrome-v1/Describe-This-Image-Chrome-1.0.7-store.zip

`tests/pack.test.js` builds both packages and checks that the store ZIP is the default one with only the key
removed.

### Extension IDs and `CHROME_EXTENSION_IDS`

| Build | Extension ID |
| --- | --- |
| Local unpacked / test ZIP (`pnpm pack:extension`, `key` kept) | `hdihappfehblojnnenpbeieniclbkjag` (pinned by the key) |
| Chrome Web Store (`pnpm pack:store`, `key` removed) | `kcgocmpfphfmpagfdndaejmppalmhhig` (assigned by the store) |

The site's `CHROME_EXTENSION_IDS` is the allowlist behind `/api/extension/*` and `/extension/authorize`: a
request must come from `Origin: chrome-extension://<id>` with an ID on that comma-separated list, and there is
no built-in default. A store install presents `chrome-extension://kcgocmpfphfmpagfdndaejmppalmhhig`, so the store
ID must be on the list for store users; list the pinned ID too so unpacked local installs keep working:

    CHROME_EXTENSION_IDS="kcgocmpfphfmpagfdndaejmppalmhhig,hdihappfehblojnnenpbeieniclbkjag"

Unset or empty, every `/api/extension/*` route returns 503 `EXTENSION_NOT_CONFIGURED`: the site fails closed
and the website itself is unaffected. With the list set, an origin that is not on it gets 403
`EXTENSION_ORIGIN_REJECTED`: the pinned ID when only the store ID is listed, the store ID when only the pinned
ID is listed, and any other extension. Each grant is bound to the build that requested it, so a sign-in made
from the store build cannot be used from the unpacked one. The e2e harness (`e2e/*.mjs`) loads the unpacked
build with the key and signs in as the pinned ID: the local runs (`run.mjs`, `dropdowns.mjs`, `languages.mjs`)
start the site with `CHROME_EXTENSION_IDS` set to that ID alone, and `production-smoke.mjs` needs the pinned
ID to stay on the live site's list.

Checks: `pnpm test:extension` (unit), `pnpm test`, `pnpm test:billing`, `pnpm lint`, `pnpm build`.
