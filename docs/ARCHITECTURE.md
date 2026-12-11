# Subtrack architecture

## Client-side application

Subtrack is a React and Vite SPA built with strict TypeScript. React Router uses browser history for five pages and an application-level not-found route. The Vercel configuration serves the static `dist/` build with a rewrite to `index.html` for nested routes. Its install and build commands use Corepack to select the pnpm release pinned in `package.json`.

Guest powers all five routes. Phase 13 adds an isolated Connected data adapter under `src/infrastructure/supabase/`. It can initialize a client on demand and is exercised with synthetic local identities. The Guest routes load from the existing Zustand store and work without either Supabase environment variable. [Database foundation](DATABASE.md)

Settings and Vite read the application version from `package.json`. Vite writes it to the `application-version` HTML metadata. The development build uses `1.1.0-dev.0` and the persisted snapshot still uses schema version 1.

Tailwind CSS v4 uses the Vite integration. shadcn/ui supplies local Radix-based primitives with CSS variables, and Lucide React supplies icons. Vitest, jsdom, and React Testing Library cover domain and application behavior.

## Application shell and appearance

The root route renders `AppShell` and its nested outlet. Route metadata supplies the browser title. The desktop sidebar can collapse to an icon rail and the tablet layout uses this rail automatically. The shell renders the fixed mobile navigation below 700 px. Both layouts read the same five route definitions. The application bundles its Inter font locally.

`ThemeProvider` owns Light, Dark, and System. Its controls write `subtrack:theme`, the document head applies the initial theme, and React follows operating-system changes in System mode. Sidebar collapse uses `subtrack:sidebar-collapsed`. The domain snapshot contains currency preferences. Domain initialization, replacement, and reset leave the appearance keys untouched.

The storage notice reads the browser domain store when the shell opens. It renders when data needs attention and subscribes to persistence status. All five routes read or update the same domain store.

## Module boundaries

| Location                                   | Responsibility                                                                               |
| ------------------------------------------ | -------------------------------------------------------------------------------------------- |
| `src/app/`                                 | Routes, shell, appearance controls, and storage status                                       |
| `src/components/` and `src/components/ui/` | Shared and shadcn/ui primitives                                                              |
| `src/features/`                            | Overview, Analytics, subscription management, Calendar, and Settings                         |
| `src/domain/`                              | Zod schemas, currency and category defaults, and pure billing, money, and spending functions |
| `src/state/`                               | Zustand store, browser instance, and selectors                                               |
| `src/storage/`                             | Versioned LocalStorage adapter, exact JSON number validation, and write coordination         |
| `src/lib/` and `src/styles/`               | Shared utilities and appearance styles                                                       |

## Domain records and validation

| Model                     | Fields and behavior                                                                                                                                                                              |
| ------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `Subscription`            | `id`, `name`, `amountMinor`, `currency`, `billingFrequency`, `firstBillingDate`, `categoryId`, `status`, `createdAt`, `updatedAt`, optional `paymentMethod`, `websiteUrl`, `notes`, and `color`. |
| `SubscriptionCreateInput` | Writable subscription fields. Status defaults to `active`. The store generates UUID and timestamps.                                                                                              |
| `SubscriptionUpdateInput` | A partial update to writable fields. Set optional metadata to `null` to remove it. A currency change across different fraction digits requires a new minor-unit amount.                          |
| `Category`                | A slug ID, name, six-digit hex color, and supported local icon identifier. The ten built-in categories range from Entertainment through Other.                                                   |
| `ApplicationSettings`     | Base currency, default `IDR`, and a mapping of source currencies to positive decimal rate strings.                                                                                               |
| `DomainSnapshot`          | `schemaVersion: 1`, subscriptions, categories, and application settings.                                                                                                                         |

Zod Mini validates inputs, stored JSON, and replacements. The snapshot rejects duplicate IDs and category references outside the snapshot. Subscription UUIDs are canonicalized to lowercase. The store prefers `crypto.randomUUID()` with a secure random-byte fallback. Timestamps accept ISO offsets and at most millisecond precision. Generated timestamps use UTC ISO strings, and updates preserve `createdAt` and keep `updatedAt` nondecreasing.

## Subscription management

The subscriptions route reads the current snapshot and derives rows for the local date. Search matches service names, category names, and payment method labels without regard to case. Status, category, and billing frequency filters combine with search. Reset clears search and filters and restores the default next-billing sort. No-date rows follow dated rows. Cost sorts compare exact monthly rates in the base currency. Comparable active records come first, then active records missing a rate, then inactive records. Within each group, ties use service name and ID.

