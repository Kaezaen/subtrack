# Subtrack product requirements

**Know what you pay. Control what you spend.**

Subtrack is a simple, privacy-first web app for managing recurring subscriptions. It is a personal portfolio project intended for daily use by students, developers, freelancers, digital subscription users, and anyone tracking personal recurring expenses.

## Goals

- Show what recurring commitments cost at a glance.
- Make the next billing date and upcoming payment schedule easy to find.
- Keep setup and daily maintenance straightforward, with user-controlled data portability.

## MVP scope and functional requirements

| Page              | Requirements                                                                                                                                                                                                                             |
| ----------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Dashboard**     | Show normalized monthly spending, projected annual spending, the active subscription count, payments in the next 7 and 30 days, spending by category, and a subscription overview.                                                       |
| **Subscriptions** | Create, view, edit, delete, pause, cancel, and reactivate records. Search by service name, category, or payment method. Sort by name, next billing date, recency, or normalized cost. Filter by status, category, and billing frequency. |
| **Calendar**      | Browse a monthly billing calendar, inspect scheduled occurrences for a selected date, and open subscription details.                                                                                                                     |
| **Analytics**     | Show recurring estimates, scheduled monthly projections for 3, 6, or 12 months, spending by category, billing frequency counts and costs, normalized expense rankings, and rule-based insights.                                          |
| **Settings**      | Choose a base currency, with IDR as the default. Set conversion rates manually, select light, dark, or system theme, export or restore JSON data, and reset data with confirmation.                                                      |

A subscription records service name, price, currency, billing frequency, first billing date, calculated next billing date, category, payment method label, and status. Website URL and notes are optional. Frequencies are weekly, monthly, quarterly, and yearly. Statuses are active, paused, and cancelled. Use built-in categories with an `Other` option.

## Non-goals

Backend services, authentication, external databases, cross-device sync, external analytics or telemetry, paid APIs, automatic currency rate feeds, bank integration, payment processing, and transaction tracking are outside the MVP.

## Business rules

- Include only active subscriptions in spending projections and scheduled occurrences. Retain paused and cancelled records. Reactivation reuses the original billing anchor and finds the next occurrence on or after today.
- Subscription status and deletion apply to the local record. Manage provider billing directly with the provider. In cost sorts, active records with missing conversion rates follow comparable active records, with inactive records last.
- Calculate the annual run rate using 52, 12, 4, and 1 payments for weekly, monthly, quarterly, and yearly billing respectively. Divide the exact annual result by 12 for normalized monthly spending. Use consistent calculations across the Dashboard and Analytics.
- Label estimates and scheduled occurrences explicitly. The selected calendar month uses its own occurrence count. A date in the schedule does not represent a recorded payment.
- Scheduled projections start today and run through the end of the selected number of calendar months, counting the current month as the first. Label the first month as partial when it starts after day one.
- Use local calendar dates and preserve the original billing-day anchor. In shorter months, use the last valid day. Restore the anchor in later months where it exists, including February 29 in leap years. Include today in upcoming windows and exclude the date exactly 7 or 30 days ahead, respectively.
- Validate monetary values against currency-specific precision and calculate them exactly before display rounding. A rate is the value of one unit of the source currency in the selected base currency. Keep unconverted amounts visible by currency, and mark totals as partial when rates are missing. Use an explicit missing-rate state when no amount can be converted.
- Validate imports before confirming a full replacement. Invalid or cancelled imports preserve the saved snapshot. Reset requires confirmation.
- Calendar uses a Sunday or Monday week start, with Sunday as the default. Past schedules are reconstructed from the current records and statuses.
- Backups contain the schema version, subscriptions, categories, and domain settings. Restore accepts up to 40 MiB and replaces the snapshot. Reset restores default categories and domain settings. Appearance and sidebar preferences are stored separately.
- Store payment method labels only. Financial credentials and full card numbers are prohibited. Data stays in the browser unless the user exports it.

## MVP acceptance criteria

- A user can manage subscriptions and preferences on desktop and mobile with a keyboard or pointer. Reload restores saved records and settings.
- The Dashboard, Calendar, and Analytics agree on their shared data and clearly label estimates and scheduled payments. Tests cover every billing frequency, month-end behavior, leap years, local dates, and status changes.
- Amounts are exact through normalization and conversion. Missing-rate states are visible wherever they affect totals or comparisons.
- Export and restore round-trip successfully. Invalid versions, duplicate IDs, invalid dates, cancelled changes, and failed writes preserve the previous snapshot.
- All routes support direct entry. The production build is static, and network inspection shows that the app keeps subscription data local.
