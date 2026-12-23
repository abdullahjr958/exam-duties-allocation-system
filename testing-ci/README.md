# Testing and CI — Ahmad Ali Mian

Owns the test plan, independent scenario checks, cross-module API/database tests, performance target, GitHub Actions and verification documentation. Package: `@exam/testing-ci`. Other members also keep focused tests beside their modules.

From the root after `npm ci` and `npm run setup`:

```sh
npm test
npm run lint
npm run typecheck
npm run build
npm run benchmark
```

Full database tests require a **disposable local PostgreSQL database with `test` in its name**. The harness rejects hosted targets, creates a random isolated schema, applies actual migrations, runs the suite and drops only that generated schema. It never resets application data or uses `DATABASE_URL` implicitly.

PowerShell:

```powershell
$env:TEST_DATABASE_URL='postgresql://exam:exam_local@127.0.0.1:5432/exam_test'
npm run test:integration
```

POSIX:

```sh
TEST_DATABASE_URL=postgresql://exam:exam_local@127.0.0.1:5432/exam_test npm run test:integration
```

Create that database separately, for example `docker compose exec postgres createdb -U exam exam_test`. The local app database remains `exam_duties`.

`tests/workflow.integration.test.ts` exercises real HTTP handlers and PostgreSQL with coordinator/staff cookie agents. It checks role isolation, staff provisioning/hash storage, input validation, room overlaps, availability, vacancies, stale data, replacements, immutable snapshots, revisions, removed/new staff notices, scoped exports and competing writes. `tests/allocation.scenarios.test.ts` covers the proposal's 50 staff / 100 sessions / 150 room requirements performance target with an independently checked eligibility invariant.

The GitHub workflow lives at `../.github/workflows/ci.yml` because GitHub requires that location. Ahmad owns it. CI creates its own PostgreSQL 16 service and uses no Neon or deployment secrets. Pushes and pull requests run lint, type checking, tests, integration and build. A passing local run does not mean a remote workflow has run; push the repository to exercise GitHub Actions.

See [test plan and requirement mapping](TEST-PLAN.md). Test sources use Vitest and Supertest. Keep helpers here; do not add test-only cleanup methods to production services.
