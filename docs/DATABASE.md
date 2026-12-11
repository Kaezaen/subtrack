# Subtrack Connected database foundation

Phase 13 provides the local database and typed data access foundation. The five application routes use Guest mode. Guest requires no account and keeps subscription data in the browser unless the user exports it. A future Connected session requires explicit authentication. Transferring existing Guest data requires separate, informed consent. [Architecture](ARCHITECTURE.md) · [Phase 11 proposal](PHASE-11.md)

## Local development

Use Node.js 22.19.0 or a compatible 22.x version, pnpm 11.11.0, and a local Docker engine with Docker Compose. Run `pnpm install --frozen-lockfile` and start Docker Desktop on Windows.

| Command                         | Purpose                                                                                            |
| ------------------------------- | -------------------------------------------------------------------------------------------------- |
| `pnpm db:start`                 | Start PostgreSQL, GoTrue, PostgREST, and the local gateway. Apply pending migrations.              |
| `pnpm db:stop`                  | Stop the project services and keep the local database volume.                                      |
| `pnpm db:reset --confirm-local` | Verify the project ports and volume identity, then recreate its database and apply migrations.     |
| `pnpm db:test`                  | Run pgTAP through the official Supabase pg_prove image on the project Docker network.              |
| `pnpm db:test-api`              | Run API checks against real local Auth sessions. Provision and remove two synthetic test accounts. |
| `pnpm db:lint`                  | Run Supabase database lint on the app schemas and fail on warnings.                                |
| `pnpm db:advisors`              | Inspect local Supabase security advisor warnings and errors.                                       |
| `pnpm db:types`                 | Generate public transport types using the pinned Supabase CLI, then apply repository formatting.   |
| `pnpm db:types:check`           | Regenerate in memory and compare with the repository schema types.                                 |

The API is at `http://127.0.0.1:54321` and PostgreSQL is at `127.0.0.1:54322`. Only the gateway and database publish host ports. Auth and PostgREST share the project network. The CLI's Docker startup published wildcard listeners on the verified Windows host. The project uses explicit loopback bindings in Docker Compose and retains the Supabase CLI for migration, lint, and type generation. Google OAuth, public signups, anonymous Auth signup, Studio, Storage, Realtime, and outbound email are outside this local stack. [Compose configuration](../supabase/docker-compose.local.yml) · [Supabase local setup](https://supabase.com/docs/guides/local-development)

The wrapper generates credentials in ignored `supabase/.env.local` and a local gateway config in ignored `supabase/.temp/`. Its gateway maps local publishable and secret API keys to the appropriate development role. GoTrue and PostgREST validate user access tokens. The secret key is used only by the API test harness to provision and clean up synthetic users on this verified loopback stack. Keep both generated files private.

For a future Connected entry point, `.env.example` documents `VITE_SUPABASE_URL` and `VITE_SUPABASE_PUBLISHABLE_KEY`. Supply only the publishable key associated with the intended endpoint. Secret keys, database passwords, service credentials, and OAuth secrets belong outside all `VITE_` variables. Guest needs neither variable. The isolated client factory accepts HTTPS origins and HTTP loopback origins and reports unavailable configuration before instantiating the SDK. The Phase 13 client disables session persistence, token auto-refresh, and URL session detection. [Client factory](../src/infrastructure/supabase/client.ts)

## Relations and ownership

```mermaid
erDiagram
  AUTH_USERS ||--o| WORKSPACES : owns
  WORKSPACES ||--|| SETTINGS : configures
  WORKSPACES ||--o{ CATEGORIES : owns
  WORKSPACES ||--o{ SUBSCRIPTIONS : owns
  CATEGORIES ||--o{ SUBSCRIPTIONS : classifies
  SETTINGS ||--o{ EXCHANGE_RATES : defines_base
  WORKSPACES ||--o{ IMPORT_RECEIPTS : records
```

