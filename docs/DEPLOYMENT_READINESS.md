# MediTrack Deployment-Readiness Checklist

Audit date: 2026-12-11  
Repository: `https://github.com/sachithags/meditrack-hospital-discovery`  
Audited commit: `df7657bd128de55b43fb6bce972401fa21f637f5` (`main`)

> **Important status note:** No deployment, database connection, or SQL migration was executed during this audit. The previous TiDB connection failed with `ER_ACCESS_DENIED_ERROR`, so database connectivity remains **unverified** and is the primary deployment blocker.

---

## 1. Render Settings & Exact Commands (Backend API)

Configured via [`render.yaml`](../render.yaml) and [`backend/package.json`](../backend/package.json):

| Setting | Value | Source |
| :--- | :--- | :--- |
| **Service Name** | `meditrack-api` | `render.yaml` |
| **Service Type / Runtime** | `web` / `node` | `render.yaml` |
| **Root Directory** | `backend` | `render.yaml` (`rootDir: backend`) |
| **Build Command** | `npm ci && npm run build` (`tsc` compiling `src/` -> `dist/`) | `render.yaml`, `backend/tsconfig.json` |
| **Start Command** | `npm start` (`node dist/index.js`) | `render.yaml`, `backend/package.json` |
| **Health Check Path** | `/health` | `render.yaml`, `backend/src/app.ts` |
| **Port Binding** | `Number(process.env.PORT ?? 4000)` (Render injects `PORT` automatically) | `backend/src/index.ts` |

### Startup & Failure-Handling Behavior Verified in Code
- **Process boot (`backend/src/index.ts`, `backend/src/db.ts`):** `mysql.createPool(...)` initializes lazily, so Express binds `PORT` even if `DB_HOST` / `DB_USER` / `DB_PASSWORD` are unset.
- **SSL CA read at module load (`backend/src/db.ts`):** When `DB_SSL === 'true'`, the backend synchronously executes `readFileSync(resolve(__dirname, '..', 'certs', 'tidb-cloud-ca.pem'))`. From `backend/dist/db.js`, that resolves to `backend/certs/tidb-cloud-ca.pem` (tracked in Git, `1938` bytes). This works on Render as long as Root Directory is `backend`.
- **Database failure handling (`backend/src/app.ts`, `backend/src/middleware/errorHandler.ts`):** Async route errors are wrapped by `asyncHandler` and mapped to `{ success: false, error: { code: "INTERNAL", message: "An unexpected error occurred.", details: [] } }` with HTTP `500`—raw SQL errors and connection strings are not leaked to HTTP clients.
- **Authentication mechanism (`backend/src/auth/session.ts`):** Uses opaque random session tokens (`crypto.randomBytes(32).toString('base64url')`, stored as SHA-256 hashes in the `sessions` table). **No `JWT_SECRET` environment variable is used or required.**
- **Proxy configuration (`backend/src/routes/auth.ts`, `backend/src/app.ts`):** `backend/src/app.ts` sets `app.set('trust proxy', 1)` so `express-rate-limit` v8 (`10` requests per `15` minutes on `/api/auth/register` and `/api/auth/login`) trusts one reverse-proxy hop (Render) and resolves `req.ip` from `X-Forwarded-For` cleanly without triggering permissive-proxy errors.

---

## 2. Vercel Settings & Exact Commands (Frontend Web App)

Configured via [`frontend/vercel.json`](../frontend/vercel.json) and [`frontend/package.json`](../frontend/package.json):

| Setting | Value | Source |
| :--- | :--- | :--- |
| **Root Directory** | `frontend` | Repository layout (`frontend/` has no root `package.json`) |
| **Framework Preset** | `Next.js` (`"framework": "nextjs"`) | `frontend/vercel.json` |
| **Install Command** | `npm ci` (or Vercel default `npm install`) | `frontend/package.json`, `frontend/package-lock.json` |
| **Build Command** | `npm run build` (`next build`) | `frontend/package.json` |
| **Type Check / Lint Command** | `npm run lint` (`tsc --noEmit`) | `frontend/package.json` |
| **Start Command (Self-hosted)** | `npm start` (`next start`; managed automatically by Vercel) | `frontend/package.json` |

