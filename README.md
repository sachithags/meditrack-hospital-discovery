# MediTrack

**MediTrack** is a full-stack, citizen-focused hospital discovery, affordability comparison, maternity care, and equipment availability platform built with **Next.js (App Router)**, **React**, **TypeScript**, **Tailwind CSS**, **Express**, and **MySQL-compatible TiDB Cloud**.

Targeted initially at India, MediTrack enables ordinary families—especially low-income households, pregnant women, elderly patients, and caregivers—to discover nearby hospitals by city, locality, or 6-digit PIN code, compare estimated treatment costs in **INR (`₹`)**, review maternity/NICU/ICU/diagnostic facilities, inspect 4-state medical equipment readiness, and verify how fresh each hospital's bed and service data is.

> **Transparency & Safety Notice:** While live TiDB Cloud connectivity (`ER_ACCESS_DENIED_ERROR`) and real hospital directory onboarding are pending, the public frontend operates on clearly labeled illustrative sample data (`frontend/lib/hospital-demo-data.ts` and `frontend/lib/demo-data.ts`). MediTrack does **not** confirm real-time hospital bed availability or guaranteed pricing, and it is **not** an emergency response service, ambulance dispatch, or admission system. In a medical emergency or during labour, contact local emergency services or go to the nearest hospital immediately.

---

## Problem Statement & Motivation

In India, patients and families needing urgent or planned hospital care—such as maternity delivery, NICU support, ICU beds, or diagnostic imaging (MRI, CT, X-Ray)—often have to visit or call multiple hospitals individually to find out:
- Which nearby hospitals actually provide the required service or equipment,
- What the approximate INR cost range is (across Government, Charitable, Trust, and Private hospitals),
- Whether critical equipment is operational and available for patient use, and
- Whether bed information was verified recently or has gone stale.

MediTrack addresses this gap by organizing public hospital discovery, INR cost transparency, maternity comparisons, and time-bounded verification metadata into one accessible, mobile-first web platform.

---

## Key Features

1. **Location-First Hospital Discovery (`/`):**
   - Explicit-permission browser location (`Use my location`) plus manual Indian city, locality, and 6-digit PIN code search.
   - Unified search across hospital names, specialties, treatments, and equipment, paired with 8 one-tap example search prompts.
   - Filters for distance radius (`5 km`, `10 km`, `25 km`), ownership type (`Government`, `Private`, `Trust`, `Charitable`), specialty, INR cost range, bed verification status, equipment modality, and facility toggles (`Emergency`, `Maternity`, `NICU`, `ICU`, `Diagnostics`), plus 4 sort modes.
   - List / Map view toggle (`HospitalMapPlaceholder`) with transparent distance/locality rendering while map provider API keys are unconfigured.
2. **Dedicated Maternity Care Discovery (`/maternity`):**
   - Focused *"Find maternity hospitals near you."* workflow with prominent labour/emergency guidance.
   - Filters across 9 maternity capabilities (normal delivery, C-section, obstetrics & gynecology, labour rooms, emergency obstetric care, NICU, blood bank access, 24h maternity emergency, neonatal care).
   - Displays INR min–max estimates for normal delivery, C-section, consultation, and room charges alongside excluded services and government scheme notes.
3. **Side-by-Side Hospital Comparison (`/compare`):**
   - Compare up to **4 hospitals** side by side across 14 criteria (distance, ownership type, INR treatment costs, consultation/room charges, specialties, maternity, ICU/NICU, diagnostics, 4-state equipment availability, bed availability, government schemes, and last verification date), with responsive mobile comparison cards and an affordability safety disclaimer.
4. **Dedicated Hospital Details Pages (`/hospitals/[slug]`):**
   - 12-section profile pages generated for every hospital, covering address/map placeholder, contact confirmation status, specialties, 9-point maternity checklist, bed availability with automatic expiry, 4-state equipment access, INR cost ranges, schemes, and verification history.
5. **Equipment Availability & Preserved Inventory Monitor (`/equipment`):**
   - Search across 12 equipment types (`MRI`, `CT Scanner`, `X-Ray`, `Ultrasound`, `ECG`, `Ventilator`, `Infusion Pump`, `Defibrillator`, `Dialysis Machine`, `Anaesthesia Workstation`, `Patient Monitor`, `NICU Equipment`) with 4 distinct states (`available_for_patient_use`, `operational`, `exists_at_hospital`, `unverified`), alongside the preserved hospital equipment & maintenance monitor (`PublicDashboard`).
