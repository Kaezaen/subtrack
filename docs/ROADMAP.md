# Subtrack development roadmap

Phases 04–10 organize the remaining MVP work into proposed delivery milestones.

| Phase | Milestone                                 | Status    | Tasks and acceptance criteria                                                                                                                                                           |
| ----- | ----------------------------------------- | --------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 01    | Product and technical planning            | Completed | Approve the MVP scope, privacy boundaries, technical architecture, and billing and currency rules.                                                                                      |
| 02    | Project scaffolding and development setup | Completed | Establish the SPA, placeholder routes, documentation, dependency lockfile, tests, CI, and static hosting configuration. Verify local formatting, lint, types, tests, build, and routes. |
| 03    | Design system and application shell       | Completed | Implement brand and tokens, persistent themes, responsive navigation, and consistent placeholders. Verify accessibility, device widths, tests, and build.                               |
| 04    | Subscription domain, billing, and money   | Planned   | Define schemas and pure rules. Tests cover every frequency, date anchors, leap years, exact money, and missing exchange rates.                                                          |
| 05    | State and browser persistence             | Planned   | Implement Zustand and versioned storage. Verify reload, validation, migration, write failures, and edits from multiple tabs.                                                            |
| 06    | Subscription management                   | Planned   | Deliver CRUD, search, sorting, filters, and status changes with accessible forms and deletion confirmation.                                                                             |
| 07    | Dashboard and billing calendar            | Planned   | Show normalized projections, active count, 7- and 30-day schedules, and occurrence details based on shared domain calculations.                                                         |
| 08    | Spending analytics                        | Planned   | Deliver category and frequency distributions and a normalized-cost ranking with accessible summaries and visible missing-rate states.                                                   |
| 09    | Settings and data portability             | Planned   | Deliver currency and theme settings, round-trip JSON export and validated import, and confirmed reset.                                                                                  |
| 10    | Quality and release readiness             | Planned   | Verify MVP scenarios, accessibility, privacy, and static routing. Complete the production build and release documentation. Push or deploy only with explicit approval.                  |