### Frontend API vs Sample-Data Audit
- **All active public pages currently render illustrative sample data (`frontend/lib/hospital-demo-data.ts` and `frontend/lib/demo-data.ts`) and make zero runtime `fetch()` calls to the backend:**
  - `/` (`HospitalDiscoveryHome`) — illustrative sample data
  - `/maternity` (`MaternityDiscoveryView`) — illustrative sample data
  - `/compare` (`HospitalCompareView`) — illustrative sample data
  - `/hospitals/[slug]` (`HospitalDetailsView`, static params from `ILLUSTRATIVE_HOSPITALS`) — illustrative sample data
  - `/equipment` (`HospitalEquipmentFinder` + `PublicDashboard`) — illustrative sample data
- **Legacy staff/portal routes:** `/login`, `/register`, `/dashboard`, `/hospitals`, `/members`, `/equipment/new`, `/equipment/[id]/edit` all immediately `redirect('/')`. `frontend/components/AuthGate.tsx` is the only runtime caller of `frontend/lib/api.ts`, and `AuthGate` is not mounted in `frontend/app/layout.tsx`.
- **Resilience if backend is offline:** Because no active public route fetches `NEXT_PUBLIC_API_URL` at request or build time, the deployed Vercel frontend **will not break if the Render backend or TiDB is unavailable**. When future frontend-to-backend integration is wired to `/api/public/*`, offline error handling in `frontend/lib/api.ts` already catches network failures into `ApiRequestError`.

---

## 3. Required Environment Variables & Where Each Belongs

### A. Backend Private Environment Variables (Render Dashboard -> `meditrack-api`)
Never expose these in `frontend/` or commit them to Git.

| Variable | Required? | Recommended Value / Format | Purpose & Code Reference |
| :--- | :--- | :--- | :--- |
| `NODE_ENV` | Yes | `production` | Enables `SameSite=None; Secure` cookies and disables `http://localhost:3000` default CORS origin (`origin.ts`, `session.ts`) |
| `PORT` | Injected by Render | Default `4000` locally | HTTP listen port (`backend/src/index.ts`) |
| `DB_HOST` | Yes | TiDB Cloud cluster hostname | MySQL2 pool host (`backend/src/db.ts`) |
| `DB_PORT` | Yes | `4000` | TiDB Cloud TLS SQL port (`backend/src/db.ts`) |
| `DB_USER` | Yes | TiDB Cloud username (with prefix if serverless) | MySQL2 pool user (`backend/src/db.ts`) |
| `DB_PASSWORD` | Yes (Secret) | TiDB Cloud password | MySQL2 pool password (`backend/src/db.ts`) |
| `DB_NAME` | Yes | `meditrack_dev` | Isolated development database configured in `render.yaml` (never points to `meditrack_db` for staging/dev) |
| `DB_SSL` | Yes | `true` | Enables strict TLS using `backend/certs/tidb-cloud-ca.pem` (`rejectUnauthorized: true`, `TLSv1.2+`) |
| `CLIENT_URL` | Yes (browser API access) | Exact Vercel origin, e.g. `https://<your-app>.vercel.app` (comma-separated if multiple, no trailing slash needed) | CORS allowlist (`backend/src/middleware/origin.ts`, `backend/src/app.ts`) |
| `HOSPITAL_REGISTRATION_SECRET` | Optional (Private Secret) | Long random string | Required only for `POST /api/auth/register`. If omitted, registration safely returns `403 FORBIDDEN` (`backend/src/controllers/auth.ts`) |

> **Not used:** `JWT_SECRET` is **not** read anywhere in `backend/src`.