6. **Stale-Data Handling & Read-Only Public Security:**
   - Automatic verification expiry (`Verification expired`) hides outdated bed counts rather than displaying stale figures as live.
   - Public frontend routes expose zero `POST`, `PUT`, `PATCH`, or `DELETE` operations; legacy auth/admin UI routes (`/dashboard`, `/login`, `/register`, `/hospitals`, `/members`, `/equipment/new`, `/equipment/[id]/edit`) redirect to `/`.

---

## Technology Stack

- **Frontend:** Next.js `16.5.1` (App Router), React `19.3.1`, TypeScript `5.9.3`, Tailwind CSS `4.3.5`
- **Backend:** Node.js 20+, Express `5.3.0`, TypeScript `5.9.3`, Zod `4.6.7`, `mysql2/promise`, `bcryptjs`, `express-rate-limit`, Helmet, CORS, `dotenv`
- **Database:** MySQL 8-compatible TiDB Cloud (with TLS 1.2+ certificate verification and additive forward-only SQL migrations)
- **Testing & API Specification:** Jest `30`, Supertest `7`, OpenAPI `3.1.0` (`openapi.yaml`)

---

## Architecture

```mermaid
flowchart LR
  Citizen[Citizen / Coordinator Browser] -->|App Router UI| Frontend[Next.js Frontend\n/, /maternity, /compare, /equipment, /hospitals/:slug]
  Frontend -->|Current Sample Mode| SampleData[Illustrative India Sample Dataset\nfrontend/lib/hospital-demo-data.ts]
  Frontend -.->|Future Live Public Read Feed| PublicAPI[Express Public API\nGET /api/public/*]
  Staff[Future Hospital Portal] -.->|Authenticated Session + RBAC| AdminAPI[Express Preserved API\n/api/auth/*, /api/memberships/*, /api/equipment/*]
  PublicAPI -.->|Pending Live TiDB Access & 003 Migration| DB[(TiDB Cloud MySQL)]
  AdminAPI -.->|Prepared SQL| DB
```

---

## Project Folder Structure

```text
MediTrack/
├── backend/
│   ├── certs/                        # TiDB Cloud root CA setup instructions & public CA PEM
│   ├── sql/
│   │   ├── schema.sql                # Base equipment table
│   │   ├── seed.sql                  # Legacy equipment seed (do not run automatically)
│   │   └── migrations/
│   │       ├── 001_multihospital_foundation.sql
│   │       ├── 002_add_viewer_role.sql
│   │       └── 003_public_hospital_discovery.sql
│   ├── src/
│   │   ├── auth/                     # Password hashing & opaque session helpers
│   │   ├── controllers/              # auth, memberships, equipment, publicDiscovery
│   │   ├── middleware/               # auth, origin, errorHandler
│   │   ├── routes/                   # auth, memberships, equipment, publicDiscovery
│   │   ├── validators/               # Zod schemas
│   │   ├── app.ts                    # Express app configuration
│   │   ├── db.ts                     # TLS-verified mysql2 pool
│   │   └── migrate.ts                # Guarded migration planner/runner
│   ├── tests/                        # Jest + Supertest suites (mocked SQL pool)
│   └── .env.example / .env.migration.example
├── frontend/
│   ├── app/
│   │   ├── page.tsx                  # Hospital discovery homepage (/)
│   │   ├── maternity/page.tsx        # Dedicated maternity discovery (/maternity)
│   │   ├── compare/page.tsx          # Side-by-side comparison (/compare)
│   │   ├── equipment/page.tsx        # Equipment finder + preserved monitor (/equipment)
│   │   ├── hospitals/[slug]/page.tsx # 12-section hospital detail page
│   │   └── globals.css               # Design tokens & mobile-first responsive CSS
│   ├── components/                   # Discovery, compare, maternity, details, charts, verification UI
│   ├── lib/                          # hospital-types, hospital-demo-data, demo-data, compare-selection, map-provider, api
│   └── .env.example
├── docs/                             # ARCHITECTURE.md, DATABASE.md, API.md, DEPLOYMENT.md, SECURITY.md, DESIGN*.md
├── openapi.yaml                      # OpenAPI 3.1.0 specification
├── render.yaml                       # Render backend blueprint
├── PROJECT_ROADMAP.md
├── PROJECT_STATUS.md
└── README.md
```