Create and edit share a Sheet with component-local draft state. The price input converts plain decimal text directly to a safe minor-unit integer using the selected currency's precision. Changing currency keeps the displayed major-unit text for review and requires valid precision for the new currency. The form uses the domain schemas for field errors and calls store actions for accepted changes. Edits preserve the ID, creation date, and original billing anchor unless the first date changes. The billing preview and details reuse domain normalization, original-currency formatting, and next-occurrence calculation.

Active records can be paused or cancelled, paused records can be reactivated or cancelled, and cancelled records can be reactivated. Cancellation and deletion require confirmation. Cancellation keeps the record and omits it from projections. Deletion removes the record. Both operate on the local snapshot. Accepted session-only changes receive distinct feedback, and store rejections preserve the form. The shell notice explains whether leaving or reloading the page can lose pending changes.

Names are trimmed and accept 1–120 characters. Category names use 1–60, payment method labels 1–80, notes up to 1000, and optional URLs up to 2048 characters. Allow HTTP and HTTPS URLs with a host. Reject embedded URL credentials and recognizable full card numbers in text fields or decoded URLs. Use payment method labels only. The snapshot supports up to 2000 subscriptions and 100 categories. Rate strings support up to 12 integer and 12 fractional digits. Billing dates must be valid Gregorian dates in years 0001 through 9999. Stored numeric amounts must represent exact non-negative safe integers before JavaScript number conversion.

## State and persistence

A vanilla Zustand store owns an immutable snapshot and exposes validated actions. Add, edit, delete, and status changes update source records. Actions report whether a change was accepted and whether it reached LocalStorage. Selectors derive amounts from the current snapshot. Temporary UI state, next billing dates, and computed analytics stay out of the snapshot.

`subtrack:data` stores a single versioned JSON document. A missing key initializes defaults with an empty subscription list. Startup validates stored data. Malformed JSON, invalid records, and unsupported versions retain their original bytes. An accepted change can remain usable in the session if a write fails. The status reports unsaved changes, and a retry can persist them after storage recovers if the expected data still matches. When the original value could not be read, a retry can only save to an empty key.

A conflicting write preserves the newer browser snapshot and the pending session state. Web Locks serialize compare-and-write when available. Without locks, the comparison catches previously completed writes, and simultaneous cross-tab writes remain best effort. Reload is explicit and updates session state after a successful read.

The store supports a JSON-ready snapshot copy, validated replacement, access to the original invalid value for recovery, retry, and explicit domain reset. Replacement accepts an object or JSON text and preserves exact minor-unit validation before parsing rounded numbers. Replacement and reset can repair a known invalid snapshot if its bytes still match. A read failure cannot authorize an overwrite of an unknown nonempty value. Settings exposes backup and recovery operations while the shell displays persistence status.

## Billing dates and recurrence

Billing dates are `YYYY-MM-DD` calendar labels. Date-fns uses a fixed-zone calendar for arithmetic so local time-zone transitions do not change those labels. Queries take an explicit reference date. Weekly recurrence advances seven calendar days. Monthly, quarterly, and yearly recurrence selects months at offsets of 1, 3, or 12 months from the original anchor and clamps the day only for that month. January 31 returns to the 31st where possible, and February 29 returns in leap years. Reactivation preserves the anchor. Editing the first date explicitly starts a new schedule.

Only active records generate projected occurrences, starting on or after their first billing date. General ranges are inclusive on both ends and accept up to 3660 calendar days. Upcoming windows run from today through day 6 or day 29, inclusive. Occurrences are sorted by date, then subscription ID. A successor outside the supported dates is unavailable.

## Money, conversion, and spending

Prices use non-negative safe integers in currency-specific minor units. IDR uses two decimal places in storage and display, so IDR 59,900.00 is stored as 5,990,000. USD, EUR, GBP, SGD, AUD, and MYR also use two decimals. JPY uses zero. Currency formatting uses `Intl.NumberFormat` and preserves exact digits, including totals above the safe integer range.

Calculations use `BigInt` integer ratios. Rates express how many major units of the selected base equal one major unit of the source currency. An illustrative USD rate of `16000` under base IDR means USD 1 = IDR 16,000. Conversion accounts for both currencies' fraction digits and uses identity for the base. Changing the base clears the previous rates. Ratios remain exact through conversion and summation. Each output is rounded once, half up to a whole minor unit. Only the safe integer prices and rate strings go into JSON.

