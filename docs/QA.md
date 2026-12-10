# Subtrack release candidate QA

## Candidate and environment

Subtrack 0.1.0, Phase 09, verified on 2026-12-09. The local candidate starts from `951d07a` with the approved Phase 08 working changes and the Phase 09 fixes. The checks used Windows 11 x64, an AMD Ryzen 7 7435HS, Node.js 22.19.0, pnpm 11.11.0, Vite production preview on loopback, and Playwright 1.57.0. Browser contexts used isolated LocalStorage and synthetic data.

## Baseline and final checks

| Command             | Baseline                                           | Final                     |
| ------------------- | -------------------------------------------------- | ------------------------- |
| `pnpm format:check` | Passed                                             | Passed                    |
| `pnpm lint`         | Passed                                             | Passed                    |
| `pnpm typecheck`    | Passed                                             | Passed                    |
| `pnpm test`         | 178 passed, one Analytics test timed out, 16 files | 181 passed in 16 files    |
| `pnpm build`        | Passed, no build warnings                          | Passed, no build warnings |
| `git diff --check`  | Clean                                              | Clean                     |

The Analytics test passed in isolation and in the final suite with its original assertions and timeout. At Phase 09, remote CI passed all five checks for `951d07a`. Its Ubuntu job used Node.js 22.19.0, the pinned pnpm version, a frozen lockfile, read-only repository contents permission, and checkout without persisted credentials. The local candidate was verified separately. [Phase 09 GitHub Actions run](https://github.com/Kaezaen/subtrack/actions/runs/48268679483)

## Functional and financial results

- The Edge release journey verified direct routes and active navigation, sidebar persistence, mobile navigation, the not-found route, subscription CRUD and lifecycle, combined filters and sorting, form validation and billing preview, all reporting windows, month and year navigation, Today, regional preferences, manual rates, and all theme modes.
- The journey reconciled a USD 23.25 Overview 7-day total, Calendar selected date, and first Analytics projection month when all three covered the same fixture occurrences. The full Calendar month correctly used a wider range and totaled USD 26.25. After manual conversion the recurring monthly amount was USD 16.88 and the annual projection was USD 202.50. The base change preserved every original price and currency.
- The independent rational oracle checked 160 scenarios across all four normalization frequencies, active status, mixed currency precision, same-currency identity, safe integer boundaries, exact rate conversion, half-up rounding, and incomplete totals. Another 60 scenarios reconciled identical schedule windows. Missing rates remain unavailable or partial, including when a source record has zero cost.
- A separate calendar oracle checked 3,616 deterministic recurrence cases in Asia/Jakarta, America/New_York, Europe/Berlin, and Pacific/Apia. The suite included anchors at month ends and leap day, restoring the billing day, weekly repeats, inactive records, future starts, inclusive date boundaries, and calendar-year changes. It ran 15 additional local-clock checks across DST, midnight, and a historical skipped day. The generic engine rejects ranges longer than 3,660 days. A 12-month schedule for 2,000 weekly records produced 104,000 occurrences in 292 ms in a single Node measurement.
- Unit and integration checks cover empty and valid storage, malformed JSON, invalid schemas, unsupported versions, unavailable storage, read and write failures, quota failures, and failed reset. The browser exported and restored a real JSON backup, verified that preview and cancellation preserved the existing dataset, rejected seven invalid cases and a 40 MiB + 1 byte file, and restored both populated and empty snapshots. A simulated quota failure preserved the prior saved bytes and kept the restored data in the tab until retry succeeded.
- The browser verified delete cancellation, reset cancellation, exact `RESET` confirmation, and the final empty state. Reset preserved appearance and unrelated keys. A two-tab test confirmed that a stale writer preserves the newer saved record and keeps its own pending changes until the user explicitly reloads. The documented no-Web-Locks fallback remains best effort for simultaneous writes.

## Findings and remediation

| ID    | Severity | Evidence and expected behavior                                                                                                                                                                     | Resolution                                                                                                                                                                                                                                                                                                                                |
| ----- | -------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| QA-01 | Medium   | Keep Subscriptions open at 23:59 on February 29, 2028 with a monthly anchor on the 29th. Return focus at 00:01. It still showed February 29 while Overview already showed March 29.                | Subscriptions now uses the shared billing-day hook. Added an integration regression and verified rollover in all three engines. [Code](../src/features/subscriptions/subscriptions-page.tsx)                                                                                                                                              |
| QA-02 | Low      | Focus Retry saving or the direct Reload saved data button, then complete a successful recovery. As the controls disappeared, focus fell to the document body.                                      | Focus returns to Export backup if the trigger disappears and focus would otherwise be lost. Added retry and direct reload assertions. [Code](../src/features/settings/data-management.tsx)                                                                                                                                                |
| QA-03 | Medium   | At a 1280 px viewport with 200% root text, Overview reached 1306 px and Subscriptions reached 1418 px of page width. A partial-amount label and intrinsic table width caused horizontal scrolling. | Made the content track shrinkable, let partial labels wrap, and based the subscription filters and table layout on content width. All five routes fit after 200% text resizing in both themes. The browser check records the regression. [Styles](../src/styles/index.css) · [Table](../src/features/subscriptions/subscription-list.tsx) |

## Security, supply chain, and privacy

The focused defensive review covered the working diff against `951d07a` and domain and persistence changes since `8f3ffc2`. It found no confirmed security vulnerabilities. Untrusted names, notes, and labels are rendered as React text. Categories validate IDs, allowed icons, and hex colors. External service URLs require HTTP or HTTPS with a host and no embedded credentials. Service links open with `noopener noreferrer`. The validated JSON pipeline checks file size, UTF-8, strict schema, identifier uniqueness, category references, original numeric precision, and reserved object keys before replacement.

`pnpm audit` and `pnpm audit --prod` exited zero with no known vulnerabilities reported. The lockfile review found 561 integrity entries and registry-based resolutions. React, Recharts, and runtime `react-is` resolve consistently. The extra `react-is` version belongs to test formatting. shadcn's CSS is a build input. No dependency or lockfile changes were needed. Semgrep was unavailable. The application security review used source, configuration, and safe validation evidence.

Browser monitoring observed no external HTTP requests in the verified workflows. Geist loads locally. Rates are entered manually, and file backups and imports stay in the browser. Browser storage and backups are unencrypted. The app has no authentication, backend, telemetry, or remote logo service. Hosting-provider request logs and user-initiated links are outside the app's local data flow.

## Accessibility and browser coverage

The production preview passed 210 layout cases in Edge Chromium 158.0.4370.61, Firefox 144.0.2, and Playwright WebKit 26.0. All five routes rendered at 320, 375, 390, 768, 1024, 1440, and 1920 px in both themes with no page overflow or reported browser errors. Keyboard checks covered the skip link, mobile navigation, dialog validation and focus restoration, Escape, chart exploration and the data table, Calendar movement, Settings section links, and recovery. Sampled text contrast met 4.5:1 and sampled input and focus boundaries met 3:1. Reduced motion and 200% root text-size enlargement were exercised separately from the viewport matrix. [WCAG 2.2](https://www.w3.org/TR/WCAG22/)

Playwright WebKit on Windows provides engine coverage. Physical iOS Safari, screen-reader sessions, and native browser zoom were outside this run. The 200% check increases the root text size in CSS. This is a focused accessibility review and does not constitute formal certification.

## Performance and production

Performance measurements used three cold Edge browser contexts per route and dataset, without network throttling. The fixtures used zero, 100, and 500 synthetic records and included mixed frequencies and currencies, zero cost, a missing rate, maximum safe minor-unit amounts, and long names and notes. Lighthouse was unavailable. The following local browser medians vary with machine load.

| Route and dataset          | Metric                           | Baseline |    Final |
| -------------------------- | -------------------------------- | -------: | -------: |
| Overview, empty            | First contentful paint           |   276 ms |   194 ms |
| Subscriptions, 100 records | First contentful paint           |   312 ms |   284 ms |
| Subscriptions, 500 records | First contentful paint           |   648 ms |   524 ms |
| Analytics, 500 records     | Time until the chart was visible | 735.8 ms | 648.8 ms |

All 15 final route and dataset combinations rendered successfully. The chart module loaded only when Overview or Analytics needed to render a chart. The 500-record Subscriptions route rendered all rows in the measured browser.

| Asset                 | Baseline kB | Final kB | Baseline gzip kB | Final gzip kB |
| --------------------- | ----------: | -------: | ---------------: | ------------: |
| Main JavaScript       |      488.59 |   489.09 |           151.84 |        151.98 |
| Lazy chart JavaScript |      441.70 |   441.70 |           125.14 |        125.14 |
| CSS                   |       62.83 |    64.53 |            12.03 |         12.32 |
| Geist Latin WOFF2     |       29.40 |    29.40 |                — |             — |

The Vite build emitted static `dist/` assets with a local font and SVG favicon. Corepack resolved pnpm 11.11.0. The preview served direct route entry and refresh, document titles, app metadata, favicon, and bundled assets. In Phase 09, the Vercel configuration used the Vite preset and SPA rewrite, with `dist/` as the framework default. There are no repository backend functions or required secret variables. The repository defines no custom CSP. Hosted headers and deployment were outside Phase 09 verification. [Vite on Vercel](https://vercel.com/docs/frameworks/frontend/vite) · [Static configuration](https://vercel.com/docs/project-configuration/vercel-json)

## Release decision

**GO.** The candidate passed the local release gate, including the financial, persistence, browser, and build checks. The three confirmed functional or accessibility findings are resolved. The remote CI result applies to the earlier commit. Phase 10 needs owner approval and verification of the eventual release commit and hosted environment. Local JSON measurements, browser screenshots, and verification scripts are under the ignored `test-results/phase-09/` directory.

## Phase 10A follow-up

Remote CI on `6fd226a` failed the backup recovery test at the final focus assertion. The test started Retry saving while focus restoration from the preceding restore dialog was still pending. The release preparation waits for the file chooser to regain focus before exercising retry and retains the assertion that retry returns focus to Export backup. Remote CI for the eventual v1.0.0 commit is pending. [Phase 10A baseline GitHub Actions run](https://github.com/Kaezaen/subtrack/actions/runs/48332327651)

The v1.0.0 candidate passed the local format, lint, type, test, and build checks, with 181 tests passing in 16 files. The production preview rendered and refreshed all five routes with version 1.0.0. The Vercel configuration now declares `dist/` explicitly, and `main` is the intended production branch.

Phase 10A verified assets in the local production preview. Hosted checks were pending at that stage. A future Content Security Policy needs to account for the inline theme bootstrap and chart styles and be exercised on the deployed site.

## Phase 10B production verification

The production demo was verified on 2026-12-09 in Edge Chromium 158.0.4370.61, using isolated storage and synthetic subscriptions. Settings showed v0.1.0. GitHub recorded a successful Vercel deployment at 15:36 UTC for commit `6fd226a2b708bf46d5cf5ca4c0ae46117b0a719c`. A clean build of that commit matched the served HTML and all nine checked assets byte for byte, including JavaScript, CSS, Geist, and the favicon. [Production demo](https://subtrack-blue-theta.vercel.app/) · [Vercel deployment](https://vercel.com/muhammad-aditya-pratamas-projects-495abdb5/subtrack/E1xKLKcDejpnu7a6sw26fiMkR2Nx)

- Direct entry and refresh worked on all five routes. Titles, description metadata, favicon, local fonts, and active navigation were verified. The deployed v0.1.0 HTML has no application-version metadata. Settings reports the live version.
- Light, dark, and system themes persisted after refresh. Subscription creation, details, editing, and deletion passed. The browser retained data after reload.
- The fixture yielded IDR 270,000.00 monthly and IDR 3,240,000.00 annually. The seven-day Overview, the Analytics projection through February month-end, and the selected calendar day all covered the same payments and totaled IDR 372,000.00. The full February calendar totaled IDR 420,000.00. The monthly record anchored on January 31 billed on February 29 and returned to March 31.
- JSON export, preview without mutation, import cancellation, confirmed import, and malformed JSON rejection passed. The imported records survived reload.
- All 20 route and viewport combinations fit at 320, 390, 768, and 1440 px. Mobile navigation worked. The smoke test recorded no page errors, failed HTTP responses, external requests, or network writes.
- The HTML response served HSTS with `max-age=63072000; includeSubDomains; preload` and a revalidating cache policy. The sampled response omitted Content Security Policy, Referrer Policy, X-Content-Type-Options, X-Frame-Options, and Permissions Policy. Application, script, CSS, icon, and font content types were correct.

**v1.0.0 release gate blocked.** The deployed commit's GitHub Actions run failed the backup-recovery focus assertion. The locally prepared v1.0.0 candidate still needs a release commit with green CI and verification of that commit in production. The v1.0.0 publication date, tag, and GitHub Release are pending. Evidence is available locally under the ignored `test-results/phase-10b/` directory. [Deployed commit CI](https://github.com/Kaezaen/subtrack/actions/runs/48332327651)

## Phase 10C release remediation

At the start of Phase 10C, production and `origin/main` were still on v0.1.0 commit `6fd226a2b708bf46d5cf5ca4c0ae46117b0a719c`. An annotated `v1.0.0` tag existed both locally and on origin and pointed to that commit. The repository had no GitHub Release. The tag required a separate owner decision before publication. [Original tag target](https://github.com/Kaezaen/subtrack/commit/6fd226a2b708bf46d5cf5ca4c0ae46117b0a719c)

The failed CI run expected **Export backup** to have focus after retry and found **Choose backup** focused. The test could initiate retry as soon as React displayed the restore result. Radix schedules focus restoration after dialog unmount and the application defers focusing the file input to the next animation frame. The test now observes the file input regaining focus before clicking retry. It still checks the saved snapshot, removal of obsolete recovery controls, and final focus on **Export backup**. A browser run with an isolated quota failure passed this interaction. [Previous failed CI run](https://github.com/Kaezaen/subtrack/actions/runs/48332327651)

- The targeted backup-recovery test passed 20 of 20 independent Vitest processes.
- The local format, lint, type, test, build, and diff checks passed. The full suite passed 181 tests in 16 files.
- The local production build reported v1.0.0 in Settings and HTML metadata. All five routes supported direct entry and refresh. The local preview passed theme persistence, financial and calendar checks, CRUD and lifecycle changes, backup preview and cancellation, restore after reload, raw recovery and retry, and 20 route and viewport combinations.

Vercel configures `X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`, `Referrer-Policy: no-referrer`, and `Permissions-Policy: camera=(), microphone=(), geolocation=()`. Subtrack has no embedded deployment requirement and uses none of those three device capabilities. The local preview and all five production routes served these headers during the browser checks. Production also served provider-managed HSTS with `max-age=63072000; includeSubDomains; preload`. A local self-only CSP experiment blocked the inline theme bootstrap and reported an inline style violation. CSP enforcement is deferred until the exact bootstrap can be allowed and dynamic styles, local fonts and SVG, and Blob downloads are verified under the same policy. There is no CSP report-only policy or reporting endpoint.

### Verified remediation deployment

On 2026-12-10 (Asia/Jakarta), GitHub Actions completed the `CI` workflow with a successful `verify` job for `e7f95357cc81c5dc23b85ab8d894c87ce6501769`. Frozen-lockfile installation, `pnpm format:check`, `pnpm lint`, `pnpm typecheck`, `pnpm test`, and `pnpm build` each passed. Vercel reported success for that SHA. The production alias served HTML and nine assets that matched the local build byte for byte, including the favicon and the local Geist font. Settings and HTML metadata both reported v1.0.0. [GitHub Actions run](https://github.com/Kaezaen/subtrack/actions/runs/48462486142) · [Vercel deployment](https://vercel.com/muhammad-aditya-pratamas-projects-495abdb5/subtrack/F7qwBu3Tvwn2KYRRvywkKRNXLMkA) · [Production alias](https://subtrack-blue-theta.vercel.app/)

- All 11 smoke-test groups passed in Edge Chromium 158.0.4370.61 with isolated storage and synthetic records. All five routes passed direct entry, refresh, and layout at 320, 390, 768, and 1440 px (20 checks). Mobile navigation, theme persistence, CRUD, pause and reactivation, and LocalStorage persistence passed.
- The fixture produced IDR 270,000.00 monthly and IDR 3,240,000.00 annually. The comparable Overview, Analytics, and Calendar payment windows reconciled at IDR 372,000.00. Calendar checks included multiple payments, leap day, and restoration of a January 31 billing anchor on March 31.
- Backup download, non-mutating import preview, cancellation, confirmed restoration, and invalid JSON rejection passed. Recovery from an isolated simulated quota failure preserved raw data, restored chooser focus, and focused **Export backup** after a successful retry.
- The smoke test recorded zero browser errors, failed HTTP responses, off-origin requests, or network writes. Physical iOS Safari and screen readers were outside this production smoke run. The Phase 09 browser matrix remains documented above.

**Phase 10C decision: conditional go.** The remediation build passed the technical gate. At the close of Phase 10C the existing `v1.0.0` tag still pointed to the failed v0.1.0 baseline, and publication awaited owner approval. Phase 10D tracks the final commit, CI, production deployment, and publication date in the release record. [Main branch CI runs](https://github.com/Kaezaen/subtrack/actions/workflows/ci.yml?query=branch%3Amain) · [v1.0.0 release record](https://github.com/Kaezaen/subtrack/releases/tag/v1.0.0)

## Phase 12 visual redesign

The candidate is `1.1.0-dev.0` on `develop/v1.1.0`, compared with published `v1.0.0` at `3d0c5e91656100bbda3081fdec44d551e9c66469`. Verification on 2026-12-10 used Windows, Node.js 22.19.0, pnpm 11.11.0, Vite 8.4.1, and isolated Playwright contexts. The fixture uses 10 December 2026 in Asia/Jakarta for the approval screenshots and a separate deterministic leap-day dataset for the functional journey.

### Regression and compatibility

- The v1.0.0 baseline passed formatting, lint, type checking, build, diff checking, and 181 tests in 16 files. The first parallel run timed out in one Analytics integration case, which passed during the sequential baseline run. The redesigned suite passed 184 tests in 16 files, including the exact quota-failure recovery focus test in a separate run.
- The browser journey exercised all five routes and refresh, theme persistence, create, edit, delete, lifecycle, combined filters, sort, billing preview, base-currency changes, manual rates, backup, import, recovery, reset, and reload. Its expected recurring totals were IDR 270,000.00 monthly and IDR 3,240,000.00 annually. The matching February 29 scheduled amounts across Overview, Analytics, and Calendar were IDR 372,000.00. Calendar also verified restoration of a January 31 billing anchor on March 31.
- A separate 10-record v1 snapshot kept every subscription ID, amount, currency, billing anchor, category, and preference through route visits. JSON export and restore reproduced the original snapshot after reload. Changing the default currency preserved the subscription records. The schema remains at version 1 and the domain, state, and storage modules are unchanged.
- QA-01 passed midnight rollover on Overview and Subscriptions in Asia/Jakarta and America/New_York across three engines. QA-02 passed chooser and export focus restoration after quota failure. QA-03 covers page-level reflow at 200% CSS root text size.

### Remediation and evidence

The review corrected overflow in long headings and action labels at 200% text, inaccessible footer actions following a long subscription detail heading, hidden focus on dialog headings, focus lost during responsive navigation changes, and stale feedback when cancelling a deferred backup review. The Analytics chart identifies partial start, missing-rate subtotals, unavailable amounts, and true zero independently. The form adjusts to changes in the visible viewport and keeps footer actions accessible in the simulated keyboard geometry check.

The ignored `test-results/phase-12/` directory holds the visual gallery, baseline and candidate captures, and browser check results. It includes all five routes at 1440 × 1000 and 390 × 844 in each theme, filled Add and Edit examples, subscription details, first-use states, and errors. [Reference differences](DESIGN.md#reference-differences)

### Browser, accessibility, and privacy

| Engine                      | Standard layout cases | Cases at 200% root text |
| --------------------------- | --------------------: | ----------------------: |
| Edge Chromium 158.0.4370.61 |                    70 |                      20 |
| Firefox 144.0.2             |                    70 |                      20 |
| Playwright WebKit 26.0      |                    70 |                      20 |

The standard matrix covers 320, 375, 390, 768, 1024, 1440, and 1920 px. The text-size matrix covers 320 and 1280 px. Both use all five routes in light and dark modes. The matrices passed with zero page-level horizontal overflow, browser errors, failed requests, or off-origin requests. At 390 × 844 in Edge, the first payment was visible at y=505, the calendar grid started at y=182, and chart content started at y=247. The mobile navigation began at y=779.

Keyboard and pointer checks covered the five destinations, route and dialog focus, Escape, hidden tabs during a dialog, reduced motion, and responsive focus restoration. The preference of the installed WebKit port skips links on Tab. Its skip link was focused programmatically and activated with Enter. All 28 sampled token pairs met their text or non-text targets. The checks used browser emulation, with no physical iOS Safari, native keyboard, safe-area hardware, assistive technology session, or formal WCAG certification.

### Build and artifact sizes

| Asset                 | v1.0.0 bytes | Candidate bytes |
| --------------------- | -----------: | --------------: |
| Main JavaScript       |      489,090 |         493,669 |
| Lazy chart JavaScript |      441,705 |         419,883 |
| CSS                   |       65,074 |          69,045 |
| Latin font            |       29,400 |          48,368 |

The larger local font is the Inter variable subset. The main bundle and CSS grow slightly. The chart bundle is smaller and stays lazy. The Overview category strip uses CSS so that visiting Overview with populated data leaves the chart bundle unloaded.

The median first contentful paint over three fresh Edge contexts per route fixture was 484 → 228 ms on Overview with 10 subscriptions, 468 → 232 ms on Analytics with 10, 520 → 316 ms on Subscriptions with 100, and 1,400 → 600 ms on Subscriptions with 500. The 500-record list also passed search. These are local preview measurements, with normal run-to-run variability.

The final local gate runs `pnpm format:check`, `pnpm lint`, `pnpm typecheck`, `pnpm test`, `pnpm build`, and `git diff --check`. The lockfile was separately verified with `pnpm install --frozen-lockfile --offline --lockfile-only`.

**Phase 12 decision.** The development build is ready for owner visual review. Phase 13 requires explicit approval and the confirmed storage contract in the roadmap.
