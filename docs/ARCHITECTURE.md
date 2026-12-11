# MediTrack Architecture

## Current implementation

```mermaid
flowchart LR
  Citizen[Citizen / Family Browser] -->|Next.js App Router| Web[Public Discovery Frontend\n/, /maternity, /compare, /equipment, /hospitals/:slug]
  Web -->|Current Demo Mode| Sample[Illustrative India Sample Dataset]
  Web -.->|Future Public Read Feed| PublicAPI[Express GET /api/public/*]
  Staff[Future Hospital Portal] -.->|Session + RBAC| AdminAPI[Express /api/auth, /api/memberships, /api/equipment]
  PublicAPI -.->|mysql2 prepared SQL| DB[(TiDB Cloud MySQL)]
  AdminAPI -.->|mysql2 prepared SQL| DB
```

The Next.js App Router frontend serves public, read-only hospital discovery, maternity comparison, side-by-side INR cost comparison, 12-section hospital profiles, and 4-state equipment availability using clearly labeled illustrative sample data (`frontend/lib/hospital-demo-data.ts` and `frontend/lib/demo-data.ts`) while live TiDB connectivity (`ER_ACCESS_DENIED_ERROR`) and hospital directory onboarding remain pending.

Legacy operational routes (`/dashboard`, `/login`, `/register`, `/hospitals`, `/members`, `/equipment/new`, `/equipment/[id]/edit`) perform server-side redirects to `/` so no authentication wall or public mutation controls are exposed.

On the backend, Express validates inputs with Zod, enforces Helmet security headers and CORS origin allowlisting, provides `GET`-only `/api/public/*` discovery endpoints, and preserves session-gated `/api/auth`, `/api/memberships`, and `/api/equipment` routes.

## Product boundary

MediTrack focuses on hospital discovery, INR cost transparency, bed freshness tracking, maternity readiness, and biomedical equipment availability. Patient diagnoses, clinical notes, and medical histories are out of scope. MediTrack is not an emergency dispatch or reservation system.

## Current limitations

- Live TiDB Cloud access currently fails with `ER_ACCESS_DENIED_ERROR`, and migration `003_public_hospital_discovery.sql` has not been applied to TiDB.
- Frontend discovery currently uses illustrative sample data without verified phone numbers or street addresses.
- Map provider credentials (`NEXT_PUBLIC_MAP_PROVIDER`) are not configured; map view displays an honest integration placeholder.
- The authenticated Hospital Representative Portal for managing hospital profiles, beds, prices, and verification evidence is architecturally prepared on the backend and planned as a future milestone.
