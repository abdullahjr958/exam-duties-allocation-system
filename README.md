# Exam Duties Allocation System

Four member-owned modules in one npm workspace repository, implementing the approved SEN-311 proposal. React/TypeScript frontend, Express API, PostgreSQL/Prisma persistence, hours-balanced allocation, immutable roster versions and Socket.IO revision notifications. Neon is configured through private environment settings; see [database setup](database/README.md).

| Folder | Owner | Contribution |
| --- | --- | --- |
| [backend](backend/README.md) | Muhammad Abdullah | API, login/permissions, allocation, replacements, publication/history, exports, sockets and Docker |
| [testing-ci](testing-ci/README.md) | Ahmad Ali Mian | Test plans, cross-module tests, performance scenario and GitHub Actions |
| [database](database/README.md) | Abdul Basit Nawaz | Prisma schema/client, PostgreSQL migrations, seeds, Neon setup and ER model |
| [frontend](frontend/README.md) | Hashir Bin Nasar | Coordinator/staff UI, forms, roster views, exports and live updates |

Root package scripts, configuration, documentation and the single dependency lockfile are shared. GitHub workflows must live in `.github/workflows`; Ahmad owns that directory. The packages integrate as one application and are not four independently deployable services.

## Local Node setup

Use Node **24 LTS** and npm 10+ (supported Node 22.13+ also works). PostgreSQL 16 is required; Docker is the easiest local option.

```sh
npm ci
npm run configure
npm run setup
docker compose up -d postgres
npm run db:migrate
npm run db:seed
npm run dev
```

`configure` creates a root `.env` with generated secrets, preserving any existing file. Open `.env` to find the initial coordinator password and configure database URLs. The default username is `coordinator`. Login passwords are hashed in PostgreSQL; the seed password is only used to create an account, not to reset an existing one.

Open **http://localhost:5173**. Vite proxies `/api` and `/socket.io` to the backend on port 3001, keeping cookie authentication same-origin. Use localhost consistently. Backend health: `http://localhost:3001/api/health` (process) and `/api/ready` (database).

Start with staff accounts and their availability, rooms, and the existing exam schedule. Generate a draft, resolve vacancies, review workloads, then publish. Staff accounts can only see their own published duties. Later changes start with **Revise latest** on Published Rosters, or generate a new draft; supply a reason before publication.

For demo data, set `SEED_DEMO=true` in `.env`, then run `npm run db:seed`. Four fictional staff accounts `demo-01` to `demo-04` use `SEED_STAFF_PASSWORD`; sample exams are on 28–29 December 2026. Set `SEED_DEMO=false` when demo data is not wanted. Seeding is explicit and repeatable. It never deletes data or resets passwords.

On Windows, use `npm.cmd` if PowerShell blocks `npm.ps1` under execution policy. Commands otherwise work from the repository root on Windows, Linux and macOS.

## Neon PostgreSQL

Once the intended Neon project and branch are chosen, configure `.env`:

```dotenv
DATABASE_URL=postgresql://USER:PASSWORD@YOUR-POOLER-HOST/DATABASE?sslmode=require
DIRECT_URL=postgresql://USER:PASSWORD@YOUR-DIRECT-HOST/DATABASE?sslmode=require
```

Use the URLs from Neon's dashboard, preserving its TLS parameters. Runtime uses the pooled connection, while migrations use `DIRECT_URL`. Run `npm run db:migrate`, then explicitly seed the initial coordinator if appropriate. No Neon login integration is required: application users live in the project's own User table. The database module contains the detailed setup and ER diagram.

## Checks and build

```sh
npm run lint
npm run typecheck
npm test
npm run build
```

For PostgreSQL integration, create a separate local `exam_test` database and set `TEST_DATABASE_URL`. The [testing module](testing-ci/README.md) gives PowerShell and POSIX commands. Then run `npm run test:integration`. Tests refuse hosted databases and create/drop only their own random schema. The normal suite requires no running database.

Build outputs stay in each package's `dist`. The production backend serves the built frontend. Module-level commands are available through `npm run <script> -w @exam/backend`, `@exam/frontend`, or `@exam/database`.

## Docker application

For local PostgreSQL and one application container:

```sh
npm run configure
docker compose build
docker compose up -d postgres
docker compose run --rm app npm run db:migrate
docker compose run --rm app npm run db:seed
docker compose up -d app
```

Open **http://localhost:3001**. The local Compose file deliberately uses its own PostgreSQL container, regardless of host connection URLs. Its named volume preserves data. `docker compose down` stops containers while keeping that volume.

For Neon, use `compose.neon.yaml` instead and provide the intended URLs in `.env`. Set `APP_ORIGIN` to the URL users will visit. Run migration/seed commands through that Compose file before starting the app. Public hosting requires HTTPS; production cookies are Secure.

## Vercel with Neon

Deploy the complete repository using the **Container** preset and `Dockerfile.vercel`; `vercel.json` configures Fluid compute and Singapore. The container runtime is currently beta. Set runtime `PORT=3001`, `NODE_ENV=production`, `APP_ORIGIN` to the exact stable HTTPS production origin, a private `JWT_SECRET`, pooled `DATABASE_URL` and direct `SOCKET_DATABASE_URL`. The last two must point at the same Neon branch/database/schema using the app role. The direct socket connection enables delivery between instances through the official PostgreSQL Socket.IO adapter. Do not use a pooled URL for PostgreSQL LISTEN.

Run `npm run db:migrate` explicitly from a trusted environment with the owner's private `DIRECT_URL` before deploying code that needs new tables. Seed the coordinator only for a new target. Neither migrations nor seeding run in the image build, and the owner/seed credentials are not required in Vercel's runtime environment. Automatic Git deployments are enabled only for `main`; GitHub Actions validates PRs. Separate preview database/settings are needed before enabling previews.

Verify `/api/health`, `/api/ready`, login, downloads, deep-link reloads and a staff revision notification on the actual deployed domain. Image execution and hosted Vercel deployment remain unverified in this workspace because the Docker daemon is unavailable and no remote project has been created. See [Vercel container documentation](https://vercel.com/docs/functions/runtimes/container).

## Collaboration

See [CONTRIBUTING.md](CONTRIBUTING.md) for independent member branches and pull requests. This folder was delivered without creating remote repositories, pushing branches or fabricating member contribution history. Each member reviews and commits their actual work under their own identity.

Read the [API contract](docs/api-contract.md), [ER model](database/ER-MODEL.md) and [verification record](docs/VERIFICATION.md) for integration and demonstration details. Private handoff/process notes stay outside the repository.

See [verification boundaries and dependency audit](docs/KNOWN-LIMITATIONS.md) for checks requiring external infrastructure and remaining toolchain advisories.
