# MediTrack Database and Migration Plan

## Current verified database

The configured TiDB database is `meditrack_db`. The current live read-only inspection found one table, `equipment`, with 30 rows. Its columns are `id`, `name`, `serial_number`, `category`, `location`, `department`, `status`, `maintenance_due`, `notes`, `created_at`, and `updated_at`. The table has a primary key on `id`, a unique key on `serial_number`, and indexes on `status` and `maintenance_due`.

`status`, `maintenance_due`, `notes`, `created_at`, and `updated_at` permit `NULL` in the live schema. Backend and frontend equipment response types now represent nullable `status`, `created_at`, and `updated_at` correctly. The equipment form still requires a concrete status for new and updated rows; a legacy `NULL` status displays as “Not set.”

## Proposed additive multi-hospital migration

No migration has been run. The first forward-only SQL draft is `backend/sql/migrations/001_multihospital_foundation.sql`. Before any production migration, take and verify a TiDB Cloud backup/export and dry-run this SQL against a separate development/staging database.

The follow-up `002_add_viewer_role.sql` adds a read-only `Viewer` membership value while retaining the existing roles. The migration runner applies numbered migrations in order and tracks their checksums.

### Phase A: Additive foundation

Create new tables for `users`, `sessions`, `auth_login_attempts`, `hospitals`, `user_hospital_memberships`, `departments`, `wards`, `beds`, `maintenance_tasks`, `bed_status_history`, `equipment_status_history`, `audit_logs`, and `schema_migrations`. Use integer primary keys compatible with the existing equipment key, unique normalized user email, role constraints, foreign keys, timestamps, and indexes for hospital-scoped access.

Add a nullable `hospital_id` to the existing `equipment` table with a composite key/index and a nullable foreign key to `hospitals`; expand the status enum to include `Out of Service` while preserving its current values, default, and nullability. Do not rename or recreate `equipment`; do not change its 30 current rows. The new column remains `NULL` for those rows until the owner identifies the real hospital to which they belong. Tenant-scoped APIs must not expose unassigned legacy rows.

Expected Phase A data impact: existing equipment row count and values remain unchanged; no hospital or user records are invented. New tables start empty. The only existing-table change is a nullable column plus its index/foreign key.

### Phase B: Explicit legacy assignment

After the user supplies the real hospital identity and approves the mapping, create that hospital and its initial membership through the onboarding flow or an approved migration. Backfill only the explicitly mapped equipment rows. Verify all 30 IDs and serial numbers are unchanged and assigned exactly once. Do not make `hospital_id` non-null until every legacy row has an approved owner and validation confirms no orphan rows.

### Phase C: Tenant enforcement

After Phase B verification, a separate reviewed migration may make `equipment.hospital_id` non-null. Backend tenant routes must already enforce membership and include the authorized hospital key in every query. Do not run this phase until access-control tests pass.

## Migration controls

- Use versioned, forward-only SQL migrations and a `schema_migrations` ledger.
- Back up before each production migration; record the backup identifier and restore procedure.
- Never run `seed.sql`; it uses `ON DUPLICATE KEY UPDATE` and could overwrite existing records.
- Verify table definitions, indexes, row counts, null counts, and foreign-key orphans after each migration.
- Rollback must be a tested recovery plan; do not rely on dropping the new tables as an automatic rollback.
- Explicit user approval is required before any TiDB DDL or data write.

The migration runner requires `backend/.env.migration` and now validates the parsed file itself (not inherited shell values): `DB_NAME=meditrack_dev`, `NODE_ENV=development`, `MIGRATION_TARGET=development`, `DB_SSL=true`, and non-empty host, port, user, and password settings. It refuses all other database names, including production `meditrack_db`, and checks `SELECT DATABASE()` matches the exact target before DDL. The port must be a valid TCP port. `npm run migrate:plan` only parses and reports migration files; it opens no database connection. `npm run migrate:dev` applies SQL only after all guards pass. `backend/.env.migration` is not present, so the migrations have not been applied or integration-tested. Unit tests check the target guard and draft safety.

TiDB foreign-key support is version-dependent: [TiDB Cloud constraint documentation](https://docs.pingcap.com/tidbcloud/constraints/) says support began in v6.6 and became generally available in v8.5. Verify the development cluster version and effective foreign-key behavior before applying these migrations.

## Approval gate

Phase A is a proposal only. No DDL or data writes have been run. Before applying it, review and approve the additive table list, nullable `equipment.hospital_id`, backup plan, and the rule that legacy equipment stays unassigned until a real hospital is identified.