The annual run-rate uses 52 weekly, 12 monthly, 4 quarterly, or 1 yearly payment. Monthly normalization divides the exact annual rate by 12. Future active subscriptions contribute to this estimate. Scheduled totals sum actual occurrences in the selected period. A calendar year can contain 53 weekly occurrences even though normalization uses 52. Neither result represents recorded transactions.

Reports include active count, monthly and annual run-rates, upcoming payment instances and totals, category and frequency summaries, and exact-cost ranking with ID tie breaks. Missing rates return structured native amounts and mark target totals incomplete. The target is a partial subtotal when some conversions succeeded, `null` when all need rates, and zero for an empty selection.

## Overview and analytics

Both routes derive reports from the active subscription snapshot. Overview shows monthly normalized and annual projected spending, active count, and the complete seven-day scheduled total. Its upcoming list switches between the inclusive 7- and 30-day windows. The count and total cover the full window, including rows that require expanding the list. Its Add action uses the subscription management Sheet and store mutation.

Analytics shows scheduled spending over 3, 6, or 12 calendar months, with six selected initially. The first month runs from today through its last day. Subsequent months include their full date ranges. The billing engine generates occurrences from the original schedules, and each month aggregates its own occurrences. Reports and the subscription list share a billing-day clock that refreshes at local midnight and when the browser returns to the foreground.

Category and frequency costs use exact conversion and summation before rounding. The recurring report allocates the rounded overall total to groups using largest fractional remainders, with deterministic group order for ties. This keeps group totals aligned with the headline figure. Shares are rounded independently from exact converted costs, so the displayed percentages can differ slightly from 100%. Where rates are missing, shares use only the known converted subtotal. Unavailable source costs remain visible in their native currencies. Scheduled months round independently, and individual ranked costs are rounded for display after exact comparison.

Insights use current data. They describe upcoming occurrence counts, incomplete coverage, and the largest category, highest normalized subscription cost, or peak month when the comparison has sufficient data and a distinct result. Charts are lazy-loaded. Donut geometry uses the proportions before rounding, while amount labels and tooltips use domain-formatted values. The legend and data table remain usable if the chart fails to load. Period controls are local UI state.

## Calendar and Settings

The calendar groups the existing recurrence engine's occurrences by local date. A displayed month uses its full inclusive date range. Past months reconstruct schedules from current records and statuses. The upcoming agenda uses the 30-day inclusive window and displays up to six entries. A day can open the same subscription details Sheet used in Subscriptions. Calendar navigation stays in view state and never updates billing anchors.

Schema version 1 accepts the optional `settings.weekStart` field with values `sunday` and `monday`. Older version 1 snapshots without the field use Sunday. Changing the base currency clears rates tied to the previous target. When rates exist, Settings requires confirmation before making this change. Subscription prices and currencies remain in their original units. Manual rates are exact positive decimal strings that express one source unit in the base currency.

Settings exports `subtrack-backup-YYYY-MM-DD.json` locally. A backup contains the domain schema version, subscriptions, categories, and settings. The 40 MiB import limit allows for a full 2,000-record snapshot with escaped text. Files are read as UTF-8, validated with the existing strict schemas, and checked for exact minor-unit values and reserved object keys. Selecting a file creates a preview. Explicit confirmation performs a complete replacement. Invalid or cancelled imports leave the snapshot untouched.

If a replacement or reset cannot write to storage, the results remain in the current session and the saved copy is preserved. A confirmed recovery can retry against the same bytes. A concurrent change keeps its durable copy. Settings can export the current snapshot, download readable invalid bytes as unvalidated text, reload saved data, or retry a safe write. A reset requires the exact phrase `RESET` and only updates the domain entry. Theme, sidebar preferences, and unrelated browser storage are outside that entry.

## Privacy boundaries

Guest requires no account and sends no subscription records externally. Connected requires explicit authentication, uses account-owned storage, and requires separate consent before transferring Guest records. Account-bound memory must be cleared when the account or mode changes. Phase 14 owns session integration and account deletion. Phase 15 owns import consent and orchestration.

Guest subscription data and rates remain in the browser. LocalStorage is unencrypted and scoped to the browser origin and profile. Guest routes use local assets, manual rates, and local financial calculations. Phase 13's database tools and API tests run separately from the Guest application.