| Relation                           | Key and purpose                                                                                                                                                                    |
| ---------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `auth.users`                       | Supabase-managed identity. Account ownership uses its UUID.                                                                                                                        |
| `public.workspaces`                | `user_id` owns one active or deleting workspace and its dataset revision. The Auth foreign key cascades account deletion.                                                          |
| `public.settings`                  | One row per workspace. Base currency defaults to IDR. An unset week start uses the Guest default of Sunday.                                                                        |
| `public.categories`                | `(user_id, category_id)`. Initialization seeds the ten current Guest categories. Owner lock protects the bound of 100.                                                             |
| `public.subscriptions`             | `(user_id, id)` with UUID record IDs, server timestamps, and a row revision. Composite category reference enforces same-account ownership. Owner lock protects the bound of 2,000. |
| `public.exchange_rates`            | `(user_id, source_currency)` with a composite FK to the settings row and its base currency. An identity rate fails the table check.                                                |
| `subtrack_private.import_receipts` | `(user_id, request_id)`, normalized payload hash, committed revision and counts, and commit time. Stores no backup contents.                                                       |

Composite primary keys support owner lookups. Additional indexes cover the subscription category FK and the rate base-currency FK. SQL field checks cover the supported currencies, statuses, frequencies, category slugs and icons, color and text limits, and bounded HTTP(S) URLs without credentials. The database checks text lengths in UTF-16 units and uses the existing full-card-number exclusion policy for text, including decoded URLs. The adapter revalidates using the existing Zod schemas. Connected URL writes support plain ASCII hostnames, canonical dotted IPv4, and bracketed IPv6. Escaped or internationalized hostnames and legacy IPv4 spellings stay valid in Guest backups where the existing domain allows them. Phase 15 must define compatible normalization or rejection before transferring those records.

## Access and transactions

Authenticated callers have `SELECT` on the five public relations. RLS requires the verified `auth.uid()` and an active workspace, and denies anonymous Auth identities. Anonymous callers have no table access. The private schema and receipt records are outside PostgREST's exposed schemas. Tables grant no browser writes.

