# MediTrack Project Roadmap

Last reviewed: 2026-12-11

## Current baseline

- Existing project and Git history are preserved in the current workspace.
- Branch `main`; latest reviewed baseline commit: `0a81239` (authentication increment is currently in the working tree); no Git remote is configured.
- The real TiDB database `meditrack_db` is reachable with verified TLS. Read-only checks found the existing `equipment` table and 30 rows. No production data writes have been performed.
- The implemented app is a Next.js equipment dashboard and Express CRUD API. It has no real authentication or tenant isolation yet.
- The latest code-only nullability fix models nullable database response fields without changing the database.
- Backend tests/build and frontend type-check/build passed at the last verification.

## Milestones

| Milestone | Scope | Status | Gate / exit evidence |
| --- | --- | --- | --- |
| 1. Repository and live baseline | Inspect source, Git, environment handling, live schema and row count | Complete | Inspection captured in `PROJECT_STATUS.md`; no writes |
| 2. Architecture and migration design | Define tenant relationships, additive SQL migrations, recovery and legacy mapping | Migration draft and guarded runner implemented; isolated DB validation pending | Migration SQL review and a verified backup before production DDL |
| 3. Authentication and tenant foundation | Password hashing, login/logout, sessions, role checks, tenant-scoped repositories | Auth routes and middleware implemented; migration-backed integration and equipment tenant enforcement pending | Isolated DB integration/security tests; production migration approval |
| 4. Hospital onboarding and selection | Hospital registration, authorized hospital list, switcher and route context | Backend registration and membership listing routes exist; frontend selection not started | Membership isolation tests; no invented production hospital data |
| 5. Departments, wards and beds | CRUD, ward layouts, status history and derived availability | Not started | DB-backed integration tests and correct derived counts |
| 6. Equipment and maintenance | Tenant-aware equipment, history, tasks, search, pagination and CSV | Partially implemented | Preserve legacy IDs/serials; super-admin-only unassigned legacy view |
| 7. Dashboard and analytics | Hospital-scoped counts, maintenance and resource summaries | Not started | All values sourced from authorized database queries |
| 8. Professional UI/UX | Public landing, auth, hospital selection, workspace, responsive/accessible screens | Foundation started | Browser review on desktop/tablet/mobile; no fake controls/data |
| 9. Automated testing and security | Integration, cross-tenant, browser tests, audit and builds | Partial | Isolated development database required for integration tests |
| 10. Documentation and portfolio | Keep docs/OpenAPI/README accurate; actual screenshots and portfolio guide | In progress | Only implemented/tested features documented |
| 11. GitHub publication | Secret review, remote setup, push and verify | Blocked | Intended repository URL and confirmation before push |
| 12. Render/Vercel deployment | Production config, deploy and verify public flows | Blocked | Account authorization, approved migration, and security gates |
| 13. Final folder rename | Rename current project folder to `MediTrack` | Deferred | Close workspace first; provide exact PowerShell command and reopen verification |

## Database migration sequence

1. Prepare versioned, forward-only SQL migrations and migration tests. Do not point migration tests at production.
2. Create the additive tenant foundation and add nullable `equipment.hospital_id`; leave all 30 legacy rows untouched and unassigned.
3. Obtain and verify a TiDB backup, dry-run on an isolated development/staging database, review exact DDL and impact, then request explicit production approval.
4. After the user identifies the actual hospital and approves the mapping, backfill only explicitly approved equipment rows.
5. Enable tenant endpoints only after authentication, membership enforcement, and cross-hospital denial tests pass.
6. Make `hospital_id` non-null only after every legacy row has an approved owner and orphan checks pass; this is a separate reviewed migration.

## Safety and external dependencies

- Never drop/recreate `equipment`, run `seed.sql`, overwrite existing rows, or invent real hospital/user data.
- Production DDL and production data changes require explicit approval. A verified backup and restore procedure are prerequisites.
- Tests using production data are read-only. Write integration tests must use an isolated test database or disposable fixtures.
- GitHub publication needs the intended repository URL and a final secret/history review. No remote exists now.
- Render/Vercel access and production environment configuration require the owner's platform authorization.
- Keep the active folder open during implementation. Do not rename it until final verification is complete.

## Immediate work sequence

1. Provision an isolated development database, copy its settings to `backend/.env.migration`, and validate the migration there.
2. Validate the migration and authentication flows in an isolated development database; never use production TiDB for write tests.
3. Add tenant scoping and backend authorization to equipment APIs before exposing auth-backed UI or new tenant modules.
4. Build onboarding and feature modules in the order above, updating this roadmap and project status after each verified milestone.
