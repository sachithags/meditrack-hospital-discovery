# MediTrack API

The Express API uses the JSON envelopes documented in `openapi.yaml`. The current equipment routes still operate directly on the legacy `equipment` table. Authentication routes are implemented, but require the unapplied identity migration before they can operate against a database.

| Method | Path | Current behavior |
| --- | --- | --- |
| GET | `/health` | Runs `SELECT 1`; returns `{ "status": "ok" }` on success. |
| GET | `/api/equipment` | Requires a session and authorized `x-hospital-id`; lists only that hospital's equipment; supports `status` and `overdue=true`. |
| GET | `/api/equipment/:id` | Requires a session and authorized `x-hospital-id`; reads one item within that hospital. |
| POST | `/api/equipment` | Requires an authorized session and manager/admin role; sets hospital ownership on the server. |
| PUT | `/api/equipment/:id` | Requires an authorized session and manager/admin role; updates only within that hospital. |
| DELETE | `/api/equipment/:id` | Requires an authorized session and hospital administrator/manager role; deletes only within that hospital. |
| POST | `/api/auth/register` | Creates a hospital and its first administrator when the private registration code is configured. Requires the identity migration. |
| POST | `/api/auth/login` | Verifies credentials and issues an HttpOnly session cookie. Requires the identity migration. |
| POST | `/api/auth/logout` | Revokes the authenticated session and clears the cookie. Requires the identity migration. |
| GET | `/api/auth/me` | Returns the authenticated user and active hospital memberships. Requires the identity migration. |

All equipment queries use prepared statements and include the selected hospital ID. Department Managers are restricted to the department assigned to their membership. The current list supports status and overdue filters but does not yet implement server-side search, pagination, sorting controls, or CSV export. The equipment routes require the hospital migration to be applied; legacy rows with a NULL hospital ID are not exposed through these endpoints.

The auth routes use bcryptjs password hashes, opaque random session tokens stored only as hashes, a 12-hour HttpOnly cookie, allowed-Origin checks on state-changing requests, and an in-process rate limiter. Tests cover mocked route boundaries, missing/invalid sessions, missing membership, read-only role denial, and department scoping; they have not been integration-tested against migrated tables. Set a private high-entropy `HOSPITAL_REGISTRATION_SECRET` to enable first-hospital onboarding.

## Tenant authorization requirement

Every future hospital-owned endpoint must derive the selected hospital from a validated session and confirm the user has membership. Do not trust a request body, query parameter, or header `hospital_id` without a server-side membership check.
