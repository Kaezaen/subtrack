# Subtrack

**Know what you pay. Control what you spend.**

Subtrack is a privacy-first subscription manager for tracking recurring expenses, seeing upcoming bills, and understanding spending. It is a personal portfolio project designed for everyday use by students, developers, freelancers, and others who manage digital subscriptions.

## Development status

All five core MVP routes passed the Phase 09 release-candidate checks. See the [QA report](docs/QA.md) for the release decision, test results, and verification limits.

The app includes a responsive shell with light, dark, and system themes, appearance settings, and subscription management at `/subscriptions`.

Overview shows recurring monthly and annual estimates, active subscriptions, and scheduled payments for the next 7 or 30 days. Analytics includes 3-, 6-, and 12-month scheduled projections, category and frequency breakdowns, normalized expense rankings, and insights from the current records. The projection starts today and marks a shortened first month. Reports preserve original values and flag totals affected by missing exchange rates.

Add, view, edit, and delete subscriptions. Search by name, category, or payment method, combine filters, and sort by name, next billing date, recency, or normalized monthly cost. Active subscriptions contribute to estimates and future billing dates. Pause, cancel, or reactivate records directly in Subtrack.

The form uses currency-specific precision and displays monthly and annual estimates in the subscription's currency. Billing dates and estimates are derived from the saved schedule. A storage notice identifies changes that are available for the current session only.

Calendar shows a monthly billing schedule, daily payment details, and a 30-day upcoming agenda. Settings controls appearance, the first day of the calendar week, the base currency, and manual exchange rates. It also provides backup, restore, storage recovery, and reset controls.

Backups are versioned, unencrypted JSON files. Restore accepts up to 40 MiB of validated JSON and replaces domain data after confirmation. Theme and sidebar preferences are stored separately and survive a restore or reset.

## Technology and architecture

Runtime foundation: React, React Router, Vite, strict TypeScript, Tailwind CSS, shadcn/ui, Lucide React, Recharts, and self-hosted Geist Variable. Tooling: pnpm, ESLint, Prettier, Vitest, React Testing Library, jest-dom, and jsdom.

The client-side SPA is organized by feature. Zod Mini validates appearance preferences and domain data. Zustand owns the domain snapshot in browser `localStorage`, and date-fns supports calendar arithmetic. Billing and spending are calculated by pure functions. Read the [architecture](docs/ARCHITECTURE.md) for persistence, supported currencies, and recovery behavior.

## Getting started

Use Node.js 22.19.0 or a newer 22.x release, and pnpm 11.11.0. CI uses Node.js 22.19.0.

```sh
pnpm install
pnpm dev
```

Open [http://localhost:5173](http://localhost:5173) or the address Vite prints if the default port is occupied.

| Command             | Purpose                            |
| ------------------- | ---------------------------------- |
| `pnpm dev`          | Start the development server       |
| `pnpm format`       | Format supported project files     |
| `pnpm format:check` | Check formatting                   |
| `pnpm lint`         | Run ESLint                         |
| `pnpm typecheck`    | Check TypeScript without emitting  |
| `pnpm test`         | Run application tests once         |
| `pnpm test:watch`   | Run Vitest in watch mode           |
| `pnpm build`        | Check types and build into `dist/` |
| `pnpm preview`      | Serve the production build locally |

## Project structure

```text
.github/workflows/  GitHub Actions verification
docs/               Requirements, architecture, design direction, and roadmap
public/             Static assets
src/app/            Application shell, routes, and appearance controls
src/components/     Shared brand and layout components
src/components/ui/  Shared shadcn/ui primitives
src/domain/         Schemas, billing, money, and spending
src/features/       Overview, Analytics, Subscriptions, Calendar, and Settings
src/lib/            Shared utility code
src/state/          Zustand store and selectors
src/storage/        Versioned browser persistence
src/styles/         Tailwind CSS, typography, and semantic tokens
tests/              Application and domain tests
```

## Privacy limitations

Subscription data is stored unencrypted in the current browser profile and site origin. Clearing site data can remove it, and separate browsers and devices hold separate copies. Use payment method labels such as `Personal Visa` and keep financial credentials out of the application.

Status changes and deletion affect the local record. Use the service provider to manage actual billing. Subscription icons are local. The app opens an optional service website only when you select its external link.

## License

The application uses the [MIT License](LICENSE). Geist is distributed under the [SIL Open Font License 1.1](public/licenses/geist-OFL.txt).
