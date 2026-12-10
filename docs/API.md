# MediTrack API

The Express API uses the JSON envelopes documented in `openapi.yaml`. The current equipment routes still operate directly on the legacy `equipment` table. Authentication routes are implemented, but require the unapplied identity migration before they can operate against a database.

| Method | Path | Current behavior |
| --- | --- | --- |
| GET | `/health` | Runs `SELECT 1`; returns `{ "status": "ok" }` on success. |
| GET | `/api/equipment` | Lists equipment; supports `status` and `overdue=true`; overdue values and ordering are computed in SQL. |
| GET | `/api/equipment/:id` | Reads one equipment item. |
| POST | `/api/equipment` | Validates and creates an equipment item. |
| PUT | `/api/equipment/:id` | Validates and replaces equipment fields. |
| DELETE | `/api/equipment/:id` | Deletes an item. |
| POST | `/api/auth/register` | Creates a hospital and its first administrator when the private registration code is configured. Requires the identity migration. |
| POST | `/api/auth/login` | Verifies credentials and issues an HttpOnly session cookie. Requires the identity migration. |
| POST | `/api/auth/logout` | Revokes the authenticated session and clears the cookie. Requires the identity migration. |
| GET | `/api/auth/me` | Returns the authenticated user and active hospital memberships. Requires the identity migration. |

All equipment queries use prepared statements. The current list supports status and overdue filters but does not yet implement server-side search, pagination, sorting controls, hospital scope, or CSV export. Do not add undocumented routes to OpenAPI until they exist and are tested.

The auth routes use bcryptjs password hashes, opaque random session tokens stored only as hashes, a 12-hour HttpOnly cookie, allowed-Origin checks on state-changing requests, and an in-process rate limiter. They have mocked boundary tests only; they have not been integration-tested against migrated tables. Set a private high-entropy `HOSPITAL_REGISTRATION_SECRET` to enable first-hospital onboarding.

## Tenant authorization requirement

Every future hospital-owned endpoint must derive the selected hospital from a validated session and confirm the user has membership. Do not trust a request body, query parameter, or header `hospital_id` without a server-side membership check.
