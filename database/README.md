# Database module — Abdul Basit Nawaz

Owns the PostgreSQL design, Prisma models and client factory, versioned SQL migrations, seed data, Neon configuration, ER documentation and persistence checks. Package: `@exam/database`.

From the repository root, install dependencies and generate/build the client:

```sh
npm ci
npm run setup
```

Set the root `.env` using `.env.example`. `DATABASE_URL` is the runtime connection; `DIRECT_URL` is the direct migration connection. Prisma 6.19.3 reads migration settings from this folder's `prisma.config.ts`, and the runtime uses the JavaScript query compiler with `@prisma/adapter-pg`. `createDatabase(url?)` supports an explicit URL for isolated tests and the `schema` connection parameter.

```sh
npm run db:migrate
npm run db:seed
npm run db:studio
```

Seed requires a coordinator password of 10–128 characters and at most 72 UTF-8 bytes. It creates an initial coordinator but never changes an existing password. Set `SEED_DEMO=true` and supply `SEED_STAFF_PASSWORD` only when demo records are wanted. Staff demo usernames: `demo-01` through `demo-04`; exam dates: 28–29 December 2026. Repeating seed does not duplicate records, but marks any working draft stale so it is revalidated.

For Neon, select the intended project/branch in its dashboard, put its pooled URL in `DATABASE_URL`, and the direct URL in `DIRECT_URL`. Keep the dashboard's TLS parameters. Run migrations only after confirming that target. The local checkout is configured for the selected Neon project's `production` branch in an ignored root `.env`. Migrations use the database owner's direct connection; runtime uses the supplied `Master` role's pooled connection. The supplied role's existing permissions were preserved. `channel_binding=require` enables node-postgres channel-binding support when the server offers it. For local PostgreSQL development use the repository's Docker service. See [Neon/Prisma connection guidance](https://www.prisma.io/docs/orm/overview/databases/neon).

The first migration creates the schema, constraints and singleton state row. The second rejects UPDATE, DELETE and TRUNCATE on published rosters, snapshots and audit history. The third adds `socket_io_attachments`, temporary transport storage for the official PostgreSQL Socket.IO adapter. Its periodic cleanup affects only temporary attachments. For multiple backend instances, configure `SOCKET_DATABASE_URL` with a direct app-role connection to the same database/branch/schema as `DATABASE_URL`; transaction pooling cannot maintain LISTEN subscriptions. New immutable versions represent revisions. Application code deactivates staff; it does not delete historical staff. These protections assume application/database credentials are kept private; database owners can manage their own schema.

Backend repositories consume only this workspace's exported client and Prisma types. Never put allocation rules or HTTP handlers in the data package. For schema changes, create a **new migration**, review generated SQL (especially the append-only rules), and update the ER diagram. Do not rewrite an applied migration or run reset against shared data.

Verification: `npm run typecheck -w @exam/database`; `npm run test:integration` uses a dedicated local test database. This module's `tests/persistence.integration.test.ts` checks persistence across fresh clients and SQL constraints; the testing module checks rollback, schema-aware locking and history protection. The test harness refuses hosted URLs.

See [ER model](ER-MODEL.md) and the root [API contract](../docs/api-contract.md).
