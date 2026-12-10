# MediTrack Project Roadmap

Last reviewed: 2026-12-11

## Current baseline

- Existing project and Git history are preserved in the current workspace.
- Branch `main`; migration repair is committed locally, no Git remote is configured, and the working tree is clean.
- The real TiDB database `meditrack_db` is reachable with verified TLS. Read-only checks found the existing `equipment` table and 30 rows. No production data writes have been performed.
- Development migrations 001 and 002 have completed against `meditrack_dev` and were verified; production `meditrack_db` was not accessed.
- Authentication registration/login/current-user/logout were exercised against `meditrack_dev`; temporary test identities were cleaned up and verified absent. Backend suite passes 68 tests and backend build passes.
- Equipment API SQL is hospital-scoped and requires membership, but full tenant isolation still needs database-backed cross-hospital tests. Departments, wards, beds, maintenance tasks, audit views, and live operational dashboard APIs remain incomplete.
- The latest code-only nullability fix models nullable database response fields without changing the database.
- Backend tests/build and frontend type-check/build passed at the last verification.

## Milestones

| Milestone | Scope | Status | Gate / exit evidence |
| --- | --- | --- | --- |
| 1. Repository and live baseline | Inspect source, Git, environment handling, live schema and row count | Complete | Inspection captured in `PROJECT_STATUS.md`; no writes |
| 2. Architecture and migration design | Define tenant relationships, additive SQL migrations, recovery and legacy mapping | Migration code repaired and mocked recovery tests pass. Development DB remains partially migrated; no DDL was executed during the repair. | Review repair, then separately approve resuming 001/002 on `meditrack_dev`; production remains untouched |
| 3. Authentication and tenant foundation | Password hashing, login/logout, sessions, role checks, tenant-scoped repositories | Auth lifecycle verified against `meditrack_dev`; mocked route tests cover auth boundaries. Full cross-hospital integration evidence remains pending. | Isolated DB cross-hospital and role-permission tests |
| 4. Hospital onboarding and selection | Hospital registration, authorized hospital list, switcher and route context | Registration and authorized hospital listing verified through the real dev API; frontend browser workflow remains unverified | Browser flow and membership isolation tests; no invented production hospital data |
| 5. Departments, wards and beds | CRUD, ward layouts, status history and derived availability | Not started | DB-backed integration tests and correct derived counts |
| 6. Equipment and maintenance | Tenant-aware equipment, history, tasks, search, pagination and CSV | Partially implemented | Preserve legacy IDs/serials; super-admin-only unassigned legacy view |
| 7. Dashboard and analytics | Hospital-scoped counts, maintenance and resource summaries | Not started | All values sourced from authorized database queries |
| 8. Professional UI/UX | Public landing, auth, hospital selection, workspace, responsive/accessible screens | Landing, auth, selection, and equipment workspace are implemented; browser review pending | Browser review on desktop/tablet/mobile; no fake controls/data |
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

1. Complete backend membership, role, and tenant isolation APIs and database-backed cross-hospital tests against `meditrack_dev`.
2. Build departments, wards, beds, maintenance, audit, dashboard metrics, and CSV APIs and interfaces behind the existing auth boundary.
4. Add browser and integration tests, then review production migration/backup separately before asking for production approval.
