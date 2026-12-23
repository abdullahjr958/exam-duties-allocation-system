# Hashir Bin Nasar · Frontend module

React 18, TypeScript, Vite, Tailwind CSS, React Router, TanStack Query, React Hook Form, Zod, Socket.IO client, and Lucide icons. This is the working browser application for the shared Exam Duties Allocation System.

## Run from the repository root

```sh
npm ci
npm run dev
```

Use the browser origin configured by `APP_ORIGIN` (normally `http://localhost:5173`). The API must run on port 3001, with a migrated database and an explicitly seeded coordinator account. See the root README for database and seed steps. There are no hard-coded login credentials or frontend secrets. The frontend does not connect to Neon directly.

Frontend-only commands, also from the root:

```sh
npm run dev -w @exam/frontend
npm run typecheck -w @exam/frontend
npm run build -w @exam/frontend
npm test -- frontend/tests
npx eslint frontend
```

On Windows PowerShell, use `npm.cmd` and `npx.cmd` if script execution policy blocks the `.ps1` shims. Production output is `frontend/dist`; the backend serves it in production. Vite development proxies `/api` and `/socket.io` to the API, including WebSocket upgrades. Preview alone is a static preview and does not provide the API proxy.

## Responsibilities and interfaces

| Area | Implementation |
| --- | --- |
| Login and role routing | `src/auth.tsx`, `src/App.tsx`, `src/pages/LoginPage.tsx` |
| HTTP requests and query invalidation | `src/api.ts` |
| Staff, login provisioning, availability and limits | `src/pages/StaffPage.tsx` |
| Rooms and exam room requirements | `src/pages/RoomsPage.tsx`, `src/pages/ExamsPage.tsx` |
| Generation, replacement, vacancies and publication | `src/pages/DraftPage.tsx` |
| Latest roster, history, revisions and staff duties | `src/pages/PublishedPage.tsx` |
| Grouping, filters, totals, CSV/PDF links | `src/components/RosterView.tsx`, `src/lib.ts` |
| Publication audit and workload charts | `src/components/AuditLog.tsx`, `src/components/WorkloadSummary.tsx` |
| Live updates and reconnect refetch | `src/components/LiveUpdates.tsx` |

The binding request/response interface is [`../docs/api-contract.md`](../docs/api-contract.md). The module owns local TypeScript representations in `src/types.ts`. Every JSON response is unwrapped from `{ data }`. API errors preserve status, stable code and safe field/eligibility messages. HTTP errors and connection problems remain visible and retryable.

Cookie authentication uses `credentials: include`. Writes include `X-Requested-With: ExamDuties`. No JWT is stored in localStorage or sessionStorage. Login/logout clears cached user-scoped data. Staff are routed to My Duties and never request coordinator master data or audit entries. Server authorization remains the enforcement boundary.

All institution-facing inputs and displayed times use `Asia/Karachi`. A datetime-local value such as `2027-01-05T09:00` is sent as `2027-01-05T09:00:00+05:00`, independent of the browser’s timezone. Blank availability means unavailable. Blank optional hours means `null`, while an explicit zero remains zero.

CSV and PDF use authenticated server attachment endpoints with `staffId`, `date`, and `roomName` filters. The coordinator vacancy filter uses `staffId=vacant`. Text search is screen-only, stated beside downloads when active. Printing prints the current filtered screen. Historical downloads point to the selected immutable version. Socket events invalidate authorized publication queries; reconnect also refetches. Notifications can be dismissed.

## Tests and handoff

Tests under `tests/` use the root Vitest runner, with per-file jsdom for UI tests. They cover login errors, numeric caps, availability conversion, invalid exams, room updates, draft replacement, confirmed publication with revision reason, explicit vacancy changes, stale drafts, role navigation, audit/export links, grouping/filter totals, API cookies/CSRF, and live publication/reconnect behavior. External HTTP and socket boundaries are faked; the application components, forms, routing, query cache, and timezone helpers are real.

Read [INTERFACE-GUIDE.md](INTERFACE-GUIDE.md) for user workflows, the shared [verification record](../docs/VERIFICATION.md) and [known limitations](../docs/KNOWN-LIMITATIONS.md). Private implementation notes are excluded from Git.

Contribute inside this member-owned folder. Coordinate public API changes with the backend member and update the shared contract before integration. Root lockfile changes belong to the shared integration workflow; do not add a nested lockfile or Git repository.
