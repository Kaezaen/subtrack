# <img src="public/favicon.svg" width="32" height="32" alt="" /> Subtrack

**Know what you pay. Control what you spend.**

Subtrack is a browser-based subscription manager for tracking recurring costs, seeing what bills next, and planning future spending. It keeps subscription records in the current browser profile and gives you control of backups through JSON export and restore.

## Live demo

[Open the production demo](https://subtrack-blue-theta.vercel.app/) to use Subtrack v1.0.0. See the [v1.0.0 release page](https://github.com/Kaezaen/subtrack/releases/tag/v1.0.0) for publication status and the verified commit.

## Screenshots

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/assets/overview-desktop-dark.webp" />
  <img src="docs/assets/overview-desktop-light.webp" alt="Subtrack Overview with recurring spending, upcoming payments, and a category breakdown" />
</picture>

[Overview in dark mode](docs/assets/overview-desktop-dark.webp) · [Overview on mobile](docs/assets/overview-mobile.webp)

| Manage                                                          | Review spending                                                   | Plan and configure                                    |
| --------------------------------------------------------------- | ----------------------------------------------------------------- | ----------------------------------------------------- |
| [Subscriptions](docs/assets/subscriptions-desktop.webp)         | [Analytics](docs/assets/analytics-desktop.webp)                   | [Billing calendar](docs/assets/calendar-desktop.webp) |
| [Add a subscription](docs/assets/add-subscription-desktop.webp) | [Overview in light mode](docs/assets/overview-desktop-light.webp) | [Settings](docs/assets/settings-desktop.webp)         |

These screenshots show the published v1.0.0 build with synthetic subscriptions in an isolated browser context. The development branch contains the [Soft Native Finance redesign](docs/DESIGN.md) for v1.1.0.

## Features

| Page              | What you can do                                                                                                                                            |
| ----------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Overview**      | Review monthly and annual estimates, active subscriptions, spending by category, and payments due in the next 7 or 30 days.                                |
| **Subscriptions** | Add, edit, pause, cancel, reactivate, and delete local records. Search and combine filters, sort by date or cost, and preview the next bill before saving. |
| **Calendar**      | Browse billing dates by month, inspect multiple payments on one day, and view the upcoming agenda.                                                         |
| **Analytics**     | Explore 3-, 6-, or 12-month scheduled projections, compare categories and billing frequencies, and rank active costs.                                      |
| **Settings**      | Set the base currency, enter exchange rates manually, choose the calendar week start and theme, export or restore backups, and manage local data.          |

Weekly, monthly, quarterly, and yearly schedules keep their original billing day where possible, including month-end and leap-year cases. Reports distinguish recurring estimates from scheduled payments and mark totals affected by missing rates. Providers handle actual billing and subscription changes.

## Stack and architecture

The static single-page app uses React, React Router, Vite, and TypeScript. Tailwind CSS, shadcn/ui, Radix UI, Lucide, Recharts, and self-hosted Inter make up the development interface. Zustand manages the local snapshot, Zod Mini validates records and backups, and date-fns supports calendar arithmetic. Billing and currency calculations use pure domain functions.

| Directory                                                 | Responsibility                                             |
| --------------------------------------------------------- | ---------------------------------------------------------- |
| <code>src/app/</code>                                     | Routes, navigation, and appearance                         |
| <code>src/features/</code>                                | Overview, subscriptions, calendar, analytics, and settings |
| <code>src/domain/</code>                                  | Schemas, billing, money, and spending calculations         |
| <code>src/state/</code> and <code>src/storage/</code>     | Domain state, validation, and browser persistence          |
| <code>src/components/</code> and <code>src/styles/</code> | Shared interface components and design tokens              |
| <code>tests/</code> and <code>.github/workflows/</code>   | Tests and CI                                               |
| <code>docs/</code> and <code>public/</code>               | Project documentation and static app assets                |

## Local development

Use Node.js 22.19.0 or a newer supported 22.x release, and pnpm 11.11.0. The package manifest pins pnpm for Corepack.

```sh
git clone https://github.com/Kaezaen/subtrack.git
cd subtrack
pnpm install --frozen-lockfile
pnpm dev
```

Open [http://localhost:5173](http://localhost:5173), or use the address printed by Vite.

| Command                                                   | Purpose                                                    |
| --------------------------------------------------------- | ---------------------------------------------------------- |
| <code>pnpm dev</code>                                     | Start the development server                               |
| <code>pnpm format</code> / <code>pnpm format:check</code> | Format files or check formatting                           |
| <code>pnpm lint</code>                                    | Run ESLint                                                 |
| <code>pnpm typecheck</code>                               | Check TypeScript                                           |
| <code>pnpm test</code> / <code>pnpm test:watch</code>     | Run tests once or in watch mode                            |
| <code>pnpm build</code>                                   | Check types and build static files into <code>dist/</code> |
| <code>pnpm preview</code>                                 | Serve the production build locally                         |

## Testing

Guest development requires only Node.js and pnpm. To work on the optional Connected foundation, start Docker Desktop and run `pnpm db:start`. The [local database guide](docs/DATABASE.md) covers migrations, tests, generated types, and reset. The five application routes use Guest storage.

Vitest and React Testing Library cover billing recurrence, exact money, persistence and recovery, and user workflows. GitHub Actions installs from the frozen lockfile and runs formatting, lint, type checks, tests, and build. The [QA report](docs/QA.md) records local and cross-browser evidence, production checks, and verification limits.

## Privacy and storage

- Subscription data and JSON backups are unencrypted. Keep backups private and use labels such as “Personal card” for payment methods.
- Storage is scoped to the browser profile and site origin. Clearing site data can remove saved records. Use a backup to move data between profiles or devices.
- Import accepts versioned UTF-8 JSON up to **40 MiB**. Preview validates the file, and confirmation replaces the domain dataset. Theme and sidebar preferences are stored separately.
- The application uses manual exchange rates and local assets. Hosting providers may maintain request logs.
- Where Web Locks are unavailable, simultaneous writes between tabs use best-effort conflict protection.

## Deployment

Build and preview the static site with <code>pnpm build</code> and <code>pnpm preview</code>. For an approved Vercel release, import this repository, select Node.js 22.x and the Vite preset, and set <code>main</code> as the production branch. The repository configuration uses Corepack with the pinned pnpm release for frozen-lockfile installation and <code>pnpm build</code>, serves <code>dist/</code>, and rewrites SPA routes to <code>index.html</code>. The app requires zero secret environment variables or backend functions.

Confirm the hosted site serves all five routes directly and on refresh. Check local assets, response headers, and the actual URL before publishing the demo link or release notes. [Vite on Vercel](https://vercel.com/docs/frameworks/frontend/vite)

## Documentation

- [Product requirements](docs/PRD.md)
- [Architecture](docs/ARCHITECTURE.md)
- [Connected database foundation](docs/DATABASE.md)
- [Design system](docs/DESIGN.md)
- [Quality assurance](docs/QA.md)
- [Roadmap](docs/ROADMAP.md)
- [Changelog](CHANGELOG.md)
- [v1.0.0 release notes](docs/RELEASE-NOTES-v1.0.0.md)

## License

Subtrack is licensed under the [MIT License](LICENSE). The development build includes Inter under the [SIL Open Font License 1.1](public/licenses/inter-OFL.txt). The published v1.0.0 uses [Geist](public/licenses/geist-OFL.txt).
