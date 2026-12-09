# Subtrack architecture

## Client-side application

Subtrack is a React and Vite SPA built with strict TypeScript. React Router uses browser history for five pages and an application-level not-found route. Vercel serves the static build with a rewrite to `index.html` for nested routes. Its install and build commands use Corepack to select the pnpm release pinned in `package.json`.

Tailwind CSS v4 uses the Vite integration. shadcn/ui supplies locally generated Radix-based primitives with CSS variables, and Lucide React supplies icons. Vitest, jsdom, React Testing Library, and jest-dom verify the scaffold. ESLint and Prettier run independently.

## Module boundaries

`src/app/` owns the routes and shell. `src/components/ui/` holds shared primitives, `src/lib/` holds small shared helpers, and `src/styles/` holds application CSS. As functionality is implemented, page code moves into `src/features/`, pure rules into `src/domain/`, Zustand into `src/state/`, and persistence into `src/storage/`.

## Proposed data models

| Type                 | Fields and constraints                                                                                                                                           |
| -------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `Subscription`       | `id`, `serviceName`, `price`, `frequency`, `firstBillingDate`, `category`, `paymentMethodLabel`, `status`, `websiteUrl?`, `notes?`.                              |
| `Money`              | `currency` is a supported currency code. `amountMinor` is a canonical non-negative integer string using that currency's minor unit.                              |
| `BillingFrequency`   | `weekly`, `monthly`, `quarterly`, `yearly`.                                                                                                                      |
| `SubscriptionStatus` | `active`, `paused`, `cancelled`. New records default to `active`.                                                                                                |
| `LocalDate`          | Valid calendar date encoded as `YYYY-MM-DD`. `firstBillingDate` is the recurrence anchor.                                                                        |
| `BillingOccurrence`  | Derived `subscriptionId`, `date`, and `price`. `nextBillingDate` is a derived read-only field.                                                                   |
| `Settings`           | `baseCurrency` (default `IDR`), `theme` (default `system`), and `exchangeRates` (a partial mapping from source currency codes to positive decimal rate strings). |
| `AppSnapshot`        | `schemaVersion: 1`, `subscriptions`, and `settings`. This is the initial storage and JSON backup shape.                                                          |

Zod schemas validate forms, stored snapshots, and imported files. Validate dates as real calendar dates, reject duplicate IDs, and constrain optional URLs to HTTP or HTTPS without embedded credentials. Payment methods are labels. Form and import validation reject recognizable full card numbers.

## State and persistence

Zustand will hold the validated snapshot and explicit mutation actions. Keep form drafts, filters, and the selected calendar month local to their UI. Selectors call pure domain functions for dates and totals. Persist source records and preferences.

Use one `localStorage` key, `subtrack:data`. Validate data while loading, migrate known older schemas when needed, and surface invalid data or unsupported versions with a recovery path. Confirm each write before publishing the saved state. Keep the previous snapshot and form draft if storage is unavailable or full. Use the `storage` event to refresh other tabs and Web Locks to serialize writes. Check for stale edits before replacing stored data.

Export a versioned JSON snapshot on request. Validate an import in full, preview the number of records, and replace the snapshot in one write after confirmation. Reset affects only Subtrack data and restores the default preferences.

## Billing calculations

Represent each due date as a local calendar day throughout the domain. Use date-fns helpers for calendar arithmetic and avoid UTC serialization or elapsed-hour math for recurrence. Advance weekly by seven days. For monthly, quarterly, and yearly recurrence, calculate the target month at a 1-, 3-, or 12-month interval from the original anchor and clamp the billing day to that month's last day. Recalculate each occurrence from the original anchor. For example, January 31 goes to February 28 or 29 and then March 31. A February 29 annual anchor returns to February 29 in leap years.

Find the first active occurrence on or after today for `nextBillingDate`. Upcoming windows use inclusive start and exclusive end. The calendar calculates scheduled occurrences for the selected month from the current active configuration. The application has no payment history.

## Currency and reporting calculations

Use currency-specific minor units for input and storage. Convert the strings into `BigInt` values for arithmetic. Parse currency rates as exact decimal ratios, accounting for the minor-unit scale of both currencies. Keep rates in base-currency units per one major unit of the source. A change to the base currency requires new rates for that base.

Annualize native prices with factors of 52, 12, 4, and 1 for weekly, monthly, quarterly, and yearly subscriptions. Use exact ratios when converting or dividing by 12 for normalized monthly spending. Round once for each displayed amount. Exclude paused and cancelled subscriptions from projections. Count actual schedule occurrences for the selected month separately. Report amounts missing a rate by native currency and identify partial totals and comparisons.

## Privacy boundaries

Keep subscription data on the device. Do not add backends, authentication, network data transport, analytics, telemetry, tracking assets, or payment processing. Assets such as icons and future fonts are served locally. The application accepts no dedicated fields for financial credentials. Browser storage is tied to the site origin and profile, and JSON export is the portability mechanism.