### B. Frontend Public Environment Variables (Vercel Project Settings -> `frontend`)
`NEXT_PUBLIC_*` values are inlined into client JavaScript bundles during `next build`. Never store secrets here.

| Variable | Required? | Value / Format | Purpose & Code Reference |
| :--- | :--- | :--- | :--- |
| `NEXT_PUBLIC_API_URL` | Yes (for future/API-connected builds) | `https://<your-render-service>.onrender.com` (no trailing slash required; defaults to `http://localhost:4000` if unset) | Base URL used by `frontend/lib/api.ts` |
| `NEXT_PUBLIC_MAP_PROVIDER` | Optional | `none` (default), or `'osm' \| 'google' \| 'mappls'` | Controls map integration placeholder vs directions links in `frontend/lib/map-provider.ts` |

### C. Local Development Migration File Only (`backend/.env.migration` — Git-ignored)
Required **only** locally when running `npm run migrate:dev` (`backend/src/migrationConfig.ts`). Never deploy this file to Render or target `meditrack_db`.

| Variable | Enforced Value | Reference |
| :--- | :--- | :--- |
| `NODE_ENV` | Must equal `development` | `backend/src/migrationConfig.ts` |
| `MIGRATION_TARGET` | Must equal `development` | `backend/src/migrationConfig.ts` |
| `DB_NAME` | Must equal `meditrack_dev` | `backend/src/migrationConfig.ts` |
| `DB_SSL` | Must equal `true` | `backend/src/migrationConfig.ts` |
| `DB_HOST`, `DB_PORT`, `DB_USER`, `DB_PASSWORD` | Non-empty development DB credentials | `backend/src/migrationConfig.ts` |

---

## 4. Database Setup Instructions (`meditrack_dev` Without Modifying `meditrack_db`)

