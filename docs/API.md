# MediTrack API

The Express API uses the JSON envelopes documented in [`openapi.yaml`](../openapi.yaml). It provides both **public read-only hospital discovery endpoints (`/api/public/*`)** and **preserved authenticated hospital operations endpoints (`/api/auth/*`, `/api/memberships/*`, `/api/equipment/*`)**.

## Public Read-Only Discovery Endpoints (`/api/public`)

All `/api/public/*` routes are strictly `GET`-only (no `POST`, `PUT`, `PATCH`, or `DELETE`) and require migration `003_public_hospital_discovery.sql` when connected to a live database.

| Method | Path | Behavior |
| --- | --- | --- |
| `GET` | `/api/public/hospitals` | Lists active hospitals with location, ownership type, specialties, beds (auto-expiring stale records to `Verification expired`), 4-state equipment, INR cost ranges, optional Haversine distance (`lat`/`lng`/`radiusKm`), filtering, and sorting. |
| `GET` | `/api/public/hospitals/:idOrSlug` | Returns full hospital profile by numeric ID or slug, including `availability_history` verification logs. |
| `GET` | `/api/public/maternity` | Lists maternity-ready hospitals filtered by `normalDelivery`, `cSection`, `nicu`, `bloodBank`, `emergency24x7`, `location`, `pinCode`, and coordinates. |
| `GET` | `/api/public/compare` | Returns side-by-side comparison records for `1` to `4` comma-separated hospital IDs or slugs (`ids=...`). Rejects `> 4` with `400 VALIDATION_ERROR`. |
| `GET` | `/api/public/equipment` | Lists hospital equipment availability across 12 modalities with 4-state separation (`exists_at_hospital`, `is_operational`, `is_available_for_patient_use`, `access_state`). |

## Preserved Operational & Authentication Endpoints

| Method | Path | Behavior |
| --- | --- | --- |
| `GET` | `/health` | Lightweight process liveness probe; returns `{ "status": "ok" }` without querying the database. |
| `GET` | `/ready` | Runs `SELECT 1`; returns HTTP `200` `{ "status": "ready", "database": "connected" }` on success or HTTP `503` `{ "status": "not_ready", "database": "unavailable" }` when DB is unavailable. |
| `POST` | `/api/auth/register` | Creates a hospital and its first administrator when `HOSPITAL_REGISTRATION_SECRET` is configured. |
| `POST` | `/api/auth/login` | Verifies credentials and issues an HttpOnly session cookie. |
| `POST` | `/api/auth/logout` | Revokes the authenticated session and clears the cookie. |
| `GET` | `/api/auth/me` | Returns the authenticated user and active hospital memberships. |
| `GET`/`POST`/`PATCH` | `/api/memberships` | Requires session and `Hospital Admin` role to manage hospital memberships. |
| `GET` | `/api/equipment` | Requires a session and authorized `x-hospital-id`; lists only that hospital's equipment; supports `status` and `overdue=true`. |
| `GET` | `/api/equipment/:id` | Requires a session and authorized `x-hospital-id`; reads one item within that hospital. |
| `POST`/`PUT`/`DELETE` | `/api/equipment` | Requires an authorized session and manager/admin role within that hospital. |

All SQL queries use prepared statements (`mysql2/promise`). Public discovery routes are unit-tested with mocked SQL results in `backend/tests/publicDiscovery.test.ts` and are not yet integration-tested against a live migrated database.

## Tenant authorization requirement

Every hospital-owned administrative endpoint must derive the selected hospital from a validated session and confirm active membership on the server. Never trust a browser-supplied `hospital_id` without a server-side membership check.
