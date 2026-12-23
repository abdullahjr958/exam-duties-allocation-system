# Local verification — 23 December 2026

Environment: Windows, Node 22.19.0, npm 11.11.1, PostgreSQL 16.16. Node 24 is configured for CI and Docker.

| Check | Observed result |
| --- | --- |
| `npm run check` | Exit 0: ESLint, all workspace type checks, 46 unit/UI tests in 12 files, database/backend/frontend builds |
| `npm run test:integration` | Exit 0: 12 tests in 3 files against freshly migrated PostgreSQL schemas |
| `npm run benchmark` | 150 assignments, 0 vacancies, 159.32 ms for 50 staff / 100 exams / 150 room requirements; target 5000 ms |
| Fresh copy: `npm ci`, `npm run setup`, `npm run configure` | Exit 0; client generated and database package built without pre-existing dependencies |
| Fresh copy: `npm run check` | Exit 0: lint, typecheck, 46 tests and production builds also pass with freshly installed dependencies |
| Seed repeated twice | Coordinator and fictional demo records retained without duplicates; existing passwords preserved |
| Both Compose configurations | Parsed successfully with `config --no-env-resolution --quiet` |

Browser verification used real local PostgreSQL data, API and frontend:

- Coordinator login and logout work without a page reload.
- Generated six duty slots, reviewed a complete draft and published version 1.
- Staff login displayed only that staff member's two duties and no coordinator navigation.
- Coordinator revised an assigned slot into a visible vacancy and published version 2 with a reason and confirmation.
- The removed staff member received the live revision event; their browser refreshed automatically from two duties to one.
- Production build on a separate local port served the frontend, accepted login and preserved the session across reload.
- At a 390px mobile viewport, document width stayed 390px; navigation and staff screen remained usable.

The independent code review identified missing schedule/removal audit details and published-draft editing affordances. Both were addressed. Regression tests verify old/new slot snapshots, unchanged-staff time changes, removed room requirements and read-only published drafts. Browser verification also identified the auth cache observer issue; its login/logout regression test passes.

Database tests include SQL-level history mutation rejection, interval/cap constraints, persistence across clients, transaction rollback, staff read/export isolation and competing coordinator writes. Socket tests reject unauthenticated clients and verify staff-room isolation.

Neon connection verification (23 December 2026):

- Matched the user-provided endpoint to the selected project's `production` branch and inspected the empty database before migration. Neon reports PostgreSQL 18.7.
- Verified pooled and direct connections with encrypted TLS 1.3 sockets and authorized server certificates. SQL `pg_stat_ssl` describes the proxy's internal connection, so client socket checks were used to verify client-to-Neon TLS.
- Applied both existing migrations through the database owner's direct connection. The supplied `Master` role lacked schema creation permission; an attempted grant was rejected by automatic approval review and did not run. The role's existing table permissions suffice for application use and were preserved.
- Seeded exactly one coordinator account with a generated local password; zero staff, rooms or exam sessions. No demo or test fixtures were copied to Neon.
- Enabled node-postgres channel-binding support when `channel_binding=require` is configured and the server offers it.
- Switched the local backend preview to Neon. Database readiness, coordinator login, authenticated session retrieval and logout passed through the Vite frontend proxy using the frontend's required CSRF header.
- Re-ran `npm run check`: exit 0, including 46 unit/UI tests, lint, typechecks and production builds. Re-ran `npm run test:integration`: exit 0, 12 tests against the disposable local PostgreSQL database.
- URLs and generated credentials remain in ignored local files. No passwords, connection strings or session cookies were written into this report.

Vercel handoff preparation (23 December 2026):

- Added a private, ignored 52-step guide covering shared foundation, each member's branch/PR, dependency order, final CI and full-app Vercel/Neon deployment. The proposal, guide, process notes and generated/private files are excluded without ignoring module source. Temporary-repository `git check-ignore` verified 10 ignored paths and 11 required trackable paths; the actual project remains uninitialized in Git.
- Added `Dockerfile.vercel`, Container/Fluid configuration in Singapore and main-only Git deployment rules. Confirmed current platform documentation; Container runtime is beta. No remote repository or Vercel deployment was created.
- Cross-instance regression first failed with an in-memory adapter; it passes using the official PostgreSQL adapter. A real local listener termination then reproduced unhandled pg client errors; borrowed-client error/end cleanup fixed it, and the recovery/delivery regression now passes without unhandled errors.
- Fresh `npm run check` exit 0: lint, typechecks, 46 unit/UI tests and database/backend/frontend production builds. Fresh `npm run test:integration` exit 0: 14 integration tests in three files, including cross-instance authorization/isolation and listener recovery. Both Compose configurations parse successfully.
- Applied the third, additive attachment-table migration to the configured Neon branch. Verified three completed migration records, one coordinator account, zero staff and zero exam sessions. No test/demo data were copied to Neon.
- Compiled production server on a temporary local port passed SPA deep-link/static asset, health/readiness, Neon coordinator login/session/logout, Secure/HttpOnly cookie and authenticated WebSocket checks with shared delivery configured. This tests the Node entry used by the image, not Vercel's hosted infrastructure. Stopped that temporary server and restored the normal frontend/API preview; proxied readiness reports `ready`.
- Read-only code review findings about configuration order and borrowed connection recovery were fixed and re-reviewed. Source/guide credential scan found no database passwords, generated coordinator password or JWT secret. Docker daemon remains unavailable, so neither Dockerfile was executed here.

See [known limitations](KNOWN-LIMITATIONS.md) for dependency audit findings and the unexecuted Docker/hosted checks. GitHub Actions has been configured but has not run remotely.
