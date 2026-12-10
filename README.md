# MediTrack

MediTrack is an existing hospital equipment inventory application being expanded into a multi-hospital operations platform. It currently includes a Next.js public landing page, login/onboarding and hospital-selection flows, and an Express API backed by MySQL-compatible TiDB Cloud. The additive migrations have been applied and verified against the isolated development database `meditrack_dev`; production `meditrack_db` was not accessed. Authenticated, database-backed end-to-end flows and tenant isolation still require integration verification.

## Features

- Equipment listing with status and overdue filters, search, and summary counts.
- Create, read, update, and delete equipment through the API and dashboard.
- Zod validation, unique serial number handling, and consistent API error responses.
- Maintenance overdue status and overdue days calculated by SQL.
- Responsive dashboard with loading, error, empty, and delete-confirmation states.
- Hospital registration, sign-in, sign-out, authorized hospital selection, and protected workspace routes are implemented; live end-to-end auth flows remain unverified.
- Equipment routes now require a session and verified hospital membership; SQL filters by the selected hospital and Department Managers are restricted to their assigned department.
- Forward-only migrations and a guarded development migration runner; legacy equipment remains unassigned.

The dashboard reads equipment from the API; it does not ship with substitute equipment records. Existing legacy equipment remains unassigned and will not appear in hospital workspaces until its real owner is identified and an approved mapping is applied.

## Technology

- Node.js 20+
- Express 5, TypeScript, mysql2/promise, Zod, Helmet, CORS, dotenv
- Next.js App Router, React, TypeScript, Tailwind CSS
- MySQL 8-compatible TiDB Cloud

## Architecture

```mermaid
flowchart LR
  Browser[Hospital staff browser] -->|HTTPS / JSON| Web[Next.js MediTrack dashboard]
  Web -->|REST API| API[Express + TypeScript API]
  API -->|mysql2 prepared SQL| DB[(TiDB Cloud MySQL\nmeditrack_db)]
```

## Folder structure

```text
backend/
  src/
    app.ts
    index.ts
    db.ts
    controllers/equipment.ts
    middleware/errorHandler.ts
    routes/equipment.ts
    types/index.ts
    validators/equipment.ts
  sql/schema.sql
  sql/seed.sql
frontend/
  app/
    dashboard/page.tsx
    hospitals/page.tsx
    login/page.tsx
    register/page.tsx
    equipment/new/page.tsx
    equipment/[id]/edit/page.tsx
    globals.css
    layout.tsx
    page.tsx
  components/AuthGate.tsx
  components/EquipmentForm.tsx
  components/Icon.tsx
  lib/api.ts
PROJECT_STATUS.md
openapi.yaml
```

## Database schema overview

`equipment` stores a unique serial number, name, category, location, department, status, maintenance due date, notes, and create/update timestamps. `idx_status` supports status filtering; `idx_maintenance_due` supports maintenance date queries. The seed file contains 30 sample records and uses `ON DUPLICATE KEY UPDATE`; review its effect before running it against a database with existing records. The application is configured for the existing database name `meditrack_db`.

## API

The API defaults to port `4000`. Full request and response schemas are in [`openapi.yaml`](./openapi.yaml).

| Method | Path | Purpose |
| --- | --- | --- |
| GET | `/health` | Checks database connectivity |
| POST | `/api/auth/register` | Registers a hospital and first administrator using the server-configured onboarding code |
| POST | `/api/auth/login` | Verifies credentials and issues an HttpOnly session cookie |
| POST | `/api/auth/logout` | Revokes the current session |
| GET | `/api/auth/me` | Returns the signed-in user and authorized hospitals |
| GET | `/api/equipment` | Lists only the selected authorized hospital's equipment; accepts `status` and `overdue=true` |
| GET | `/api/equipment/:id` | Reads an item inside the selected authorized hospital |
| POST | `/api/equipment` | Creates equipment for the authorized hospital; manager/admin role required |
| PUT | `/api/equipment/:id` | Replaces equipment fields within the authorized hospital |
| DELETE | `/api/equipment/:id` | Deletes an item within the authorized hospital; admin/manager role required |

The list response includes `meta.count`. Each equipment item includes `is_overdue` and `days_overdue`, computed in SQL. Health returns `{ "status": "ok" }` when the database query succeeds.

## Local setup

1. Copy `backend/.env.example` to `backend/.env` and enter your TiDB connection details locally. Keep the file private; Git ignores `.env` files.
2. Download the CA certificate from TiDB Cloud Connect to `backend/certs/tidb-cloud-ca.pem`. The pool reads this file with TLS verification enabled.
3. From `backend/`, run `npm install`, `npm run build`, then `npm run dev`.
4. Copy `frontend/.env.example` to `frontend/.env.local`.
5. From `frontend/`, run `npm install`, then `npm run dev`.
6. Apply the additive migrations to your isolated development database with `npm run migrate:dev` from `backend/`, then open `http://localhost:3000`. The API listens on `http://localhost:4000` unless `PORT` is set. The repository's configured `meditrack_dev` has already been migrated; do not point this command at production.

