# MediTrack Architecture

## Current implementation

```mermaid
flowchart LR
  Browser[Next.js dashboard] -->|HTTP JSON| API[Express API]
  API -->|mysql2 prepared SQL| DB[(TiDB Cloud meditrack_db)]
```

The Next.js App Router frontend calls the Express API. The API validates equipment inputs with Zod, runs prepared SQL through a `mysql2/promise` pool, and computes maintenance overdue fields in SQL. The live `equipment` table currently contains 30 rows. The API has no authentication or hospital authorization yet, so it is a single inventory application and must not be treated as a multi-tenant service.

## Planned boundaries

The target design separates authentication, membership authorization, domain services, SQL repositories, and HTTP controllers. A hospital context must be resolved from the authenticated user's membership; a `hospital_id` supplied by a browser is never sufficient authorization. Every tenant-scoped read and write will verify membership server-side.

The target browser flow is public landing page → authenticated login → authorized hospital selection → hospital-scoped workspace. The current application does not implement those steps.

## Request flow

1. Express middleware handles security headers, CORS, and JSON parsing.
2. A route wraps its async controller so failures reach the central error handler.
3. Zod validates request input and query parameters.
4. Controllers execute parameterized SQL through the shared pool.
5. Responses use the existing success/error JSON envelope.

## Product boundary

MediTrack manages hospital equipment and facilities. The planned modules cover hospitals, departments, wards, beds, equipment, maintenance, and operational audit events. Patient diagnoses, medical histories, and clinical records are out of scope.

## Current limitations

- No users, sessions, login, roles, or tenant membership exists.
- Existing equipment rows have no hospital relationship.
- Beds, wards, maintenance tasks, reports, and activity history are not implemented.
- The frontend is currently an equipment dashboard with add/edit flows; it is not an authenticated SaaS workspace.
