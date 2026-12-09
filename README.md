# Subtrack

**Know what you pay. Control what you spend.**

Subtrack is a privacy-first subscription manager for tracking recurring expenses, seeing upcoming bills, and understanding spending. It is a personal portfolio project designed for everyday use by students, developers, freelancers, and others who manage digital subscriptions.

## Development status

Phase 02 is complete. The scaffold includes an application shell, placeholder pages for Dashboard, Subscriptions, Calendar, Analytics, and Settings, a local development workflow, smoke tests, and configuration for GitHub Actions and static Vercel hosting.

### Planned features

- Create, search, filter, sort, and manage recurring subscriptions.
- View estimated monthly and annual spending, including category breakdowns.
- Browse a billing calendar and see payments coming up in the next 7 and 30 days.
- Configure currency conversion rates and light, dark, or system appearance.
- Export a JSON backup, restore validated data, and reset local data after confirmation.

## Technology and architecture

Runtime foundation: React, React Router, Vite, strict TypeScript, Tailwind CSS, shadcn/ui, and Lucide React. Tooling: pnpm, ESLint, Prettier, Vitest, React Testing Library, jest-dom, and jsdom.

The client-side SPA is organized by feature. Planned feature dependencies include Zustand, Zod, date-fns, Recharts, and Motion. Pure domain functions will handle billing and spending. Browser `localStorage` will hold a validated, versioned data snapshot.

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
| `pnpm test`         | Run smoke tests once               |
| `pnpm test:watch`   | Run Vitest in watch mode           |
| `pnpm build`        | Check types and build into `dist/` |
| `pnpm preview`      | Serve the production build locally |

## Project structure

```text
.github/workflows/  GitHub Actions verification
docs/               Requirements, architecture, design direction, and roadmap
public/             Static assets
src/app/            Application shell, routes, and temporary pages
src/components/ui/  Shared shadcn/ui primitives
src/lib/            Shared utility code
src/styles/         Tailwind CSS and provisional theme variables
tests/              Test setup and application smoke tests
```

Feature directories will be added as their implementation starts.

## Privacy limitations

Future subscription data will be specific to the browser profile and site origin. Clearing site data can remove it, and separate browsers and devices will hold separate copies. JSON backups should be stored somewhere private. Use payment method labels such as `Personal Visa` and keep financial credentials out of the application.

## License

[MIT](LICENSE)
