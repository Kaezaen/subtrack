# Changelog

## 1.0.0 (publication pending)

- Added subscription management with search, combined filters, sorting, price validation, lifecycle actions, and billing previews.
- Added weekly, monthly, quarterly, and yearly billing schedules with month-end and leap-year handling.
- Added an Overview for recurring estimates and upcoming payments, spending analytics with 3-, 6-, and 12-month projections, and a billing calendar with daily payment details.
- Added base currency and manual exchange rates. Reports identify partial and unavailable conversions while preserving original prices.
- Added versioned JSON export, validated import up to 40 MiB, an import preview, storage recovery, and a confirmed reset. Data persists in the current browser.
- Added a responsive interface, light, dark, and system themes, keyboard navigation, and reduced-motion support.
- Verified the release candidate and resolved stale billing dates after midnight, focus loss after storage recovery, and layout overflow at 200% text size.
- Synchronized the backup-recovery focus regression with dialog focus restoration and verified the retry workflow in production.
- Added and verified production response headers for frame protection, content type handling, referrer privacy, and unused device capabilities.