The API uses database `meditrack_db`. It does not run schema or seed SQL automatically. The existing table must match `backend/sql/schema.sql`. The CA certificate must be present at `backend/certs/tidb-cloud-ca.pem` when TLS is enabled.

## Environment variables

Backend (`backend/.env`):

| Variable | Purpose |
| --- | --- |
| `DB_HOST` | TiDB host name |
| `DB_PORT` | MySQL port, normally `4000` for this TiDB setup |
| `DB_USER` | TiDB database user |
| `DB_PASSWORD` | TiDB database password |
| `DB_NAME` | Existing database name, `meditrack_db` |
| `DB_SSL` | Set `true` to require verified TLS using `backend/certs/tidb-cloud-ca.pem` |
| `PORT` | API listener port |
| `CLIENT_URL` | Comma-separated allowed frontend origins |
| `NODE_ENV` | `development` allows `http://localhost:3000` |
| `HOSPITAL_REGISTRATION_SECRET` | Private high-entropy code required to create the first hospital and admin account |

Frontend (`frontend/.env.local`):

| Variable | Purpose |
| --- | --- |
| `NEXT_PUBLIC_API_URL` | Base URL of the Express API |

## Testing

Backend tests use Jest and Supertest with a mocked SQL pool, so they do not change the live database:

```sh
cd backend
npm test
npm run build
```

Frontend type check and production build:

```sh
cd frontend
npm run lint
npm run build
```

Live database checks require a private backend `.env` and should be run only after confirming its target database.

## Deployment

### Render backend

The repository includes `render.yaml` as a Blueprint starting point. Connect the repository in Render, review the service root directory (`backend`), and configure the TiDB values as private Render environment variables. Set `CLIENT_URL` to the deployed Vercel origin. The health check is `/health`; a healthy result requires TiDB connectivity.

### Vercel frontend

Import the repository in Vercel and set the project root directory to `frontend`. Add `NEXT_PUBLIC_API_URL` with the deployed Render API base URL. Add that Vercel origin to the backend `CLIENT_URL`. Rebuild after changing this public build-time variable.

No Render or Vercel deployment has been performed, and no public URL is claimed.

## Engineering documentation

- [Project roadmap](./PROJECT_ROADMAP.md)
- [Architecture](./docs/ARCHITECTURE.md)
- [Database and proposed migration plan](./docs/DATABASE.md)
- [Current API](./docs/API.md)
- [Deployment preparation](./docs/DEPLOYMENT.md)
- [Security posture](./docs/SECURITY.md)
- [Product design notes](./docs/DESIGN.md)
- [Design system](./docs/DESIGN_SYSTEM.md)

The additive migrations are at `backend/sql/migrations/`. Review the files without connecting by running `npm run migrate:plan` from `backend/`. To apply them in a separate isolated development setup, configure `backend/.env.migration` with database `meditrack_dev`, `NODE_ENV=development`, `MIGRATION_TARGET=development`, and `DB_SSL=true`. The runner loads that exact ignored file, rejects `meditrack_db`, and checks the selected database before DDL. For this project, migrations 001 and 002 were applied and verified on 2026-12-11; both checksums are recorded in the development ledger. No migration runs automatically. See `PROJECT_STATUS.md` for verification evidence.

## Screenshots

Screenshots can be added here after the dashboard is connected to the live database and run in a browser.

## Known limitations

- Auth, role middleware, tenant-scoped equipment queries, login, onboarding, and hospital selection exist in code. Migrations are applied to `meditrack_dev`; the latest backend Jest run passed 62/62 and the backend build passed. Live authenticated API flows, database-backed integration tests, and cross-hospital isolation remain unverified. See `PROJECT_STATUS.md`; do not deploy until those security and integration checks pass.
- Departments, wards, beds, maintenance tasks, audit history, reporting, CSV exports, user administration, and hospital settings are not implemented.
- The database currently has 30 equipment records, but none is assigned to a hospital. Beds, wards, maintenance workflows, user management, audit history, and CSV reports are not implemented.
- The nullable `status`, `created_at`, and `updated_at` fields are represented as nullable in application response types. No database migration was needed for that compatibility fix.
- A read-only TiDB verification succeeded on 2026-12-11. Live API GET checks passed; CRUD writes against TiDB have not been tested.
- Deployment is prepared but not completed. No GitHub remote is configured and nothing has been pushed.