1. **Resolve TiDB access (`ER_ACCESS_DENIED_ERROR`):**
   - In TiDB Cloud Console, verify the cluster SQL user exists (serverless clusters require the `<prefix>.<username>` format), reset/confirm the password, and ensure IP access list allows your local IP (and Render's egress / `0.0.0.0/0` with TLS+auth if using Render).
   - Do **not** alter `meditrack_db` (which holds the legacy `equipment` table and 30 existing rows).
2. **Verify SSL CA certificate configuration:**
   - Confirm `backend/certs/tidb-cloud-ca.pem` matches the CA certificate from TiDB Cloud's Connect dialog.
   - Keep `DB_SSL=true` so `mysql2` uses `ca: readFileSync(caCertificatePath)`, `minVersion: 'TLSv1.2'`, and `rejectUnauthorized: true`.
3. **Create an isolated `meditrack_dev` database:**
   - Using TiDB Cloud SQL Editor or `mysql` client with TLS:
     ```sql
     CREATE DATABASE IF NOT EXISTS meditrack_dev;
     ```
   - Configure `backend/.env.migration` from `backend/.env.migration.example` pointing to `DB_NAME=meditrack_dev`.
   - Grant the development DB user privileges on `meditrack_dev.*` (keeping `meditrack_db` untouched or separate).
4. **Prerequisite for a brand-new empty `meditrack_dev`:**
   - `backend/src/migrationRunner.ts` and `backend/src/migrationPreflight.ts` inspect `equipment` first and **fail** if the base `equipment` table (11 columns: `id`, `name`, `serial_number`, `category`, `location`, `department`, `status`, `maintenance_due`, `notes`, `created_at`, `updated_at`) does not exist.
   - **If `meditrack_dev` is brand-new (empty):** Execute **`backend/sql/schema.sql`** against `meditrack_dev` once before running migrations. **Do NOT run `backend/sql/seed.sql`** (`migrationPreflight.ts` expects an empty base `equipment` table; `seed.sql` uses `ON DUPLICATE KEY UPDATE`).
   - **If `meditrack_dev` already has the partial tables from the earlier stopped attempt** (documented in `docs/DATABASE.md`: `equipment` + 9 empty tables, no `schema_migrations` checksums): Do not recreate tables manually; `migrationRunner.ts` verifies matching partial definitions and resumes cleanly.

---

## 5. Migration Order & Dependencies

Verify offline first (`databaseConnectionOpened: false`):
```bash
cd backend
npm run migrate:plan
```
Expected planned order when executing `npm run migrate:dev` (`tsx src/migrate.ts --apply`) with explicit approval:

1. **Prerequisite (`meditrack_dev` empty DB only):** [`backend/sql/schema.sql`](../backend/sql/schema.sql) — Creates base `equipment` table.
2. **Migration `001_multihospital_foundation.sql` (17 statements):**
   - Creates `users`, `hospitals`, `departments`, `user_hospital_memberships`, `sessions`, `auth_login_attempts`, `wards`, `beds`, `bed_status_history`.
   - Applies separate `ALTER TABLE equipment` statements (`ADD COLUMN hospital_id`, `uq_equipment_hospital_id`, `idx_equipment_hospital_status`, `fk_equipment_hospital`, `MODIFY COLUMN status`) compatible with TiDB v8.5.3.
   - Creates `equipment_status_history`, `maintenance_tasks`, `audit_logs`.
3. **Migration `002_add_viewer_role.sql` (1 statement):**
   - Depends on `user_hospital_memberships` (`001`). Expands `role` ENUM to add `'Viewer'`.
4. **Migration `003_public_hospital_discovery.sql` (9 statements):**
   - Depends on `hospitals(id)` (`001`), `users(id)` (`001`), and `equipment(id)` (`schema.sql`).
   - Creates `verification_sources`, `hospital_profiles`, `hospital_locations`, `hospital_services`, `hospital_beds`, `bed_availability_updates`, `treatment_prices`, `equipment_availability`, `availability_history`.
5. **TiDB compatibility note:** Foreign keys in `001` and `003` require TiDB Cloud v6.6+ (GA in v8.5+; prior cluster version noted in `docs/DATABASE.md` was v8.5.3).

---

## 6. CORS Configuration

Implemented in `backend/src/app.ts` and `backend/src/middleware/origin.ts`:
- **Allowlist parsing:** `CLIENT_URL` is split on `,`, trimmed, and trailing slashes are stripped.
- **Production vs Non-production:** In `NODE_ENV=production`, `http://localhost:3000` is **not** automatically added—only origins listed in `CLIENT_URL` are allowed.
- **Credentials & Cookies:** `cors({ credentials: true, ... })` is enabled. When `NODE_ENV === 'production'`, session cookies use `SameSite=None; Secure; HttpOnly` so cross-origin requests from Vercel (`*.vercel.app`) to Render (`*.onrender.com`) can transmit cookies (subject to browser third-party cookie policies).
- **Recommended `CLIENT_URL` on Render:**
  - Set `CLIENT_URL=https://<your-production-domain>.vercel.app` (plus any custom domain or staging Vercel URL separated by commas, e.g. `https://meditrack.vercel.app,https://custom.domain`).
- **Requests without `Origin`:** Direct `curl` calls and Render health-check probes (`!origin`) are permitted by the CORS callback (`callback(null, true)`).

---

## 7. Health-Check & Readiness URLs

- **Render Liveness Path (`healthCheckPath`):** `GET /health` -> `https://<your-render-service>.onrender.com/health`
  - Returns HTTP `200` `{"status":"ok"}` immediately without querying TiDB, so Render service boot and liveness checks succeed even if TiDB is offline or pending.
- **Database Readiness Path:** `GET /ready` -> `https://<your-render-service>.onrender.com/ready`
  - Executes `SELECT 1` against the configured `mysql2` pool (`backend/src/app.ts`):
    - **Pass (`200`):** `{"status":"ready","database":"connected"}`
    - **Database unavailable (`503`):** `{"status":"not_ready","database":"unavailable"}` (reports unavailability accurately without exposing credentials or raw SQL errors).

---

## 8. Deployment Verification Steps (Run Only After Approving Deployment)

1. **TiDB Connectivity & `meditrack_dev` Migration Check:**
   - Confirm `meditrack_dev` connection succeeds with `DB_SSL=true`.
   - Run `npm run migrate:dev` on `meditrack_dev` and verify `schema_migrations` records `001`, `002`, and `003`.
2. **Backend (Render) Verification:**
   - Confirm Render build succeeds (`npm ci && npm run build`) and `npm start` listens cleanly.
   - Verify `GET https://<render-url>/health` returns HTTP `200` `{"status":"ok"}`.
   - Verify `GET https://<render-url>/ready` returns HTTP `200` `{"status":"ready","database":"connected"}` once TiDB is connected (and accurately returns HTTP `503` `{"status":"not_ready","database":"unavailable"}` while TiDB is disconnected).
   - Verify `GET https://<render-url>/api/public/hospitals` returns HTTP `200` JSON `{ "success": true, "data": ... }` (once migrations exist on `meditrack_dev`).
   - Verify CORS headers from the Vercel origin using `Origin: https://<vercel-domain>` on `/api/public/hospitals`.
   - Inspect Render runtime logs for any DB errors or proxy warnings.
3. **Frontend (Vercel) Verification:**
   - Confirm Vercel build succeeds with Root Directory `frontend` and `NEXT_PUBLIC_API_URL` configured.
   - Verify public routes load cleanly: `/`, `/maternity`, `/compare`, `/hospitals/[slug]` (generated from `ILLUSTRATIVE_HOSPITALS`), and `/equipment`.
   - Verify legacy redirects (`/login`, `/register`, `/dashboard`, `/hospitals`, `/members`) redirect to `/`.
   - Inspect browser DevTools Network/Sources to verify no private DB credentials or secrets appear in client bundles.

---

## 9. Outstanding Blockers

1. **TiDB Access Denied (`ER_ACCESS_DENIED_ERROR`) & Unexecuted Migrations:** Render's `/health` liveness check now passes independently of TiDB, but `/ready` will return HTTP `503` and DB-backed endpoints (`/api/public/*`, `/api/auth/*`, `/api/memberships/*`, `/api/equipment/*`) cannot serve live queries until valid TiDB Cloud credentials are confirmed and `meditrack_dev` has migrations `001`, `002`, and `003` completed (with `backend/sql/schema.sql` applied first if creating a brand-new empty `meditrack_dev`). (`render.yaml` points safely to `meditrack_dev`, leaving `meditrack_db` untouched.)
2. **Public frontend still reads sample data:** Public pages on Vercel do not yet fetch `/api/public/*` from Render; until connected to live verified hospital data, the UI continues to display clearly labeled illustrative sample records.
3. **Map provider placeholder:** `NEXT_PUBLIC_MAP_PROVIDER` defaults to `none` (interactive map tiles remain disabled until a map provider key/configuration is added).
4. **Cross-site cookie constraint (for future staff portal use):** If authenticated staff/admin routes are later re-enabled across `*.vercel.app` and `*.onrender.com`, third-party cookie blocking in modern browsers may block `SameSite=None` cookies unless frontend and backend share a parent custom domain.

### Fixed During Audit Follow-up
- **`render.yaml` database target:** Updated `DB_NAME` from `meditrack_db` to `meditrack_dev`.
- **Express reverse-proxy handling:** Added `app.set('trust proxy', 1)` in `backend/src/app.ts` and verified with `X-Forwarded-For` test coverage in `backend/tests/auth.test.ts`.
- **Liveness vs DB readiness split:** Decoupled `GET /health` (liveness without DB query, keeping Render `healthCheckPath: /health` resilient) from `GET /ready` (`SELECT 1` DB readiness returning `200` or `503`), with unit tests in `backend/tests/equipment.test.ts`.