---

## Database Design Overview

MediTrack preserves the original `equipment` table ([`backend/sql/schema.sql`](./backend/sql/schema.sql)) and adds versioned, forward-only migrations under [`backend/sql/migrations/`](./backend/sql/migrations):
- **`001_multihospital_foundation.sql` & `002_add_viewer_role.sql`:** Users, hospitals, departments, role-based memberships (`Hospital Admin`, `Hospital Manager`, `Department Manager`, `Staff`, `Viewer`), sessions, wards, beds, status histories, maintenance tasks, audit logs, and nullable `equipment.hospital_id`.
- **`003_public_hospital_discovery.sql`:** 9 additive public discovery tables (`verification_sources`, `hospital_profiles`, `hospital_locations`, `hospital_services`, `hospital_beds`, `bed_availability_updates`, `treatment_prices`, `equipment_availability`, `availability_history`) supporting Indian PIN codes, INR min–max cost ranges, bed freshness expiry, and 4-state equipment tracking without altering existing tables.

The migration runner (`npm run migrate:plan`) inspects migrations offline without opening a database connection. See [Database & Migration Plan](./docs/DATABASE.md) for full details.

---

## API Endpoint Documentation

Full request and response schemas are defined in [`openapi.yaml`](./openapi.yaml) and summarized in [`docs/API.md`](./docs/API.md).

### Public Read-Only Discovery Endpoints (`/api/public`)
| Method | Path | Purpose |
| --- | --- | --- |
| `GET` | `/api/public/hospitals` | Search & filter public hospitals by city/locality/PIN, coordinates/radius, ownership type, specialty, INR cost range, bed status, equipment modality, and sort order |
| `GET` | `/api/public/hospitals/:idOrSlug` | Retrieve full hospital profile with bed freshness, 4-state equipment, INR cost ranges, and `availability_history` |
| `GET` | `/api/public/maternity` | Search maternity-ready hospitals by normal delivery, C-section, NICU, blood bank access, and 24h emergency |
| `GET` | `/api/public/compare` | Compare 1 to 4 hospitals side by side (`?ids=...`) |
| `GET` | `/api/public/equipment` | Search 4-state equipment availability across hospitals by modality, city, PIN code, and access state |

### Preserved Operational & Auth Endpoints
| Method | Path | Purpose |
| --- | --- | --- |
| `GET` | `/health` | Lightweight API liveness probe (no database query required) |
| `GET` | `/ready` | Database readiness check (`SELECT 1`); returns `200` when connected or `503` when unavailable |
| `POST` | `/api/auth/register`, `/login`, `/logout` | Hospital administrator onboarding and session lifecycle |
| `GET` | `/api/auth/me` | Returns authenticated user and hospital memberships |
| `GET`/`POST`/`PATCH` | `/api/memberships` | Hospital Admin role & membership management |
| `GET`/`POST`/`PUT`/`DELETE` | `/api/equipment` | Authenticated, hospital-scoped equipment CRUD |

---

## Local Installation & Run Instructions

### 1. Frontend (runs standalone with illustrative sample data; no TiDB required)

```powershell
cd frontend
npm install
npm run lint
npm run build
npm run start
```

For development mode with hot reload:

```powershell
cd frontend
npm run dev
```

Open **http://localhost:3000/**

### 2. Backend (TypeScript build, offline migration plan & mocked tests)

```powershell
cd backend
npm install
npm run build
npm run migrate:plan
npm test
```

To start the Express API locally (requires a private `backend/.env` with valid TiDB credentials):

```powershell
cd backend
npm run dev
```

---

## Environment Configuration

Copy the `.env.example` templates locally—**never commit `.env` or `.env.migration` files**.

**Frontend (`frontend/.env.local`):**
- `NEXT_PUBLIC_API_URL` — Base URL of the Express API (default `http://localhost:4000`).
- `NEXT_PUBLIC_MAP_PROVIDER` — Optional public map provider flag (`none`, `osm`, `google`, `mappls`; default `none`). Keep private map API keys off the client bundle.

