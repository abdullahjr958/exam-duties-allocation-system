# Backend and Docker — Muhammad Abdullah

Owns the REST API, authentication and coordinator/staff authorization, pure allocation/eligibility rules, Prisma repositories, draft and publication services, audit history, CSV/PDF duty sheets, Socket.IO and application containers. Package: `@exam/backend`.

Follow root setup, then `npm run dev -w @exam/backend` from the repository root. This workspace's dev script loads `../.env`. `npm run build -w @exam/backend` compiles TypeScript; production entry is `dist/server.js`. Build the database package first with `npm run setup`.

Structure:

- `src/domain/allocation.ts`: greedy deterministic engine; no Express or database dependency.
- `src/repositories/data.ts`: Prisma input mapping and schema-aware serialized coordinator transactions.
- `src/services/rosters.ts`: optimistic revisions, replacement checks, publish snapshots and change calculation.
- `src/routes/`: request validation and transport only.
- `src/auth.ts`: JWT session cookie, user revalidation, CSRF origin/header checks and role middleware.
- `src/sockets.ts`: authenticated server-derived staff rooms and revision events.
- `SOCKET_DATABASE_URL`: optional direct PostgreSQL connection for shared socket delivery; required on Vercel. Its branch/database/schema must match `DATABASE_URL`; never use the pooler endpoint for LISTEN. Apply the third migration first. The browser acknowledges events; reconnects refetch durable published data.
- `src/exports.ts`: safe CSV and paginated PDF output.
- `src/app.ts`: injectable Express factory for API tests.
- `src/server.ts`: HTTP/socket startup, production frontend serving and shutdown.

All writes use `X-Requested-With: ExamDuties`. JWT cookies are HttpOnly, SameSite=Lax and secure under HTTPS production. The account is rechecked on every protected request. Passwords use bcrypt with its 72-byte input limit enforced to prevent truncation. Login errors reveal no account existence. Logs redact cookies and exclude request bodies.

The engine orders requirements by start, room and stable ID; staff by allocated minutes, duty count and staff code. Eligibility applies full availability, active status, time overlap, max duties and optional hours cap. Back-to-back intervals are valid. Vacancies preserve exclusion counts; manual edits use the same rule function.

Published drafts are not edited in place: use Revise Latest or regenerate. Input changes stale the current draft; regenerate or start a revision to revalidate. A revision requires a reason. Publishing with vacancies requires confirmation. All snapshot/audit writes commit together; socket notification runs after commit. Socket failures never make a committed publication appear to have failed.

Run `npm test -- backend/tests` for rules, validation, exports and HTTP boundaries. Run `npm run test:integration` for full PostgreSQL scenarios. The root API contract is the shared frontend/backend interface. Docker build context is the repository root, using this folder's `Dockerfile`.
