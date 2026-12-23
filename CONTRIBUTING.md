# Four-member GitHub workflow

One shared repository contains all four modules. Do not initialize Git inside individual module folders. npm workspaces need the root `package.json` and lockfile, so every member clones the whole repository and develops in their owned module folder.

The team lead first creates a GitHub repository and uploads the agreed baseline using their own Git identity. No remote URL or GitHub usernames have been supplied, so this delivery does not create a remote or assign account handles.

Each member works on a separate feature branch from the current shared main branch:

```sh
git clone YOUR_REPOSITORY_URL
cd YOUR_REPOSITORY_FOLDER
git switch -c feature/backend
npm ci
npm run setup
```

Suggested branch names: `feature/backend`, `feature/testing-ci`, `feature/database`, `feature/frontend`. Use the member's own name and actual task for subsequent branches.

After making and reviewing changes, stage the paths belonging to that contribution, run relevant tests and commit:

```sh
git add backend
git commit -m "Validate coordinator roster replacements"
git push -u origin feature/backend
```

Then open a pull request into the shared main branch. The team lead reviews behavior and integration; GitHub Actions must pass before merging. Each member explains their contribution in the viva. Meaningful commits should describe actual changes; do not assign generated commit history to someone who has not reviewed or authored it.

## Ownership

| Member | Primary paths | Shared changes to coordinate |
| --- | --- | --- |
| Muhammad Abdullah | `backend/` | Root scripts, Compose, API contract |
| Ahmad Ali Mian | `testing-ci/`, `.github/workflows/` | Root test/lint config |
| Abdul Basit Nawaz | `database/` | Database setup and package interfaces |
| Hashir Bin Nasar | `frontend/` | API contract and UI-facing fields |

Add actual GitHub handles to `.github/CODEOWNERS` once the accounts are known. Names and student IDs cannot substitute for GitHub usernames, so no fake handles are configured.

## Dependencies and contracts

- Install from the root and commit the **single root** `package-lock.json` when changing a workspace dependency. Do not create module lockfiles.
- Discuss schema/API changes with affected members; update `docs/api-contract.md` and integration tests in the same pull request.
- Basit creates new migrations for schema changes. Never rewrite one already applied to the shared database.
- Run the focused module tests while developing, then lint, typecheck, all unit tests, PostgreSQL integration tests and build before integration.
- Keep `.env`, `.local`, generated output and real database credentials out of Git. `.env.example` documents placeholders.

The folders separate ownership; they still depend on each other. Review dependency changes at the root together to avoid incompatible package versions.
