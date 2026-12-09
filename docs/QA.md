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

The Analytics test passed in isolation and in the final suite with its original assertions and timeout. The workflow's most recent remote CI run passed all five checks for `951d07a`. Its Ubuntu job used Node.js 22.19.0, the pinned pnpm version, a frozen lockfile, read-only repository contents permission, and checkout without persisted credentials. The local candidate was verified separately. [GitHub Actions run](https://github.com/Kaezaen/subtrack/actions/runs/48268679483)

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

The Vite build emitted static `dist/` assets with a local font and SVG favicon. Corepack resolved pnpm 11.11.0. The preview served direct route entry and refresh, document titles, app metadata, favicon, and bundled assets. The Vercel configuration uses the Vite preset and SPA rewrite, with `dist/` as the framework default. There are no repository backend functions or required secret variables. The repository defines no custom CSP. Hosted headers and the actual deployment remain unverified. [Vite on Vercel](https://vercel.com/docs/frameworks/frontend/vite) · [Static configuration](https://vercel.com/docs/project-configuration/vercel-json)

## Release decision

**GO.** The candidate passed the local release gate, including the financial, persistence, browser, and build checks. The three confirmed functional or accessibility findings are resolved. The remote CI result applies to the earlier commit. Phase 10 needs owner approval and verification of the eventual release commit and hosted environment. Local JSON measurements, browser screenshots, and verification scripts are under the ignored `test-results/phase-09/` directory.
