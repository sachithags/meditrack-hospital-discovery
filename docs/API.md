# MediTrack API

The live API is Express and uses the existing JSON envelopes documented in `openapi.yaml`. All current routes operate on the single `equipment` table. No login, user, hospital, bed, ward, maintenance-task, or audit-log endpoint exists yet.

| Method | Path | Current behavior |
| --- | --- | --- |
| GET | `/health` | Runs `SELECT 1`; returns `{ "status": "ok" }` on success. |
| GET | `/api/equipment` | Lists equipment; supports `status` and `overdue=true`; overdue values and ordering are computed in SQL. |
| GET | `/api/equipment/:id` | Reads one equipment item. |
| POST | `/api/equipment` | Validates and creates an equipment item. |
| PUT | `/api/equipment/:id` | Validates and replaces equipment fields. |
| DELETE | `/api/equipment/:id` | Deletes an item. |

All equipment queries use prepared statements. The current list supports status and overdue filters but does not yet implement server-side search, pagination, sorting controls, hospital scope, or CSV export. Do not add undocumented routes to OpenAPI until they exist and are tested.

## Tenant authorization requirement

Every future hospital-owned endpoint must derive the selected hospital from a validated session and confirm the user has membership. Do not trust a request body, query parameter, or header `hospital_id` without a server-side membership check.