The nine public RPCs grant execution to `authenticated`. `read_workspace_snapshot` is a stable security-invoker query that returns one MVCC view with the owning identity, current revisions, exact subscription data, categories, and settings. `change_subscription_status` delegates as an invoker. Other mutations use a non-login writer role with no `BYPASSRLS`, narrow column grants, ownership policies, and a fixed empty `search_path`. The separate private identity helper reads verified Auth claims under the migration owner because the reserved Auth schema cannot be granted to the writer directly. It accepts no caller arguments and has no data-mutation privileges in its body. [Supabase function privileges](https://supabase.com/docs/guides/database/functions) · [Auth schema grants](https://supabase.com/kb/troubleshooting/permission-errors-when-granting-custom-roles-access-to-the-auth-schema-9e32e7)

| RPC                                                                        | Transaction and expected revision                                                                                                                                                        |
| -------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `initialize_workspace`                                                     | Idempotently create the workspace, settings, and categories. Concurrent initialization uses the unique owner key. The first revision is zero.                                            |
| `read_workspace_snapshot`                                                  | Read one consistent dataset with row revisions. A missing or deleting workspace returns `forbidden`.                                                                                     |
| `create_subscription`                                                      | Use a caller-supplied stable record ID and the expected workspace revision. Enforce the count limit and stamp the new row with the next workspace revision.                              |
| `update_subscription`, `delete_subscription`, `change_subscription_status` | Compare the expected row revision under the workspace lock. Increment the workspace revision and stamp edited rows with the new value. Reusing a deleted UUID cannot reuse its revision. |
| `update_settings`                                                          | Compare the workspace revision. Clear existing rates and change the base currency in one transaction. Retain original subscription currencies and prices.                                |
| `set_exchange_rate`, `remove_exchange_rate`                                | Compare the workspace revision before updating manual rates and incrementing the workspace revision.                                                                                     |

Mutations acquire the workspace row lock first. A stale revision produces `conflict` with the current permitted revisions. Invalid fields fail validation and leave the dataset unchanged. An ID absent from the caller's workspace yields `not_found`. The typed adapter exposes structured validation, authorization, connectivity, and conflict results. It binds the current user and access token to each request, and validates the identity echoed by a snapshot. Future Connected state should clear or disregard pending work when the account or workspace generation changes.

## Exact amounts and dates

Use `BIGINT` for minor units from 0 through `9007199254740991`. All accepted values fit the JavaScript safe-integer range. API writes and snapshots carry amounts as decimal integer strings. The adapter validates the digits and bounds before returning a domain number. Changing between zero-decimal JPY and a currency with two fractional digits requires a replacement amount.

Rates use validated plain decimal text for exact transport and storage. The check permits up to 12 integer and 12 fractional digits, requires a positive value, and rejects exponents and excess precision before any numeric conversion. One source unit equals the stored number of base currency units. Shared domain code continues to compute amounts, rates, recurrence, and totals.

Billing anchors are PostgreSQL `DATE` values with years 0001–9999. The snapshot preserves `YYYY-MM-DD`. Audit timestamps are `TIMESTAMPTZ(3)` and the snapshot emits UTC ISO timestamps. The adapter validates dates and timestamps independently. [Generated database types](../src/infrastructure/supabase/database.types.ts)

## Import and deletion contracts

Phase 15 should bind the import to the verified Auth UUID, lock the workspace, and check the expected workspace revision. Normalize and hash the bounded payload using a stable serialization. An existing receipt with the same request ID and hash returns its committed result. A reused ID with a different hash returns a conflict. Validate and apply the selected records and receipt atomically. A current receipt follows the workspace retention and cascade policy. Choose a replay window and uncertain-response recovery rules before enabling import.

The Guest backup limit is 40 MiB. A synthetic near-limit valid Guest payload measured 39,502,283 compact UTF-8 bytes with 2,000 subscriptions and 100 categories. A conservative bound is about 38.2 MiB for the compact normalized snapshot before the RPC envelope, based on up to six JSON bytes per UTF-16 unit and the domain field and row limits. Measure the actual hosted gateway, Data API, and database limits before selecting one bounded request or staged atomic upload for Phase 15.

A deleting workspace denies ordinary reads and writes. Deleting the Auth identity cascades to its workspace and owned records, including receipts. Phase 14 must supply the server-only Auth deletion operation, reauthentication, pending-state recovery, and verification that previous sessions can no longer access data. Phase 13 exposes no administrative deletion RPC.

## Migration and dependency policy

Apply `20261210000100_workspace_schema.sql` for types, tables, ownership constraints, grants, and RLS, followed by `20261210000200_workspace_rpc.sql` for snapshot and write functions. Keep both under `supabase/migrations/`. Add a new migration for subsequent schema changes and run the type-generation command against the migrated database. Synthetic data is created by tests. The reset script verifies the dedicated local Compose volume and leaves other Docker projects intact.

Supabase CLI 3.5.0 and Supabase JS 2.120.0 are pinned. The local pnpm patch adjusts only the SDK's Auth WebAuthn declarations for TypeScript 6 DOM compatibility. Auth runtime files and TypeScript checks retain their original behavior. TanStack Query is deferred until Connected server state is integrated.

## Verification on 2026-12-11

- Windows verification used Docker Desktop Engine 29.6.1, Docker Compose 5.3.0, PostgreSQL 17.12, GoTrue 2.199.0, and PostgREST 16.6. A clean `pnpm db:reset --confirm-local` applied both migrations. The Windows host confirmed both published ports listened on 127.0.0.1.
- `pnpm db:test` passed 105 assertions in three pgTAP suites. `pnpm db:test-api` passed 11 groups against two real local Auth sessions, including access isolation, denied direct writes, exact amounts and rates, CORS preflight, concurrent revisions, and post-deletion access. It removed its synthetic Auth users. Subsequent counts of Auth users and workspaces were zero.
- `pnpm db:lint` and `pnpm db:advisors` reported zero findings at the configured warning thresholds. `pnpm db:types:check` matched the generated file. Frozen-lockfile installation and both full and production-only `pnpm audit` passed with zero reported npm advisories.
- Review corrected wildcard local listeners, Docker context selection, row revision reuse, incomplete success receipts, overly permissive URL host validation, and local CORS. The narrow Auth identity helper resolved the reserved schema grant. Verified runtime calls used isolated synthetic identities.
- Guest verification used Edge Chromium and a production preview without Supabase environment variables. All 13 browser smoke groups passed, including direct route entry, reload, CRUD, financial and calendar checks, themes, and backup recovery. There were no browser errors or off-origin requests. All 12 Guest build files matched the Phase 12 baseline byte for byte. The frontend suite passed 208 tests in 18 files.
- The separate database CI job uses an ephemeral Docker engine and read-only repository permissions. Remote CI execution and hosted provider settings are outside this local verification.