**Backend (`backend/.env`):**
- `DB_HOST`, `DB_PORT`, `DB_USER`, `DB_PASSWORD`, `DB_NAME` (`meditrack_db`), `DB_SSL` (`true` using `backend/certs/tidb-cloud-ca.pem`)
- `PORT` (`4000`), `CLIENT_URL` (`http://localhost:3000`), `NODE_ENV` (`development`)
- `HOSPITAL_REGISTRATION_SECRET` (private high-entropy onboarding code)

**Isolated Development Migrations (`backend/.env.migration`):**
- Targets `DB_NAME=meditrack_dev` with `MIGRATION_TARGET=development` and `NODE_ENV=development` (refuses `meditrack_db`).

---

## Testing & Build Results

- **Backend TypeScript build (`npm run build`):** Passed (`tsc`, 0 errors).
- **Backend Migration Plan (`npm run migrate:plan`):** Passed offline (`databaseConnectionOpened: false`, 3 migrations: `001`=17 statements, `002`=1 statement, `003`=9 statements).
- **Backend Automated Tests (`npm test`):** **6 test suites passed, 82 tests passed** using a mocked SQL pool (covers auth, memberships, equipment CRUD/tenancy, migration guards/parser, and public discovery endpoints).
- **Frontend TypeScript Check (`npm run lint`):** Passed (`tsc --noEmit`, 0 errors).
- **Frontend Production Build (`npm run build`):** Passed with all 20 App Router routes compiled cleanly.
- **Browser E2E & Responsive Verification:** Verified in headless Chrome across `/`, `/maternity`, `/compare`, `/equipment`, and `/hospitals/[slug]` at `360px`, `390px`, `768px`, and `1280px` with zero horizontal overflow, valid accessible labels, and passing Journeys A–D.

---

## Screenshots

*Screenshots are pending capture from a live browser review session and will be added after deployment or visual capture:*
- `[Placeholder] Homepage Hospital Discovery & Location Search (Desktop & 360px Mobile)`
- `[Placeholder] Dedicated Maternity Care Comparison (/maternity)`
- `[Placeholder] Side-by-Side 4-Hospital Affordability Comparison (/compare)`
- `[Placeholder] 12-Section Hospital Details & Verification History (/hospitals/[slug])`
- `[Placeholder] 4-State Equipment Availability Finder & Monitor (/equipment)`

---

## Deployment Status

**Not yet deployed.** Configuration templates are prepared in [`render.yaml`](./render.yaml) (Express API) and [`frontend/vercel.json`](./frontend/vercel.json) (Next.js App Router), and deployment steps are documented in [`docs/DEPLOYMENT.md`](./docs/DEPLOYMENT.md). No public Render or Vercel URL is claimed.

---

## Known Limitations & Future Improvements

1. **Illustrative Sample Data:** Displayed hospitals, localities, INR cost ranges, bed counts, and equipment records on the frontend are illustrative samples (`frontend/lib/hospital-demo-data.ts`). Verified street addresses and phone numbers are intentionally `null` rather than fabricated.
2. **Pending Live TiDB Integration:** Live TiDB access currently fails with `ER_ACCESS_DENIED_ERROR` and was left untouched. Migration `003_public_hospital_discovery.sql` has not been applied to TiDB yet.
3. **Map Provider Disabled / Placeholder:** `NEXT_PUBLIC_MAP_PROVIDER` is set to `none`; interactive map tiles and turn-by-turn directions await map provider credentials and verified hospital coordinates.
4. **Future Authenticated Hospital Representative Portal:** Planned behind strict role-based authentication (`backend/src/middleware/auth.ts`) so verified hospital staff can update beds, 4-state equipment access, and INR estimates with audit history—without exposing write endpoints publicly.
5. **No Real Patient Data:** MediTrack does not store or process patient medical records and is not certified for HIPAA or NABH compliance.

---

## Engineering Documentation

- [Project Status](./PROJECT_STATUS.md)
- [Project Roadmap](./PROJECT_ROADMAP.md)
- [Architecture](./docs/ARCHITECTURE.md)
- [Database & Migration Plan](./docs/DATABASE.md)
- [API Documentation](./docs/API.md)
- [Security Posture](./docs/SECURITY.md)
- [Deployment Guide](./docs/DEPLOYMENT.md)
- [Design System](./docs/DESIGN_SYSTEM.md)
