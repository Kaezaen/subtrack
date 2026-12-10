# Subtrack v1.0.0 — Initial Release

**Know what you pay. Control what you spend.**

Subtrack is a browser-based subscription manager for seeing recurring costs, tracking upcoming bills, and planning spending. It brings subscription records, reporting, and a billing calendar together in one workspace.

## Features

- Track subscriptions on weekly, monthly, quarterly, and yearly schedules. Search, filter, sort, and change the status of local records.
- See monthly and annual estimates, upcoming payments, and category totals. Explore calendar dates and 3-, 6-, or 12-month spending projections.
- Choose a base currency, enter exchange rates manually, and see when a missing rate affects a total or comparison.
- Use a responsive interface with light, dark, and system themes.
- Export a JSON backup or preview a validated import of up to 40 MiB before replacing the local dataset. Use Settings to recover accessible storage data or reset the domain.

## Engineering and quality

The static React and TypeScript app derives billing dates from the original schedule and uses exact minor-unit arithmetic with rounding at the output boundary. Versioned schemas validate backups and browser data. Accessible controls, focus restoration, and reduced-motion behavior are covered by local verification.

Phase 09 recorded 181 passing tests, 210 cross-browser layout checks, 3,616 deterministic recurrence cases, 160 independent monetary scenarios, and 60 schedule reconciliations. It resolved issues with next billing dates after midnight, keyboard focus after data recovery, and overflow when text was enlarged. Phase 10C passed the backup-recovery focus regression in 20 independent runs and verified the production security headers. [QA report](https://github.com/Kaezaen/subtrack/blob/main/docs/QA.md)

## Privacy and limitations

Subscription data stays in the current browser profile and origin. LocalStorage and exported JSON files are unencrypted. Clearing site data can remove records. Moving records between profiles or devices requires a manual JSON backup and restore. Cloud synchronization and in-app payment processing are outside the release scope. Exchange rates are entered manually, and subscription providers handle payments. Concurrent writes use best-effort protection when Web Locks are unavailable. [Privacy architecture](https://github.com/Kaezaen/subtrack/blob/main/docs/ARCHITECTURE.md)

Phase 09 browser verification covered Edge Chromium, Firefox, and Playwright WebKit. Physical iOS Safari, screen-reader sessions, and native browser zoom remain pending. Lighthouse and Semgrep were unavailable for Phase 09. Phase 10C verified the deployed v1.0.0 build in Edge Chromium, including backup recovery, mobile layouts, and production response headers. CSP enforcement remains deferred while inline theme and style compatibility is evaluated. [Production verification](https://github.com/Kaezaen/subtrack/blob/main/docs/QA.md#phase-10c-release-remediation)

## Run locally

Use Node.js 22.19.0 or a newer supported 22.x release and pnpm 11.11.0.

```sh
git clone https://github.com/Kaezaen/subtrack.git
cd subtrack
pnpm install --frozen-lockfile
pnpm dev
```

Open the local address printed by Vite. Add a subscription from Overview or Subscriptions, then open Settings to configure rates and export an initial backup.

## Live demo

[Open the production demo](https://subtrack-blue-theta.vercel.app/). The verified live build is v1.0.0. [Changelog](https://github.com/Kaezaen/subtrack/blob/main/CHANGELOG.md)
