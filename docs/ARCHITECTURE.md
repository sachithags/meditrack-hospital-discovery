# MediTrack Architecture

## Current implementation

```mermaid
flowchart LR
  Browser[Next.js dashboard] -->|HTTP JSON| API[Express API]
  API -->|mysql2 prepared SQL| DB[(TiDB Cloud meditrack_db)]
```

The Next.js App Router frontend calls the Express API with a server-issued session cookie. The API validates inputs with Zod, verifies sessions and hospital memberships, and executes prepared SQL through a `mysql2/promise` pool. Equipment reads and writes include the authorized `hospital_id`; Department Managers are further scoped to their assigned department. The migration adding identity and hospital tables has not been applied, so these flows are implemented but not yet database-integration-tested. The existing production `equipment` table has 30 rows and those legacy rows remain unassigned.

## Planned boundaries

The design separates authentication, membership authorization, domain services, SQL queries, and HTTP controllers. A hospital context is resolved from the authenticated user's membership; a `hospital_id` supplied by a browser is never sufficient authorization. Current equipment reads/writes verify membership server-side. Other future hospital-owned modules must use the same boundary.

The frontend now has a public landing page, login and onboarding forms, hospital selection, and a client-side session gate. It stores only the selected hospital ID in tab-scoped session storage; the API independently verifies membership on each request.

## Request flow

1. Express middleware handles security headers, CORS, and JSON parsing.
2. A route wraps its async controller so failures reach the central error handler.
3. Zod validates request input and query parameters.
4. Controllers execute parameterized SQL through the shared pool.
5. Responses use the existing success/error JSON envelope.

## Product boundary

MediTrack manages hospital equipment and facilities. The planned modules cover hospitals, departments, wards, beds, equipment, maintenance, and operational audit events. Patient diagnoses, medical histories, and clinical records are out of scope.

## Current limitations

- The identity and tenant tables exist only in unapplied migration files, so live login and tenant access remain unavailable pending an isolated migration and integration tests.
- Existing equipment rows have no hospital relationship until the approved nullable-column migration runs; they will remain unassigned and hidden from hospital-scoped queries.
- Beds, wards, maintenance tasks, reports, and activity history are not implemented.
- The frontend is currently an equipment dashboard with add/edit flows; it is not an authenticated SaaS workspace.
