# MediTrack

MediTrack is a hospital equipment inventory dashboard with a TypeScript/Express API backed by MySQL-compatible TiDB Cloud and a Next.js interface.

## Features

- Equipment listing with status and overdue filters, search, and summary counts.
- Create, read, update, and delete equipment through the API and dashboard.
- Zod validation, unique serial number handling, and consistent API error responses.
- Maintenance overdue status and overdue days calculated by SQL.
- Responsive dashboard with loading, error, empty, and delete-confirmation states.

The dashboard reads equipment from the API; it does not ship with substitute equipment records.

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
    equipment/new/page.tsx
    equipment/[id]/edit/page.tsx
    globals.css
    layout.tsx
    page.tsx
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
| GET | `/api/equipment` | Lists equipment; accepts `status` and `overdue=true` |
| GET | `/api/equipment/:id` | Reads one equipment item |
| POST | `/api/equipment` | Creates equipment |
| PUT | `/api/equipment/:id` | Replaces equipment fields |
| DELETE | `/api/equipment/:id` | Deletes equipment after dashboard confirmation |

The list response includes `meta.count`. Each equipment item includes `is_overdue` and `days_overdue`, computed in SQL. Health returns `{ "status": "ok" }` when the database query succeeds.

## Local setup

1. Copy `backend/.env.example` to `backend/.env` and enter your TiDB connection details locally. Keep the file private; Git ignores `.env` files.
2. From `backend/`, run `npm install`, `npm run build`, then `npm run dev`.
3. Copy `frontend/.env.example` to `frontend/.env.local`.
4. From `frontend/`, run `npm install`, then `npm run dev`.
5. Open `http://localhost:3000`. The API listens on `http://localhost:4000` unless `PORT` is set.

The API uses database `meditrack_db`. It does not run schema or seed SQL automatically. The existing table must match `backend/sql/schema.sql`.

## Environment variables

Backend (`backend/.env`):

| Variable | Purpose |
| --- | --- |
| `DB_HOST` | TiDB host name |
| `DB_PORT` | MySQL port, normally `4000` for this TiDB setup |
| `DB_USER` | TiDB database user |
| `DB_PASSWORD` | TiDB database password |
| `DB_NAME` | Existing database name, `meditrack_db` |
| `DB_SSL` | Set `true` to require verified TLS |
| `PORT` | API listener port |
| `CLIENT_URL` | Comma-separated allowed frontend origins |
| `NODE_ENV` | `development` allows `http://localhost:3000` |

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

## Screenshots

Screenshots can be added here after the dashboard is connected to the live database and run in a browser.

## Known limitations

- Authentication, user roles, audit history, and tenant isolation are not implemented.
- Live TiDB connectivity and data operations have not yet been verified in this workspace because no private database configuration is present.
- Deployment is prepared but not completed.
