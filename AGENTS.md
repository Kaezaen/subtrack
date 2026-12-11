# Subtrack project instructions

Subtrack is a privacy-first subscription manager and personal portfolio application. Keep it simple and useful. Read the [PRD](docs/PRD.md), [architecture](docs/ARCHITECTURE.md), [design direction](docs/DESIGN.md), and [roadmap](docs/ROADMAP.md) before working on a milestone.

## Architecture and engineering

- Build a client-side SPA with React, Vite, and strict TypeScript. Organize code by feature and keep pure business logic separate from UI components.
- Keep Guest mode account-free and backed by browser `localStorage`. Guest routes and business logic work without cloud configuration.
- Connected mode requires an explicit sign-in, account-owned storage, and separate consent before uploading Guest records. Phase 13 authorizes local Supabase development and synthetic tests. Hosted resources, deployment, and uploads require separate owner approval.
- Prefer readable, maintainable code. Avoid premature abstraction, unnecessary dependencies, and explicit `any` unless justified.
- Validate untrusted input with Zod. Handle relevant empty, loading, and error states.
- Use accessible semantic HTML, keyboard-operable controls, and visible focus. Respect `prefers-reduced-motion`.

## Privacy

- Keep Guest subscription data in the browser unless the user explicitly exports it or later confirms an import to their Connected account. Connected records belong to the authenticated account. Never add analytics, telemetry, or tracking assets.
- Never hardcode secrets or credentials. Never store financial credentials or full card numbers.
- Prefer locally hosted fonts and icons.

## Skills

- Use `frontend-design` for visual direction and `ui-ux-pro-max` when design research is needed.
- Use `shadcn` for UI components and `vercel-react-best-practices` for React quality.
- Use `tdd` for critical domain logic and `webapp-testing` for browser verification.
- Use `emil-design-eng` for interaction refinement and `impeccable` for design polishing.
- Use `diagnosing-bugs` for root cause analysis and `code-review` before completing major milestones.
- Use security skills when the project scope justifies them. Choose one primary workflow and avoid overlapping skills.

## Workflow

- Respect the current milestone scope and update related documentation when decisions change.
- Verify implementation before claiming completion. Report the commands you ran and their actual results.
- Leave unrelated user files and global configuration alone. Push or deploy only with explicit approval.
- Communicate with the project owner in Indonesian. Use English for code, documentation, UI text, file names, and Conventional Commit messages.

## Commands

| Task          | Command             |
| ------------- | ------------------- |
| Install       | `pnpm install`      |
| Develop       | `pnpm dev`          |
| Format        | `pnpm format`       |
| Check format  | `pnpm format:check` |
| Lint          | `pnpm lint`         |
| Check types   | `pnpm typecheck`    |
| Test          | `pnpm test`         |
| Watch tests   | `pnpm test:watch`   |
| Build         | `pnpm build`        |
| Preview build | `pnpm preview`      |
