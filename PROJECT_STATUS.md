# MediTrack Project Status

Last updated: 2026-12-11
Project name: MediTrack
Project directory: `C:\Users\Sachitha G S\Documents\Codex\2026-12-10\MediTrack`

## Milestone 10 — Documentation, Limitations & Final Handoff — 2026-12-11

### Completed across Milestones 1–10
- **Citizen hospital discovery & comparison platform (`frontend/`):**
  - `/` (`HospitalDiscoveryHome.tsx`): Location-first Indian hospital search (explicit-permission GPS + manual city/locality/PIN), 8 example searches, full filtering & sorting, List/Map toggle (`HospitalMapPlaceholder.tsx`), `"Add to compare"` tray, and emergency guidance.
  - `/maternity` (`MaternityDiscoveryView.tsx`): Dedicated *"Find maternity hospitals near you."* workflow covering all 9 maternity/NICU/blood-bank capabilities, INR delivery/C-section/consultation/room cost ranges, and prominent labour/emergency alert.
  - `/compare` (`HospitalCompareView.tsx`): Side-by-side comparison for up to 4 hospitals across 14 criteria with desktop matrix, mobile cards, and affordability safety notice.
  - `/hospitals/[slug]` (`HospitalDetailsView.tsx`): 12-section hospital profile pages with bed freshness expiry, 4-state equipment breakdown, INR cost ranges, scheme info, verification history, and map placeholder.
  - `/equipment` (`HospitalEquipmentFinder.tsx` + preserved `PublicDashboard.tsx`): Search across all 12 equipment types with explicit 4-state distinction alongside the preserved equipment monitoring & maintenance view.
  - `VerificationBadge.tsx` & `evaluateVerificationFreshness`: Automatic stale-data expiry (`Verification expired`) and suppression of outdated bed counts.
- **Database schema & read-only backend API (`backend/`):**
  - Prepared additive `003_public_hospital_discovery.sql` (9 new tables) without altering existing tables or running DDL on TiDB.
  - Implemented `GET`-only `/api/public/*` routes (`/hospitals`, `/hospitals/:idOrSlug`, `/maternity`, `/compare`, `/equipment`), Zod validators, `openapi.yaml` updates, and Jest/Supertest tests (`6 suites, 82 tests passed`).
- **Documentation (`README.md`, `PROJECT_STATUS.md`, `docs/DATABASE.md`):** Updated with full platform architecture, sample-data boundaries, verified test evidence, remaining limitations, and future authenticated hospital portal requirements.

### Remaining limitations & next steps
1. **Live TiDB connectivity (`ER_ACCESS_DENIED_ERROR`):** Restore verified TiDB credentials, approve running `003_public_hospital_discovery.sql` on `meditrack_dev` first, and connect `/api/public/*` to live verified records.
2. **Real hospital onboarding & portal:** Build authenticated hospital representative portal workflows behind existing `requireAuth`/`requireHospitalAccess` middleware so hospitals can submit verified addresses, contact numbers, bed updates, equipment availability, and INR pricing.
3. **Map provider credentials:** Configure `NEXT_PUBLIC_MAP_PROVIDER` and verified hospital coordinates when ready to enable interactive map tiles and turn-by-turn directions.
4. **Deployment & GitHub push:** Not executed; ready for final review when desired.

---

## Milestone 9 — End-to-End Journeys, Accessibility, Responsive & API Verification — 2026-12-11

### Verification completed
- **Backend (`backend/`):**
  - `npm run build` (`tsc`) — passed with 0 errors.
  - `npm run migrate:plan` — passed (`databaseConnectionOpened: false`, 3 migrations: `001`=17, `002`=1, `003`=9).
  - `npm test` (`jest --runInBand`) — **6 test suites passed, 82 tests passed** (mocked SQL pool).
- **Frontend (`frontend/`):**
  - `npm run lint` (`tsc --noEmit`) — passed with 0 errors.
  - `npm run build` (`next build`) — passed with all 20 routes compiled cleanly.
- **Headless Chrome E2E, Accessibility & Responsive Audit (`127.0.0.1:3012`):**
  - **Accessibility & viewports:** Verified `/`, `/maternity`, `/compare`, `/equipment`, and `/hospitals/sample-government-maternity-general-bengaluru` each have `1` `<h1>`, a `skip-link`, `0` unlabeled form controls, `0` runtime exceptions, and `overflow: false` at `360px`, `390px`, `768px`, and `1280px`.
  - **Journey A (Maternity):** `/maternity` PIN `560038` + `Normal delivery` + `C-section` + `NICU` returned 6 matching hospitals (`~0.1 km away`) with urgent labour warning.
  - **Journey B (Emergency):** `/` PIN `400012` + `Emergency services` returned Mumbai sample hospital (`~0 km away`) with emergency non-availability warning.
  - **Journey C (Equipment):** `/equipment` PIN `560034` + `MRI` returned 4 matching MRI records with 4 distinct availability states.
  - **Journey D (Comparison):** Selecting 3 hospitals on `/` opened `/compare` with 3 columns, 14 comparison rows, and the affordability safety disclaimer.
  - **Read-only route security:** Confirmed `/dashboard`, `/login`, `/register`, `/hospitals`, `/members`, `/equipment/new`, and `/equipment/1/edit` return HTTP `307` redirects.

### Next milestone
- **Milestone 10:** Finalize `README.md`, `PROJECT_STATUS.md`, and `docs/DATABASE.md` with completed functionality, limitations, and live TiDB/portal next steps.

---

## Milestone 8 — Verification Metadata, Freshness & Source Transparency — 2026-12-11

### Implemented
- **Unified freshness evaluator (`frontend/lib/hospital-demo-data.ts`):** Added `evaluateVerificationFreshness` and `VerificationFreshnessSummary` to evaluate source attribution, verification status (`Verified`, `Expired`, `Unverified`), last verified IST timestamp, expiry window, and confirmation requirements across all hospital, bed, equipment, and cost records.
- **Reusable `VerificationBadge` (`frontend/components/VerificationBadge.tsx`):** Displays verification status pills, source names, last verified timestamps, freshness windows, and `Hospital confirmation required` notices consistently across `/`, `/compare`, and `/hospitals/[slug]`.
- **Stale-data count suppression (`HospitalDetailsView.tsx`, `HospitalCompareView.tsx`):** Outdated bed records automatically transition to `Verification expired` and suppress stale available bed counts so expired snapshots are never presented as live availability.

### Verification completed (Milestone 8)
- `npm run lint` (`tsc --noEmit` in `frontend/`) — passed with 0 errors.
- `npm run build` (`next build` in `frontend/`) — passed with all 20 routes built cleanly.
- Headless Chrome verification (`127.0.0.1:3012`):
  - Verified 8 `VerificationBadge` boxes and confirmation tags render cleanly on `/` (`overflow: false`).
  - Verified `/hospitals/sample-trust-multispecialty-koramangala` displays `Available — verified` for fresh ICU beds (`5 of 20`) while marking expired General ward beds as `Verification expired` and suppressing the stale `18 of 60` bed count (`overflow: false` at `1280px` and `360px`).

### Next milestone
- **Milestone 9:** Comprehensive verification of responsive layouts (`360px`, `390px`, `768px`, `1280px`), accessibility checks, backend API & migration tests, and all 4 end-to-end citizen user journeys (Journeys A, B, C, and D).

---

## Milestone 7 — Location & Map Provider Integration Adapter — 2026-12-11

### Implemented
- **Map provider adapter (`frontend/lib/map-provider.ts`) & config template (`frontend/.env.example`):**
  - Checks `NEXT_PUBLIC_MAP_PROVIDER` (`'none' | 'osm' | 'google' | 'mappls'`) without exposing any API secrets in frontend source code.
  - `buildDirectionsUrl` returns external directions URLs only when a map provider is configured and verified hospital coordinates/addresses exist; returns `null` on unverified/illustrative coordinates.
- **List/Map toggle & placeholder (`frontend/components/HospitalMapPlaceholder.tsx`, `frontend/components/HospitalDiscoveryHome.tsx`, `frontend/components/HospitalDetailsView.tsx`):**
  - Added `List view` / `Map view` toggle alongside the distance radius filter (`5 km`, `10 km`, `25 km`).
  - Displays an honest map integration placeholder when no map API key is configured, showing structured distance and locality details without fabricating map tiles or pins.

### Verification completed (Milestone 7)
- `npm run lint` (`tsc --noEmit` in `frontend/`) — passed with 0 errors.
- `npm run build` (`next build` in `frontend/`) — passed with all 20 routes built cleanly.
- Headless Chrome verification (`127.0.0.1:3012`):
  - Verified PIN `560038` + `Within 10 km` radius + `Map view` toggle displays 4 matching hospitals (`~0.1 km away`), map integration placeholder notice, `Directions pending map setup`, and `overflow: false` across `1280px`, `768px`, `390px`, and `360px`.

### Next milestone
- **Milestone 8:** Verification metadata, stale-data handling, source transparency badges, and fresh-vs-expired visual indicators across all discovery, comparison, and details surfaces.

---

## Milestone 6 — Hospital-Connected Equipment Availability Integration — 2026-12-11

### Implemented
- **All 12 equipment modalities & 4-state search (`frontend/lib/hospital-demo-data.ts`):** Added `Patient Monitor` and `Infusion Pump` sample entries so all 12 modalities (`MRI`, `CT Scanner`, `X-Ray`, `Ultrasound`, `ECG`, `Ventilator`, `Infusion Pump`, `Defibrillator`, `Dialysis Machine`, `Anaesthesia Workstation`, `Patient Monitor`, `NICU Equipment`) are represented, along with `ALL_EQUIPMENT_MODALITIES` and `searchHospitalEquipment`.
- **Hospital Equipment Finder (`frontend/components/HospitalEquipmentFinder.tsx`) integrated on `/equipment` (`frontend/app/equipment/page.tsx`):**
  - Search by equipment/hospital, locality/PIN code, browser location permission, modality (all 12 types), and availability state (`available_for_patient_use`, `operational`, `exists_at_hospital`, `unverified`).
  - Separately displays `Exists at hospital`, `Operational`, `Available for patient use`, and `Last verified` on every card, with `"Add to compare"` and `/hospitals/[slug]` links.
  - Preserves the standalone `PublicDashboard` equipment monitoring & maintenance view cleanly below via `embedded` mode in `frontend/components/PublicDashboard.tsx`.

### Verification completed (Milestone 6)
- `npm run lint` (`tsc --noEmit` in `frontend/`) — passed with 0 errors.
- `npm run build` (`next build` in `frontend/`) — passed with all 20 routes built cleanly.
- Headless Chrome verification (`127.0.0.1:3012/equipment`):
  - Verified 12 modality options, 4 state options, 18 hospital equipment cards, single unified header, and preserved `PublicDashboard` below.
  - Verified Journey C (`MRI` + PIN `560034`) returns 4 MRI matches led by `1.5T Wide-Bore MRI Scanner` (`~0 km away`) with all 4 states clearly separated.
  - Verified `overflow: false` at `1280px`, `768px`, `390px`, and `360px`.

### Next milestone
- **Milestone 7:** Location & map integration adapter (list/map view toggle, radius search, safe map-provider directions link builder, and documented map-key integration placeholder without faking map tiles).

---

## Milestone 5 — Database Schema & Read-Only Public Discovery API — 2026-12-11

### Implemented
- **Additive SQL migration (`backend/sql/migrations/003_public_hospital_discovery.sql`):** Prepared without executing against any live TiDB database. Adds 9 additive tables referencing `hospitals(id)`, `equipment(id)`, and `users(id)` without dropping or altering `001` tables: `verification_sources`, `hospital_profiles`, `hospital_locations`, `hospital_services`, `hospital_beds`, `bed_availability_updates`, `treatment_prices`, `equipment_availability`, and `availability_history`.
- **Read-only public backend API (`backend/src/`):**
  - Validators: `backend/src/validators/publicDiscovery.ts` (Indian 6-digit `pinCode`, optional lat/lng/radius, ownership type, modality, cost range, bed status, sort options, 1–4 compare IDs).
  - Controller & routes: `backend/src/controllers/publicDiscovery.ts` and `backend/src/routes/publicDiscovery.ts`, mounted at `/api/public` in `backend/src/app.ts` (`GET`-only; zero public `POST`/`PUT`/`PATCH`/`DELETE` routes).
  - Endpoints: `GET /api/public/hospitals`, `GET /api/public/hospitals/:idOrSlug`, `GET /api/public/maternity`, `GET /api/public/compare`, and `GET /api/public/equipment`.
  - Automatic bed freshness handling (`resolveEffectiveBedStatus`) marks expired bed records as `Verification expired` and hides stale counts; `haversineKm` computes distances when coordinates are supplied.
- **OpenAPI & tests:** Updated `openapi.yaml` with `/api/public/*` paths; added `backend/tests/publicDiscovery.test.ts` and expanded `backend/tests/migrations.test.ts` to verify all 9 statements of `003_public_hospital_discovery.sql` parse via `parseMigrationOperation`.

### Verification completed (Milestone 5)
- `npm run build` (`tsc` in `backend/`) — passed with 0 errors.
- `npm run migrate:plan` (`backend/`) — passed (`databaseConnectionOpened: false`, 3 migrations listed: `001`=17, `002`=1, `003`=9).
- `npm test` (`jest --runInBand` in `backend/`) — **6 test suites passed, 82 tests passed** (mocked SQL pool; no live TiDB queries or writes executed).

### Next milestone
- **Milestone 6:** Connect hospital equipment availability across all 12+ modalities with 4-state clarity (`exists`, `operational`, `patient_access`, `unverified`) between `/`, `/equipment`, and `/hospitals/[slug]`.

---

## Milestone 4 — Side-by-Side Comparison & Maternity Discovery — 2026-12-11

### Implemented
- **Shared comparison state (`frontend/lib/compare-selection.ts`):** Persists up to 4 selected hospital IDs across `/`, `/maternity`, and `/compare` via `localStorage` and custom events, fixing synchronous rapid multi-selection by reading the latest stored selection before toggling.
- **Hospital affordability comparison (`/compare` via `frontend/app/compare/page.tsx` & `frontend/components/HospitalCompareView.tsx`):**
  - Side-by-side desktop table (14 rows covering distance, hospital type, INR treatment cost ranges with included/excluded services & source, consultation charges, room charges, specialties, maternity services, ICU/NICU, diagnostic facilities, 4-state equipment availability, bed availability, schemes accepted, last verification date, and confirmation actions) plus responsive mobile comparison cards.
  - Added illustrative consultation & room charge estimates to `frontend/lib/hospital-demo-data.ts` alongside `getHospitalChargeByCategory` and `getTreatmentCostByKeyword`.
  - Includes explicit safety disclaimer that lowest cost does not automatically indicate the safest care.
- **Dedicated maternity discovery & comparison (`/maternity` via `frontend/app/maternity/page.tsx` & `frontend/components/MaternityDiscoveryView.tsx`):**
  - Features *"Find maternity hospitals near you."*, a prominent labour/emergency alert, location/PIN search + explicit browser location detection, all 9 maternity service/facility filters (normal delivery, C-section, obstetrics & gynecology, labour/delivery rooms, emergency obstetric care, NICU, blood bank access, 24h maternity emergency, neonatal care), INR normal delivery & C-section ranges, consultation/room charges, scheme eligibility, bed verification status, and comparison selection.
- **Homepage compare tray (`frontend/components/HospitalDiscoveryHome.tsx`):** Added `"Add to compare"` buttons, floating comparison tray, and top navigation links to `/maternity` and `/compare`.

### Verification completed (Milestone 4)
- `npm run lint` (`tsc --noEmit` in `frontend/`) — passed with 0 errors.
- `npm run build` (`next build` in `frontend/`, run outside sandbox after repeated sandbox `EPERM` on `.segments` `mkdir`) — passed with all 20 routes (`/`, `/maternity`, `/compare`, `/equipment`, `/hospitals/[slug]`, etc.) compiled cleanly.
- Headless Chrome verification (`127.0.0.1:3012`):
  - Verified selecting 3 hospitals on `/` updates the floating tray (`3 of 4 hospitals selected for comparison`) and opens `/compare` with 3 columns and 14 rows (`overflow: false` at `1280px`, `768px`, `390px`, `360px` with 3 mobile cards).
  - Verified `/maternity` renders the heading, emergency alert, 8 initial cards, and PIN `560038` + `NICU` filtering (`6` cards, nearest `~0.1 km away`), with `overflow: false` across `1280px`, `768px`, `390px`, and `360px`.

### Next milestone
- **Milestone 5:** Scalable database schema migration (`003_public_hospital_discovery.sql`) and backend read-only public API endpoints (`/api/public/hospitals`, `/api/public/hospitals/:id`, `/api/public/maternity`, `/api/public/compare`, `/api/public/equipment`) with Zod validation and Jest/Supertest tests (without running DDL against the live database).

---

## Milestone 3 — Hospital Filtering, Sorting & Details Pages — 2026-12-11

### Implemented
- **Expanded illustrative India sample dataset (`frontend/lib/hospital-demo-data.ts`):** Added Chennai (`600003`) and Hyderabad (`500082`) entries (8 illustrative hospitals total across 5 Indian cities), plus `HospitalSearchFilters`, `HospitalSortOption`, `getVerifiedFacilityCoverageScore`, `getLowestEstimatedCostInr`, `getHospitalBySlug`, `getAllHospitalSpecialties`, and `getAllEquipmentModalities`.
- **Full filter & sort controls (`frontend/components/HospitalDiscoveryHome.tsx`):**
  - Filter by hospital type (`Government`, `Private`, `Trust`, `Charitable`), specialty, INR estimated cost range (`Under ₹10,000`, `₹10,000 – ₹30,000`, `Above ₹30,000`), bed availability, essential equipment modality, distance radius (`5 km`, `10 km`, `25 km` when location is set), and facility toggles (`Emergency services`, `Maternity services`, `NICU`, `ICU`, `Diagnostic facilities`).
  - Sort by `Nearest first`, `Lowest estimated cost (INR)`, `Highest verified facility coverage`, and `Recently verified availability`.
- **Dedicated Hospital Details Page (`frontend/app/hospitals/[slug]/page.tsx` & `frontend/components/HospitalDetailsView.tsx`):**
  - Statically generated (`generateStaticParams`) for all 8 hospital profiles with all 12 required sections: overview, address & location (with map placeholder notice), contact confirmation state, medical specialties, 9-point maternity & emergency checklist, bed availability with freshness check, 4-state equipment & diagnostics breakdown, INR cost ranges (included/excluded services + source), insurance/government schemes, verification history table, last updated timestamp, and navigation back to search.

### Verification completed (Milestone 3)
- `npm run lint` (`tsc --noEmit` in `frontend/`) — passed with 0 errors.
- `npm run build` (`next build` in `frontend/`) — passed with 18 static/SSG pages built cleanly.
- Headless Chrome verification (`127.0.0.1:3012`):
  - Verified 8 initial cards, Government filter (`4`), MRI equipment filter (`4`), and lowest-cost sort (`Sample Government General & Imaging Hospital — Park Town (Illustrative)`, `₹1,200 – ₹4,800`).
  - Verified navigation to `/hospitals/sample-government-hospital-park-town-chennai`, presence of all detail sections, and `overflow: false` at `1280px`, `768px`, `390px`, and `360px`.

### Next milestone
- **Milestone 4:** Side-by-side hospital affordability comparison (`/compare` + persistent selection tray for up to 4 hospitals) and dedicated maternity discovery & comparison workflow (`/maternity`).

---

## Milestone 2 — Hospital Search & Discovery Homepage — 2026-12-11

### Implemented
- **Domain types & illustrative India sample dataset:** Created `frontend/lib/hospital-types.ts` and `frontend/lib/hospital-demo-data.ts` modeling 6 illustrative Indian hospitals across Bengaluru (`560002`, `560038`, `560034`, `560010`), Mumbai (`400012`), and New Delhi (`110029`), covering `Government`, `Charitable`, `Trust`, and `Private` types, INR (`₹`) cost ranges, bed verification/expiry logic (`effectiveBedStatus`), and 4-state equipment access (`equipmentAccessLabel`).
- **Hospital discovery homepage (`/`):** Created `frontend/components/HospitalDiscoveryHome.tsx` and wired `frontend/app/page.tsx` with:
  - Heading *"Find the right hospital near you."* and subtitle *"Compare nearby hospitals by services, estimated costs, facilities and availability."*
  - Explicit-permission browser geolocation (`Use my location`), manual city/locality/PIN code search, and unified hospital/service/treatment/equipment search.
  - All 8 clickable example searches and a dedicated *"Find maternity hospitals near you."* section with labour/emergency guidance.
  - Responsive hospital discovery cards and an accessible summary detail modal without fabricated ratings, reviews, phone numbers, or live bed claims.
- **Preserved equipment monitor:** Moved the existing `PublicDashboard` equipment monitoring view to `frontend/app/equipment/page.tsx` (`/equipment`) and linked it from the header and About section.

### Verification completed (Milestone 2)
- `npm run lint` (`tsc --noEmit` in `frontend/`) — passed with 0 errors.
- `npm run build` (`next build` in `frontend/`) — passed with all 10 routes (`/`, `/equipment`, `/dashboard`, etc.) built cleanly.
- Headless Chrome verification against `next start` (`127.0.0.1:3012`):
  - Verified `/` heading, subtitle, maternity heading, 6 cards, 8 example search chips, and `overflow: false` at `1280px`.
  - Verified PIN `560038` location matching (`Sample Seva Charitable Maternity & Care Center (Illustrative)`, `~0.1 km away`), MRI example chip (`3` cards), and detail modal opening/closing.
  - Verified `overflow: false` at `768px`, `390px`, and `360px`, and verified `/equipment` renders cleanly with `overflow360: false`.

### Next milestone
- **Milestone 3:** Full hospital listing filters, sorting options, and dedicated `/hospitals/[slug]` hospital details pages.

---

## Milestone 1 — Codebase Audit & Platform Transformation Plan — 2026-12-11

### Inspection summary
- **Frontend (`frontend/`):** Next.js 16.5.1 (App Router), React 19.3.1, TypeScript 5.9.3, Tailwind CSS 4.3.5. Currently serves a read-only equipment information page (`PublicDashboard.tsx`, `DashboardCharts.tsx`, `MaintenanceOverview.tsx`) backed by `frontend/lib/demo-data.ts` (24 sample equipment items). `frontend/.env.example` contains only `NEXT_PUBLIC_API_URL`; no map provider API keys or SDKs are configured.
- **Backend (`backend/`):** Express 5, TypeScript, `mysql2/promise`, Zod, Helmet, CORS, `bcryptjs`, `express-rate-limit`. Verified `npm run build` (`tsc`) and `npm test` (`jest --runInBand`: 5 suites, 73 mocked tests passing). Routes currently cover `/health`, `/api/auth/*`, `/api/memberships/*`, and session/hospital-scoped `/api/equipment/*`. No public hospital discovery, maternity, bed availability, cost comparison, or verification-source endpoints exist yet.
- **Database & migrations (`backend/sql/`):** Base `equipment` table in `schema.sql`; additive migrations `001_multihospital_foundation.sql` (users, hospitals, departments, memberships, sessions, login attempts, wards, beds, bed history, `equipment.hospital_id`, equipment history, maintenance tasks, audit logs) and `002_add_viewer_role.sql` (Viewer role). Migrations have been applied only to isolated `meditrack_dev` per earlier logs; production `meditrack_db` remains unmigrated and live TiDB connectivity is treated as unavailable (`ER_ACCESS_DENIED_ERROR`). No database writes or DDL were executed in Milestone 1.
- **Gap summary:** `hospitals` and `equipment` lack Indian locality/PIN/geolocation indexing, hospital ownership types (`Government`, `Private`, `Trust`, `Charitable`), structured bed-category freshness/verification fields, INR treatment cost ranges (`min`/`max`, included/excluded services, scheme acceptance), four-state equipment availability (`exists`, `operational`, `patient_access`, `unverified`), verification sources, and citizen discovery/comparison/maternity/hospital-detail UI routes.

### Milestone status
- **Milestone 1 (Inspection & Implementation Plan):** Completed; awaiting confirmation to begin Milestone 2 (Homepage redesign for hospital search & discovery).

---

## Public Read-Only Dashboard & Citizen-Friendly UX Redesign — 2026-12-11

### Architecture & public access
- **Homepage `/` opens directly to the public equipment information view:** `frontend/app/page.tsx` renders `PublicDashboard`, and `frontend/app/layout.tsx` does not wrap routes in `AuthGate`.
- **Read-only security posture:** Removed public login/register links, authentication redirects, and write/admin UI from the public experience. Legacy routes (`/dashboard`, `/login`, `/register`, `/hospitals`, `/members`, `/equipment/new`, `/equipment/[id]/edit`) perform server-side `redirect('/')`.
- **Backend preservation:** All existing files under `backend/` were preserved untouched; no TiDB queries, migrations, or seed scripts were executed.

### Sample data & transparency
- `frontend/lib/demo-data.ts` holds 24 illustrative equipment records (`SAMPLE-*` reference IDs, illustrative sample hospital names, facility departments/locations, last maintenance dates, next service dates, and `HospitalDirectoryInfo` placeholder types for future verified addresses/contact details).
- Removed repetitive `DEMO DATA` badges, the oversized header disclaimer, technical jargon, and fake local refresh timestamps.
- Kept one clear, subtle notice near the title (*"Sample information — not live hospital availability."*), a clear non-emergency notice (*"For emergencies, contact your local emergency services or the hospital directly. This website does not confirm real-time equipment availability."*), and an explanation in the About section.

### Reorganized 6-section flow
1. **Simple introduction and search:** Sticky header navigation (with mobile menu drawer), clear title (*"Find information about essential medical equipment"*), prominent search across equipment name, category, hospital name, department, and location, plus quick category chips and emergency guidance.
2. **Equipment category overview:** Plain-language category cards (`MRI Scanners`, `Ventilators`, `ECG Monitors`, `X-Ray Systems`, `Critical Care & Support`) with calculated counts and a secondary category distribution bar chart (`DashboardCharts.tsx`).
3. **Equipment status summary:** Four calculated cards (`Total equipment`: 24, `Equipment available`: 11, `Currently in use`: 9, `Under maintenance`: 4) using plain status explanations and a secondary status breakdown chart.
4. **Equipment list with filters:** Search, category, status, and maintenance schedule filters, responsive desktop table + mobile cards, and an accessible detail modal showing hospital name, department, facility location, last maintenance date, next service date, notes, and an honest unverified-hospital-contact notice.
5. **Maintenance information (`MaintenanceOverview.tsx`):** Tiered maintenance counts (overdue, due within 14 days, scheduled later) and clickable upcoming/overdue items.
6. **About MediTrack and data limitations:** Explains the illustrative sample dataset, non-emergency/non-booking scope, and planned hospital-connected directory features.

### Verification completed (latest)
- Frontend TypeScript check (`npm run lint` / `tsc --noEmit`) — passed with zero errors.
- Frontend production build (`npm run build`) — passed with all 9 routes built cleanly.
- Headless Chrome verification against `next start` (`127.0.0.1:3012`):
  - Verified homepage renders the new heading, subtitle, sample-data notice, emergency guidance, zero `DEMO DATA` badges, and consistent calculated status counts (`24`, `11`, `9`, `4`).
  - Verified live search (`Ventilator` → 6 rows), status filter (`Available` → 11 rows), and filter reset (24 rows).
  - Verified detail modal open/close, status explanation, and unverified hospital contact notice.
  - Verified responsive layouts with zero horizontal overflow at `1280px`, `768px`, `390px`, and `360px` (including mobile cards, mobile navigation drawer with 5 links, and modal fit at `360px`).
- Backend was not modified in this increment.

### Remaining limitations & features needing real hospital data
- **Pending live TiDB integration:** Live TiDB connection currently fails with `ER_ACCESS_DENIED_ERROR` and was intentionally not modified.
- **Verified hospital directory & contact actions:** Verified hospital addresses, phone numbers, live availability timestamps, and location-based hospital discovery require real hospital directory data and currently display an honest empty-state notice instead of fabricated contact details.
- **No deployment or remote push:** Local verification only; Render/Vercel deployment and GitHub push remain unexecuted.

---

## Existing files (baseline inventory)

- Backend: `backend/package.json`, `backend/package-lock.json`, `backend/tsconfig.json`, `backend/.env.example`, `backend/sql/schema.sql`, `backend/sql/seed.sql`
- Backend source: Express app/database, equipment and auth controllers/routes, password/session helpers, auth/origin/error middleware, validators, and guarded migration runner.
- Backend tests: equipment routes, auth/authorization boundaries, and migration safety (`backend/tests/`).
- Frontend: `frontend/package.json`, `frontend/package-lock.json`, `frontend/.env.example`, `frontend/tsconfig.json`, `frontend/next.config.ts`, `frontend/postcss.config.mjs`, `frontend/next-env.d.ts`, `frontend/vercel.json`
- Frontend source: landing, login, hospital registration/selection, protected dashboard, equipment forms, auth gate, reusable components, and API client.
- Root docs/config: `README.md`, `openapi.yaml`, `render.yaml`, `.gitignore`, `PROJECT_STATUS.md`
- Engineering docs: `docs/ARCHITECTURE.md`, `docs/DATABASE.md`, `docs/API.md`, `docs/DEPLOYMENT.md`, `docs/SECURITY.md`, `docs/DESIGN.md`
- Planning/design docs: `PROJECT_ROADMAP.md`, `docs/DESIGN_SYSTEM.md`

## Completed components

- The existing `equipment` schema has a unique serial number and the `idx_status` and `idx_maintenance_due` indexes.
- `seed.sql` contains 30 distinct serial numbers. It ends with `ON DUPLICATE KEY UPDATE`; rerunning it can update existing rows with those serials. It has not been run during this project work.
- Backend API implements health, authentication, and equipment routes. Equipment routes require a valid session and active membership for the supplied hospital context; every equipment query is scoped by `hospital_id`, and Department Managers are restricted to their assigned department.
- Authentication routes now exist for hospital administrator onboarding, login, logout, and current-user membership discovery. They use bcryptjs password hashing, hashed opaque session tokens, HttpOnly cookies, allowed-Origin checks, and rate limiting. These routes require the additive identity migration and `HOSPITAL_REGISTRATION_SECRET`; neither the migration nor any onboarding write has been run against TiDB.
- Backend tests use Jest and Supertest with a mocked pool; they do not contact or mutate TiDB.
- Frontend dashboard retrieves records from the API and includes summary statistics, search, filters, add/edit forms, delete confirmation, loading/error states, and responsive styling.
- API response types now reflect nullable `status`, `created_at`, and `updated_at` columns; a legacy null status is rendered as “Not set.” This was fixed in application code without a database migration.
- README, OpenAPI description, Render Blueprint, Vercel config, and secret/build artifact ignore rules are present.
- Git is on branch `main`; this increment is recorded in `c862e99` (`feat(tenancy): secure equipment workflows and add auth UI`). No remote is configured and nothing has been pushed.

## Verification completed

- Backend: `npm test -- --runInBand` — 31 tests passed after local loopback access was enabled. Tests use a mocked SQL pool and do not verify database-backed auth.
- Backend: `npm run build` — passed.
- Backend: `npm run migrate:plan` — passed; two migrations and 14 statements were listed without opening a database connection.
- Frontend: `npm run lint` (TypeScript check) — passed.
- Frontend: `npm run build` — passed after limiting Next.js build workers to two to avoid Windows workspace `EPERM` during parallel `.next` folder creation; routes include `/`, `/login`, `/register`, `/hospitals`, `/dashboard`, and equipment forms.
- OpenAPI YAML parses successfully.
- Backend `npm audit --omit=dev` — zero reported vulnerabilities. A root-level audit was inapplicable because the root has no lockfile.
- Root ignore rules exclude `.env` files, `node_modules`, `.next`, `dist`, coverage, and TypeScript build info.

## Missing or unverified

- Authentication and tenant-scoped equipment code have not been exercised against migrated database tables. No isolated DB integration test or browser test has run.
- Backend modules for departments, wards, beds, maintenance tasks, audit/activity, dashboard metrics, reports, and CSV export.
- CRUD writes against TiDB; writes remain intentionally untested pending explicit approval.
- Browser CRUD flow using the live database.
- GitHub remote, push, deployment account access, and public deployments.

## Errors and risks found

- The initial `.env.example` used `meditrack`; it has been corrected to the required existing database name `meditrack_db`.
- A fresh TiDB connection with verified TLS succeeded on 2026-12-11. Read-only inspection confirmed `meditrack_db`, the `equipment` table, and 30 records. Live GET API checks also succeeded.
- The live schema permits NULL for `status`, `created_at`, and `updated_at`. Backend and frontend response types now model those fields as nullable; write validators still require a valid status for new/updated records.
- The seed upsert can overwrite fields on rows that share a seed serial number; avoid rerunning it against the existing database without reviewing the impact.
- The current code requires migrations before auth and hospital-scoped equipment routes can query identity/hospital data. Do not deploy until isolated migration and database-backed security tests pass.
- `.env.migration` is absent. Root `.env` and `backend/.env` exist and are ignored by Git; their contents were not displayed or changed during inspection.
- Production backup/migration, live CRUD, tenant integration, browser journeys, and deployment remain unverified.

## Remaining implementation steps

1. Create an isolated TiDB development database named `meditrack_dev` (not `meditrack_db`) and configure ignored `backend/.env.migration` from its example; never share credentials in chat.
2. Explicitly approve running migrations against that isolated development database, then validate auth, roles, and tenant isolation with DB-backed tests.
3. Implement department, ward, bed, maintenance, audit, reports, and CSV modules with integration tests.
4. Complete browser tests, security review, OpenAPI/docs, and cross-site cookie configuration verification.
5. Before production DDL, provide exact SQL, verified backup, recovery plan, and legacy-row impact for separate approval. Keep the 30 existing rows unassigned until the real hospital owner is identified.
6. Provide a GitHub repository URL before remote configuration/push; authorize platform account actions before deployment.

## Deployment status

Not deployed. Render and Vercel configuration files are prepared; there are no account connections, deployment records, or public URLs.

## Current workspace inspection and tenant/auth increment — 2026-12-11

- Inspected the current source tree, project status/roadmap, README and engineering docs, SQL/migration files and runner, app configs, package manifests, tests, Git history, and working tree. Branch `main`; latest committed revision at the start was `4526f8a`; no remote. The tree was clean before this increment.
- `.env` and `backend/.env` exist and are ignored; `backend/.env.migration` does not exist. The CA file is present. No environment values were printed or changed.
- Previous read-only TiDB verification (recorded above) found `meditrack_db.equipment` with 30 rows. This turn did not reconnect or re-query production. No database writes or DDL were run.
- Added forward-only `002_add_viewer_role.sql`. `npm run migrate:plan` lists migrations 001 and 002 (14 statements) and reports no connection opened. The development migration was not run because isolated config and approval are unavailable.
- Secured equipment routes with required sessions and membership checks; equipment SQL now includes hospital scope, and Department Managers are constrained to their membership department. Route tests cover missing/invalid sessions, missing membership, Viewer write denial, and department-scoped reads. Legacy rows with `hospital_id IS NULL` do not appear in tenant-scoped queries.
- Added public landing, login, first-hospital registration, hospital selection, protected workspace guard, cookie-aware API requests, and role-aware equipment controls. Hospital selection is stored in tab-scoped `sessionStorage`; the backend verifies membership on every API request.
- Backend verification: 27 Jest/Supertest tests passed (mocked SQL only); TypeScript build passed; migration plan passed. Frontend TypeScript check and production build passed. OpenAPI YAML parses. Backend production dependency audit reports zero vulnerabilities.
- Full backend dependency audit currently reports 18 moderate findings in development/test transitive dependencies; frontend audit reports zero vulnerabilities. No forced dependency downgrade was applied.
- These flows are not database-integrated or browser-tested. Until the isolated migration is applied and tested, identity tables do not exist in the current DB and the new auth/equipment routes cannot be used there. Production deployment remains blocked until integration and cross-tenant tests pass.
- Highest-priority next action: create a separate TiDB database named `meditrack_dev`, configure ignored `backend/.env.migration` with that isolated endpoint and `MIGRATION_TARGET=development`, then provide explicit approval before the guarded migration is executed. Never use `meditrack_db` for this test.
- Remaining app modules: departments, wards, beds, maintenance tasks/history, immutable audit/activity views, dashboard statistics, CSV exports, and user/role administration. No deployment or GitHub push was performed.

## Development migration readiness review — 2026-12-11

- Current branch is `main`; the repository was clean at review start, latest commit `7995b32`, no remote configured.
- The local `backend/.env.migration` file is absent. The actual template filename is `backend/.env.migration.example` (the alternate name `backend.env.migration.example` does not exist). Root `.env`, `backend/.env`, and the missing migration config path are Git-ignored. No credential values were displayed or changed.
- Tightened the guard so it reads expected values from the migration file itself, requires exactly `DB_NAME=meditrack_dev`, `NODE_ENV=development`, `MIGRATION_TARGET=development`, `DB_SSL=true`, non-empty host/port/user/password, and a valid port. It no longer accepts another `_dev`, `_test`, or `_staging` database. After connecting, it also compares `SELECT DATABASE()` to the exact target before DDL.
- Migration plan reports 001 with 13 SQL statements and 002 with 1 SQL statement (14 total). `schema_migrations` is additionally created by the runner before applying the listed files. The plan command reported `databaseConnectionOpened: false`.
- Migration 001 creates 12 tables: users, hospitals, departments, user_hospital_memberships, sessions, auth_login_attempts, wards, beds, bed_status_history, equipment_status_history, maintenance_tasks, and audit_logs. It adds the nullable `equipment.hospital_id`, composite unique/index keys, hospital FK, and `Out of Service` enum value while preserving status nullability/default. Existing equipment is not updated or assigned.
- Migration 002 extends the membership role enum with `Viewer`; it does not update existing membership rows.
- The DDL is forward-only and not transactionally reversible. The ledger records migration version plus checksum; same-checksum runs skip, changed checksums stop. CREATE TABLE statements are `IF NOT EXISTS`; partial equipment ALTER state is detected and stops for manual inspection. Recovery for a failed DDL sequence is inspect/fix and rerun on the isolated development database, or restore a known pre-migration development backup; no automatic rollback script exists.
- TiDB Cloud foreign keys have version-dependent enforcement: official TiDB documentation states FK support starts at 6.6 and becomes GA at 8.5. The cluster version is not verified in this turn, so FK behavior must be checked against the dev cluster before approving the migration.
- Verification: backend tests 31/31 passed, TypeScript build passed, and migration plan passed. No connection, DDL, migration, seed, or production query/write was run.
- STOP condition: migration was not run. Next, create/configure `meditrack_dev` and `backend/.env.migration`, then review and explicitly approve applying migrations only to that database.

## Historical milestone log

Notes below capture the findings and code state on the date in each heading. Newer current-state findings above supersede statements in earlier entries.

## Database connection milestone — 2026-12-10

- `backend/.env` exists. Dotenv parsed it successfully; all six required DB variables were present. The database name matched `meditrack_db`, and TLS was enabled. Secret values were not printed.
- `.gitignore` matches `backend/.env`; `git ls-files` confirms it is not tracked.
- `backend/src/db.ts` imports `dotenv/config`, creates a `mysql2/promise` pool, and enables TLS 1.2+ with certificate verification when `DB_SSL=true`.
- The latest safe config diagnostic found all required variables; no duplicate required keys, edge whitespace, unbalanced quotes, or unquoted password comment marker. `DB_HOST` is a plain hostname (no scheme, slash, userinfo, port suffix, or whitespace), and `DB_PORT` is 4000.
- The pool received host, port, username, and password exactly as parsed from `.env`; comparisons were boolean-only and no values were printed. The diagnostic cannot determine whether the provided credential itself was copied correctly.
- TLS checks passed: `DB_SSL=true`, TLS 1.2+ minimum, and certificate verification remains enabled.
- A prior read-only attempt returned `ER_ACCESS_DENIED_ERROR`, which indicates authentication/account access was rejected but does not distinguish a wrong credential from account or host restrictions.
- A hostname lookup initially returned `ENOTFOUND` before network permission was granted; it succeeded after network access was granted. The earlier `ENOTFOUND` was therefore consistent with execution-environment network restrictions and is not evidence of a hostname typo.
- The hostname format is clean and `DB_PORT=4000`; the pool receives host/port and username/password unchanged. The prompt did not include the actual host or username shown in the Connect dialog, so exact equality with those dialog values could not be checked. Compare `DB_USER` locally with the Connect-dialog user; prefix requirements depend on the endpoint model.
- `backend/src/db.ts` now reads the CA from `backend/certs/tidb-cloud-ca.pem` using a path resolved relative to the source/build directory. It retains `rejectUnauthorized: true` and TLS 1.2+. The file is absent, so no connection was attempted with this CA configuration.
- Backend TypeScript build passed after this change. The first mocked test invocation was blocked by loopback `EACCES`; after local network capability was granted, all 13 mocked Jest/Supertest tests passed. Those tests did not contact TiDB.
- TiDB Cloud connection guidance is endpoint- and plan-specific. Use the host, port, and username shown in the cluster's Connect dialog; for shared public endpoints, verify whether that dialog requires an instance-specific username prefix. Verify the allowed public IP/network rule for the machine running the backend.
- No database query succeeded; table existence, live columns/indexes, records, and serial uniqueness remain unverified. No INSERT, UPDATE, DELETE, schema change, or seed execution occurred.
- Next step: download the CA certificate to `backend/certs/tidb-cloud-ca.pem`. Then compare `DB_HOST`, `DB_PORT`, and `DB_USER` with the exact endpoint/user in the Connect dialog, confirm public/private connectivity and allowed egress IP, and retry read-only. Keep TLS verification enabled. Once the query succeeds, inspect schema and data; ask for approval before any CRUD write test.

## TiDB connection troubleshooting update — 2026-12-10

- Rechecked `backend/.env` without printing values: the file exists; dotenv loaded all six expected database variables (`DB_HOST`, `DB_PORT`, `DB_USER`, `DB_PASSWORD`, `DB_NAME`, `DB_SSL`). No edge whitespace or unbalanced quote formatting was detected. `DB_NAME` is `meditrack_db`; `DB_SSL` is `true`; the port is 4000.
- Safe DNS lookup of the configured host succeeded. The host format is valid, but the literal host and username from the Connect dialog were not included in the request, so exact value-by-value comparison is still required locally.
- `backend/src/db.ts` passes the dotenv host, port, user, and password directly to mysql2. TLS uses the downloaded CA file with TLS 1.2 minimum and `rejectUnauthorized: true`; certificate verification has not been disabled.
- The required certificate is absent at `backend/certs/tidb-cloud-ca.pem`. Because it is absent, no TLS database connection was attempted in this update. The earlier sanitized connection attempt returned `ER_ACCESS_DENIED_ERROR`; it did not identify whether the cause was a wrong credential, missing username prefix, account grants, or a source/network restriction.
- No database query succeeded. `SELECT DATABASE()`, `SHOW TABLES`, `DESCRIBE equipment`, record count/sample queries, and live API GET checks remain unverified. No database writes, schema changes, or seed execution occurred.
- Backend build passed after the CA-loading change, and the 13 mocked API tests passed after local test-network permission was granted; those tests do not verify TiDB connectivity.
- Next action: save the TiDB Cloud CA download as `backend/certs/tidb-cloud-ca.pem`; compare the local host, port, and username with the Connect dialog (including any plan-specific username prefix); then retry a certificate-verified read-only connection. Only after that succeeds can live GET endpoint checks run. CRUD writes still require explicit approval.

## TiDB Connect details checked — 2026-12-10

- Compared `.env` locally with the supplied Connect dialog without displaying values: host, port, username, database name, and SSL flag all match. The password is present and was left unchanged. No `.env` correction was needed.
- `.gitignore` excludes `.env`; Git confirms `backend/.env` is ignored and is not tracked.
- `backend/certs/` exists, but `backend/certs/tidb-cloud-ca.pem` is missing. The database connection test was stopped here as requested; no connection attempt or SQL query was made.
- `backend/src/db.ts` resolves the certificate relative to its module directory, which resolves to `backend/certs/tidb-cloud-ca.pem` in both `backend/src` development execution and `backend/dist` compiled execution. It uses TLS 1.2 minimum and `rejectUnauthorized: true`.
- DNS had resolved successfully in the prior safe lookup. TCP connectivity, fresh authentication, database/table checks, record count/sample, and live GET API checks remain unverified. The prior sanitized connection failure was `ER_ACCESS_DENIED_ERROR`.
- Required next step: download the CA certificate from this cluster's TiDB Cloud Connect dialog and place it at `backend/certs/tidb-cloud-ca.pem`. Then retry DNS/TCP and a certificate-verified read-only connection before running any live API GET checks. No database writes or deployment were performed.

## TiDB read-only connection attempt — 2026-12-11

- `.env` still matches the supplied Connect host, port, username, database, and SSL setting. The password is present and was not displayed or changed. `backend/.env` remains ignored and untracked.
- The expected CA filename was missing, but a readable, non-empty, current PEM CA certificate was present as `backend/certs/isrgrootx1.pem`. Preserved that original and copied it to `backend/certs/tidb-cloud-ca.pem`, which is the path used by the application.
- Certificate parsing passed: PEM/X.509 parse succeeded, it is marked as a CA, and it is within its validity dates. The code retains TLS 1.2 minimum and `rejectUnauthorized: true`.
- The source and compiled module paths resolve to the same certificate under `backend/certs/`. `npm run build` passed. Both development and compiled mysql2 pools loaded and attempted a read-only query through the configured pool.
- DNS resolution succeeded and TCP to port 4000 connected.
- The actual MySQL response was sanitized as `ER_ACCESS_DENIED_ERROR`, SQLSTATE `28000`, errno `1045`. No database query succeeded. This confirms the server rejected authentication; it does not by itself distinguish a wrong password from an account/authentication or source-access restriction. The supplied username has the expected instance-prefix form for a shared Starter/Essential endpoint, but account permissions cannot be inspected until authentication succeeds.
- Live GET checks against the running backend returned HTTP 500 `INTERNAL` for `/health`, `/api/equipment`, `/api/equipment/1`, `/api/equipment?status=Available`, and `/api/equipment?overdue=true`, because the backing queries could not authenticate. They did not return mock records.
- `SHOW TABLES`, `DESCRIBE equipment`, `SELECT COUNT(*)`, and sample retrieval were not reached. The actual database schema and record count therefore remain unverified, and no schema-to-live-query comparison is possible yet. No database writes, seed scripts, or deployments were run.
- Next troubleshooting: verify privately that the stored password is the current password for the TiDB root account shown in the Connect dialog; confirm the public endpoint IP access rule includes the egress IP of the machine running this backend; and confirm the Connect dialog's connection method/endpoint model matches this cluster. Retry read-only checks after correcting any mismatch. Do not change the database password or create a user as part of this diagnostic.

## Fresh credential retry — 2026-12-11

- `backend/.env` exists. In a fresh Node process, dotenv loaded all six database variables. Host, port, username, database, and SSL values matched the provided Connect settings; password was non-empty. The password was not printed, overwritten, or hashed for display.
- A safe format check found no unbalanced quotes, edge whitespace, or unquoted comment marker in the password entry; dotenv's parsed value matched the raw configured password content. `backend/src/db.ts` passes `process.env.DB_PASSWORD` directly to mysql2 and loads the CA from `backend/certs/tidb-cloud-ca.pem` with TLS 1.2 minimum and `rejectUnauthorized: true`.
- The fresh authentication attempt used a newly started Node process, dotenv override of inherited variables, and a newly constructed compiled mysql2 pool; it did not reuse the previous pool or environment. After network permission was available, DNS and TCP to port 4000 both succeeded.
- Authentication still failed with `ER_ACCESS_DENIED_ERROR`, SQLSTATE `28000`, errno `1045`. An earlier attempt before network permission returned `ENOTFOUND`; DNS/TCP resolved after permission was granted. No database query succeeded.
- Per the requested stop condition, no schema, record-count, sample, or live GET API queries were run after authentication failed. Database/table presence, record count, and live API behavior remain unverified. No database writes or deployment occurred.
- Next check in TiDB Cloud: confirm the password reset completed for this exact cluster's root account and that the new password was saved locally without changing its contents; confirm the Connect dialog's endpoint model and copy its exact username format. The supplied username format was already confirmed against the dialog. Account grants cannot be inspected until authentication succeeds.

## TiDB connection and GET verification — 2026-12-11

- Fresh-process dotenv verification passed: all six database variables loaded, host/port/username/database/SSL matched the supplied settings, and the password was present. No secret value was displayed or changed.
- `backend/certs/tidb-cloud-ca.pem` is a valid, current PEM CA certificate. Its SHA-256 certificate fingerprint matches the published ISRG Root X1 fingerprint; TiDB documents Let's Encrypt/ISRG Root X1 as the trust root for Starter/Essential TLS connections. The backend retained TLS 1.2 minimum and `rejectUnauthorized: true`.
- DNS resolved and TCP to port 4000 connected. One fresh mysql2 pool attempt authenticated successfully with verified TLS. `SELECT DATABASE()` returned `meditrack_db`.
- Read-only database checks succeeded: `SHOW TABLES` found `equipment`; `DESCRIBE equipment` returned the expected 11 columns; `SELECT COUNT(*)` returned 30; a five-row sample was retrieved.
- Live schema columns and types match the fields referenced by the backend queries. Structural nullability caveat: TiDB reports `status`, `created_at`, and `updated_at` as nullable, while the TypeScript `Equipment` type declares them non-null. Sampled rows and API calls returned usable values; no schema changes were made.
- Live GET API verification against TiDB: `/health` returned 200; `/api/equipment` returned 200 with 30 records; `/api/equipment/1` returned 200; `?status=Available` returned 200 with 18 matching records; `?overdue=true` returned 200 with 5 rows, all marked overdue. No mock data was used.
- No INSERT, UPDATE, DELETE, DDL, seed execution, deployment, or GitHub push occurred. CRUD writes remain untested and require approval before testing.

## Master project baseline and safe implementation — 2026-12-11

- Repository inspection confirmed branch `main`, four existing local commits, no configured Git remote, and pre-existing uncommitted changes in status/docs/TLS files. Those changes were preserved. `backend/.env` is ignored and untracked.
- Refreshed read-only database inspection confirmed the existing `meditrack_db.equipment` table still has 30 rows. No database writes were made.
- Current product is the single-hospital equipment dashboard and CRUD API. There is no real login, hospital selection, tenant isolation, user/role system, bed/ward module, maintenance-task workflow, or operational audit trail.
- Fixed the schema/type nullability mismatch in application code: response types allow nullable status/timestamps, and the UI shows nullable status as “Not set.” No DDL was run.
- Added current-state architecture, database/migration, API, deployment, security, and design documentation. The database document contains an additive migration proposal that leaves legacy equipment unassigned until a real hospital owner is confirmed. No migration file was executed and no schema changes were applied.
- Reviewed the supplied design references and documented original design principles in `docs/DESIGN.md`; no third-party layout or assets were copied.
- Verification after the type fix: backend tests 14/14 passed; backend build passed; frontend TypeScript check passed; frontend production build passed.
- Current safety gate: database migrations require an approved backup and explicit approval of the additive Phase A plan. Authentication implementation also needs approval for the additional password-hashing package before installation. GitHub publication needs the intended repository URL; deployment requires account authorization and must wait until authentication/tenant isolation are implemented.

## Design foundation increment — 2026-12-11

- Added reusable CSS tokens for the MediTrack palette, font stack, typography scale, spacing, radii, shadows, and focus ring; updated status colors and form focus treatment.
- Added visible keyboard focus styling and reduced-motion handling. No external UI package was added.
- Frontend TypeScript check and production build passed after the CSS update.
- Full marketing, login, hospital-selection, bed/ward, and maintenance screens remain unimplemented. No visual browser/device review was performed in this increment.

## Master completion request — baseline and roadmap — 2026-12-11

- Re-inspected the active repository, source tree, dependencies, Git history, deployment configuration, and documentation. The working tree was clean at the inspection point; branch `main` had six local commits, latest `5add04c`, and no remote.
- Refreshed the existing TiDB database read-only: `meditrack_db`, `equipment`, and 30 rows are present. Existing records remain unchanged.
- Created `PROJECT_ROADMAP.md` with milestone statuses, approval gates, test evidence, external dependencies, and the safe migration sequence. Created `docs/DESIGN_SYSTEM.md` using the requested NHS/Material/hospital dashboard references.
- The project is still the single-hospital equipment dashboard/API. Authentication, hospital isolation, onboarding, departments, wards, beds, maintenance tasks, reports, and production deployment are not yet implemented.
- Production DDL/data changes, assigning legacy equipment, GitHub push, production deployment, and folder rename remain gated as described in the roadmap.
- The first `bcryptjs` and `express-rate-limit` install attempt failed with registry `ENOTFOUND`; after network access was granted, the retry succeeded and added three packages. No credentials were used for package installation.
- Reviewed the requested NHS colour/typography guidance and Material 3 reference before the next UI implementation; contrast and non-colour status communication remain design requirements.

## Authentication backend increment — 2026-12-11

- Added bcryptjs password hashing, random opaque session tokens stored as SHA-256 hashes, 12-hour HttpOnly cookies, production Secure/SameSite=None behavior, and cookie clearing on logout.
- Added Zod login and hospital-onboarding schemas, constant-time comparison for the configured onboarding code, allowed-Origin protection for state-changing auth requests, session authentication, hospital membership resolution, and role-check middleware.
- Added rate-limited `/api/auth/register`, `/api/auth/login`, `/api/auth/logout`, and `/api/auth/me` routes. Updated CORS to allow credentialed requests from the configured origin allowlist and added the private onboarding secret to `.env.example` as a placeholder.
- Added mock-only tests for missing-session rejection, missing-Origin rejection, and login validation. Backend tests passed 21/21 and TypeScript build passed.
- Updated OpenAPI for the auth routes. Live auth tests are not possible until the additive identity migration is applied in an isolated database. No TiDB DDL or data write was performed.
- Security boundary remains incomplete: equipment endpoints are still unauthenticated and are not tenant-scoped; frontend authentication is not implemented. Do not deploy this increment publicly.
- Next: validate migration and auth flows using an isolated development database, add auth integration/tenant-isolation tests, then protect and scope equipment routes before continuing hospital and bed modules.
- Recorded in local commit `8ac6a80` (`feat(auth): add hospital onboarding and session foundation`). Working tree was clean after the commit.

## Additive migration foundation — 2026-12-11

- Added `backend/sql/migrations/001_multihospital_foundation.sql` with additive identity, hospital, membership, department, ward, bed, history, maintenance, audit, session, and login-attempt tables. It adds a nullable `equipment.hospital_id`, tenant indexes/foreign key, and `Out of Service` while retaining existing status values, default, and nullability. It does not backfill the 30 existing rows.
- Added a version/checksum migration ledger and runner. It requires a separate `backend/.env.migration`, explicit `MIGRATION_TARGET=development`, a `_dev`/`_test`/`_staging` database name, and non-production mode; it refuses `meditrack_db`. `--plan` does not open a DB connection.
- `npm run migrate:plan` listed one migration with 13 statements and reported no DB connection. `npm run migrate:dev` safely refused because no isolated `backend/.env.migration` exists. No migration or production DDL was run.
- Added migration safety tests. Backend tests passed 18/18 and backend build passed.
- Installed `bcryptjs` and `express-rate-limit` after granting npm registry network access. New authentication implementation is the next code milestone.
- `npm audit --omit=dev` after the dependency install found 0 production dependency vulnerabilities. The complete development dependency audit has not been rerun in this increment.

## Migration readiness review — 2026-12-11

- Confirmed `backend/.env.migration` is absent. The actual template is `backend/.env.migration.example`; no credential values were displayed or copied. The migration runner requires exact isolated settings: `DB_NAME=meditrack_dev`, `NODE_ENV=development`, `MIGRATION_TARGET=development`, `DB_SSL=true`, and non-empty connection settings. `.env.migration` is ignored by Git and untracked.
- Reviewed both migrations: 001 has 13 statements (new identity/hospital/ward/bed/maintenance/audit tables plus an additive nullable equipment tenant key/status enum extension); 002 has one role enum extension. No existing equipment rows are updated or deleted; no seed is part of the runner. The plan-only command reports two migrations and 14 migration statements without opening a DB connection. The runner also creates its ledger table when applying, which is not included in that count.
- Found that migration 001 requires an existing `equipment` table, while a newly created `meditrack_dev` database is empty. Added a read-only baseline-schema preflight before ledger creation or any DDL. An empty/incomplete target now stops with instructions to initialize only the dev database from `backend/sql/schema.sql`; never run `seed.sql`.
- Added unit coverage for the development target guard and empty/incomplete equipment schema preflight. Backend tests: 33 passed. Backend TypeScript build passed. `npm run migrate:plan` passed and reported `databaseConnectionOpened: false`.
- No migration, database connection, DDL, seed, production write, deployment, or GitHub push was performed in this readiness review. The isolation database has not been provisioned or integration-tested. TiDB foreign-key enforcement must be verified against the dev cluster version before approval; official TiDB Cloud documentation says FK support began in v6.6 and became GA in v8.5: https://docs.pingcap.com/tidbcloud/constraints/.
- Before applying: create `meditrack_dev` in TiDB Cloud, initialize its empty equipment table from `backend/sql/schema.sql` only, create ignored `backend/.env.migration` from `backend/.env.migration.example` with the exact dev-only settings, then review the migration plan and explicitly approve `npm run migrate:dev`. Production `meditrack_db` remains untouched.

## Development database setup follow-up — 2026-12-11

- The user reports that `meditrack_dev` and its empty `equipment` table were created in TiDB Cloud from the base schema. This setup is not independently verified because `backend/.env.migration` is absent.
- Confirmed the exact example template is `backend/.env.migration.example`. The CA file `backend/certs/tidb-cloud-ca.pem` exists, is readable, and parses as a CA certificate. `backend/src/db.ts` loads it with TLS 1.2 minimum and `rejectUnauthorized: true` in source and compiled layouts.
- Inspected the migration runner and both SQL migrations. The runner requires the exact isolated target settings, checks the selected database, and now checks the base equipment columns before creating the migration ledger or applying DDL. Migration 001 has 13 statements and 002 has one. No migration plan was rerun and no connection/query was attempted after discovering the missing migration environment file.
- No migration, DDL, seed, data write, deployment, or push occurred. `meditrack_db` was not accessed. Next step: create `backend/.env.migration` locally from the example with the dev endpoint settings and private credentials. Then repeat read-only preflight (including `SELECT VERSION()` and schema inspection), run `npm run migrate:plan`, and present the exact effects for approval before applying anything.

## Migration environment path corrected — 2026-12-11

- Confirmed `backend/src/migrate.ts` expects `backend/.env.migration` by default. The file existed under `backend/certs/.env.migration`, while the expected destination did not. Moved it to `backend/.env.migration`; a before/after SHA-256 comparison confirmed the contents were preserved exactly. The old path is now absent.
- Verified without printing values that required connection fields are present and `DB_NAME=meditrack_dev`, `NODE_ENV=development`, `MIGRATION_TARGET=development`, and `DB_SSL=true`. `.gitignore` ignores `backend/.env.migration`, and Git does not track it. `backend/certs/tidb-cloud-ca.pem` remains in place.
- `npm run migrate:plan` passed and reported two migrations (001: 13 statements; 002: 1 statement) with `databaseConnectionOpened=false`.
- No database connection, SQL query, migration, DDL, seed, or data write occurred. The development schema and TiDB version remain unverified. Await explicit approval before running `npm run migrate:dev`.

## Development database read-only preflight — 2026-12-11

- After the environment file was moved, a fresh connection using only `backend/.env.migration` succeeded with the CA certificate, TLS 1.2 minimum, and certificate verification enabled. The selected database was `meditrack_dev`; production `meditrack_db` was not accessed.
- `SELECT VERSION()` returned TiDB `v8.5.3-serverless`. `tidb_enable_foreign_key` is `ON`, so the cluster version and setting support the migration's foreign keys. `SHOW TABLES` found only `equipment`; `DESCRIBE equipment` confirmed all 11 expected base columns, and `SHOW INDEX` found the primary key, unique serial number index, `idx_status`, and `idx_maintenance_due`. A read-only count found zero equipment rows.
- `npm run migrate:plan` reported migrations 001 (13 statements) and 002 (1 statement), with `databaseConnectionOpened=false`. The command is plan-only; the separate read-only database preflight above used its own connection.
- No migration, DDL, seed, data write, deployment, or push was performed. Await explicit approval before `npm run migrate:dev`.

## Final migration review before approval — 2026-12-11

- Re-read the complete 001/002 migration files and `backend/src/migrate.ts`. Parsed SQL counts match the plan: 001 has 13 statements (12 `CREATE TABLE IF NOT EXISTS`, 1 `ALTER TABLE equipment`); 002 has 1 `ALTER TABLE user_hospital_memberships`. No migration statement starts with INSERT, UPDATE, DELETE, DROP, TRUNCATE, or a seed operation. The runner does create `schema_migrations` and inserts one version/checksum row after each fully completed migration; those are migration bookkeeping writes, not equipment writes.
- Confirmed the loaded ignored config still has `DB_NAME=meditrack_dev`, development mode/target, and TLS enabled; connection fields are present. The runner checks `SELECT DATABASE()` against the exact configured database and rejects any mismatch or `meditrack_db` before its first DDL. The plan command was rerun and again reported `databaseConnectionOpened=false`.
- Reviewed expected effects and failure behavior: the migrations create users, hospitals, departments, memberships, sessions, login attempts, wards, beds, bed history, equipment history, maintenance tasks, and audit logs; they add nullable `equipment.hospital_id`, its unique/index/FK constraints, and the `Out of Service` status enum value, then add `Viewer` to membership roles. Existing equipment values are not explicitly updated or deleted. TiDB DDL may persist statement-by-statement if a later statement fails; the runner stops, reports the failed migration statement/code, and only records a migration checksum after all its statements complete. A retry skips matching ledger entries, rejects checksum mismatches, and has a partial-equipment-schema guard.
- No migration or database write was executed. Await explicit approval before `npm run migrate:dev`.

## Approved development migration attempt — 2026-12-11

- Immediately before execution, a fresh connection using `backend/.env.migration` and the verified CA completed TLS verification; `SELECT DATABASE()` returned exactly `meditrack_dev`. The guarded command was invoked as approved with `MIGRATION_ENV_FILE=.env.migration`. Production `meditrack_db` was not accessed.
- Migration 001 stopped at statement 10 (`ALTER TABLE equipment`) with sanitized TiDB error code `ER_KEY_COLUMN_DOES_NOT_EXITS`. The runner exited nonzero. Migration 002 was not attempted. No automatic retry was made.
- Read-only verification confirmed the runner-created `schema_migrations` table exists but contains no migration rows. Nine preceding tables were created: `users`, `hospitals`, `departments`, `user_hospital_memberships`, `sessions`, `auth_login_attempts`, `wards`, `beds`, and `bed_status_history`. `equipment_status_history`, `maintenance_tasks`, and `audit_logs` were not created.
- Read-only equipment verification found all original 11 columns and original indexes/constraints intact; `hospital_id`, the new equipment indexes, and its foreign key are absent; `status` retains the original enum; `meditrack_dev.equipment` still contains 0 rows. `Viewer` is not yet in the membership role enum. Thus the failed ALTER did not leave a visible partial equipment change, and no equipment records were inserted, updated, or deleted.
- Backend verification after the failed attempt: `npm run build` passed; Jest/Supertest passed 33/33 tests. No migration retry, additional DDL, seed, production access, deployment, or GitHub push occurred. The partial development schema now requires review of the failed ALTER against TiDB behavior before any separately approved continuation.

## Failed migration diagnosis — 2026-12-11

- Re-inspected the repository, branch/history, migration files, runner, tests, and actual `meditrack_dev` schema. Current branch is `main`, latest commit `b08c752`; existing local edits were preserved. The project has no Git remote.
- Exact failing statement 10 is the multi-clause `ALTER TABLE equipment` that adds `hospital_id`, then in that same ALTER creates keys and an FK referencing `hospital_id`, and modifies `status`.
- Exact cause: TiDB v8.5.3 validates references in multi-change ALTER statements against the table's pre-ALTER schema. `hospital_id` did not exist in the original equipment schema when the `ADD UNIQUE KEY uq_equipment_hospital_id (hospital_id, id)` clause was validated (the following index and FK also reference that new column). TiDB therefore returned `ER_KEY_COLUMN_DOES_NOT_EXITS`. This behavior is documented in the TiDB Cloud ALTER TABLE compatibility reference: https://docs.pingcap.com/tidbcloud/sql-statement-alter-table/.
- Read-only comparison found the nine created tables' columns, indexes, FK mappings/actions, and empty row counts match their 001 definitions. The runner-created ledger is structurally present and empty. `equipment` retains all 11 original columns, primary/unique keys and two original indexes; it has zero rows and no visible partial tenant change. The three later tables (`equipment_status_history`, `maintenance_tasks`, `audit_logs`) remain absent; 002 has not run.
- The runner has no checksum row for 001, so a retry begins at its first statement. Existing `CREATE TABLE IF NOT EXISTS` statements would be reissued as no-ops, but `equipmentFoundationState` sees the new equipment objects as absent and the runner would submit the same incompatible ALTER again. The current runner is not sufficient to resume a corrected ALTER split across multiple steps: its equipment guard only accepts fully absent or fully complete state and rejects intermediate state.
- Proposed code repair, not applied: split the equipment column, unique index, status index, FK, and status enum change into separate DDL statements; make the runner validate each expected object before skipping or adding it, and abort on any mismatched object. Since 001 has no ledger row and the nine pre-existing tables match, no manual database repair or table drop is indicated. A corrected checksum can be written only after all of 001 succeeds, followed by 002 and its checksum.
- No code/SQL file was modified and no DDL or data write was executed during this diagnosis. Production `meditrack_db` was not accessed. Await review and explicit approval of the specific repair plan before any development DDL.

## TiDB migration recovery code repair — 2026-12-11

- Re-read the repository status, roadmap, README, migration SQL, runner, and migration tests before editing. Preserved the existing project structure, Git history, and all previous working-tree changes.
- Split the five equipment changes in migration 001 into individual TiDB-compatible operations: add nullable `hospital_id`; add the composite unique index; add the hospital/status index; add the hospital FK; extend the status enum while retaining NULL and `Available` default.
- Reworked the runner to inspect live metadata for tables, columns, indexes, and foreign keys. Exact matches are skipped; missing objects are added and verified; conflicting objects stop the run. Enum expansion is accepted only when the existing value list is a strict prefix and null/default attributes match. Checksums are still compared and recorded only after all statements in a migration finish. Migration 002 remains sequential after 001.
- The runner now always loads `backend/.env.migration`; it does not allow an environment variable to redirect migration config. Parsed config must specify `meditrack_dev`, development mode/target, and verified TLS. The runner independently checks `SELECT DATABASE()` equals exactly `meditrack_dev` before DDL.
- Added mocked migration-state tests for untouched and nine-table partial schemas, interruption after the equipment column/index/FK/enum steps, completed reruns, missing-object repair under a matching checksum, schema conflicts, checksum mismatch preflight, migration ordering, and production database refusal. Backend tests: 51/51 passed. `npm run build` passed. `npm run migrate:plan` passed with 001=17 statements, 002=1 statement, and `databaseConnectionOpened=false`.
- No migration command, DDL, seed, or database write was run during this code repair. The latest verified dev database state remains the prior partial state: nine matching empty tables plus empty ledger, three remaining tables absent, equipment unchanged and empty. Production `meditrack_db` was not accessed. The runner has not yet been applied to the live partial schema; actual DB-backed migration recovery remains pending separate approval.
- Updated `README.md`, `docs/DATABASE.md`, and `PROJECT_ROADMAP.md` to describe the partial dev schema, repaired code, verification evidence, and approval gate accurately.
- Recorded the verified code/documentation repair in a local milestone commit; no remote push was made.

## Development database migration preflight — 2026-12-11

- Inspected the current migration runner, migration configuration, both migration SQL files, .env.example, migration tests, and status records. backend/.env.migration exists. Its required settings are present and target only meditrack_dev with development mode/target and SSL enabled. The configured host, port, and endpoint username match the supplied TiDB Connect details. Credential values were not printed or written here.
- The configured CA file was readable and contained a valid PEM certificate. A fresh mysql2 connection succeeded with TLS 1.2+ and rejectUnauthorized: true; SELECT DATABASE() returned exactly meditrack_dev. Production meditrack_db was not connected to.
- SHOW TABLES returned 11 tables. All nine previously created foundation tables are present: users, hospitals, departments, user_hospital_memberships, sessions, auth_login_attempts, wards, beds, and bed_status_history. The other tables are equipment and schema_migrations; the three migration-001 tables not yet created are equipment_status_history, maintenance_tasks, and audit_logs.
- Read-only counts found zero rows in each of the nine foundation tables, zero equipment rows, and zero schema_migrations rows. Therefore there are no applied migration checksums in the ledger to compare or flag as mismatched. The ledger columns are version, checksum, and applied_at.
- The development equipment table still has its 11 original columns and original primary, serial-number unique, maintenance-due, and status indexes. It has no hospital_id column or foreign key. Existing status remains nullable with default Available. No existing development equipment records were altered; the table is empty.
- Read-only SHOW GRANTS inspection indicated the connection has SELECT, CREATE, ALTER, INDEX, REFERENCES, and INSERT privileges needed by the migration runner. No DDL or data-write statement was attempted.
- npm run migrate:plan passed. It reported databaseConnectionOpened: false and ordered migration 001_multihospital_foundation (17 statements) before 002_add_viewer_role (1 statement). The source files were hashed by the runner's SHA-256 mechanism; because the live ledger is empty, no applied checksum is available for comparison. The plan did not execute migrations.
- Preflight is ready from the target, TLS, connectivity, partial-schema, and privilege checks. The repaired runner's object-by-object recovery remains unexecuted against this live database. No migration, seed, DDL, or data write was run. Await separate explicit approval before executing npm run migrate:dev.

- Migration source SHA-256 (raw file contents, matching the runner algorithm): 001_multihospital_foundation = c9c20bfb95813e43aa161a7acda0a820ddc5e49b7db4d540c2ad61e39e631ef5; 002_add_viewer_role = e4e51c01d323b761a82ab20b8538dfe3c8d8bb74ffea7a9d9b7b1602231f93e5. The empty live ledger has no recorded value to compare with these source checksums.

## Approved migration attempt — stopped at preflight — 2026-12-11

- The user approved applying migrations 001 and 002 to meditrack_dev only. Before execution, a fresh process loaded backend/.env.migration and confirmed the supplied host and port, DB_NAME=meditrack_dev, and DB_SSL=true without printing credentials. The CA file was not changed; the intended runner keeps TLS verification enabled.
- Both migration source SHA-256 checksums matched the values recorded in the prior preflight: 001_multihospital_foundation = c9c20bfb95813e43aa161a7acda0a820ddc5e49b7db4d540c2ad61e39e631ef5; 002_add_viewer_role = e4e51c01d323b761a82ab20b8538dfe3c8d8bb74ffea7a9d9b7b1602231f93e5.
- The fresh read-only mysql2 connection failed with sanitized error code ENOTFOUND. A separate DNS-only lookup of the configured endpoint also returned ENOTFOUND. Because of this, SELECT DATABASE() and the current migration ledger could not be re-confirmed immediately before execution.
- Safety stop: npm run migrate:dev was not run. No migration SQL, DDL, seed, or data write was executed. This attempt did not connect to or modify production meditrack_db. Development migration completion remains unverified and the database stays at its last successfully observed state until a fresh connection succeeds.
- README was updated to reflect the blocked, unexecuted migration attempt. Next step: restore/verify DNS resolution for the TiDB public endpoint, then repeat the guarded target and ledger preflight before requesting or executing another migration attempt.

## Migration preflight retry — 2026-12-11

- The user supplied Windows PowerShell diagnostics reporting successful DNS resolution (99.83.224.222 and 75.2.106.174) and TCP access to port 4000. I repeated the check from the same Node.js environment used by the migration runner, loading backend/.env.migration without displaying credentials.
- The configured TiDB hostname and port matched the expected endpoint; DB_NAME remained meditrack_dev, TLS was enabled, and both migration source SHA-256 checksums still matched the prior preflight report.
- Node dns.promises.lookup() returned ENOTFOUND on both allowed attempts. Per the safety condition, I stopped there: Node TCP, mysql2/TLS, SELECT DATABASE(), migration-ledger/schema inspection, and npm run migrate:dev were not reached. No database was accessed by this retry; no DDL, seed, or data write was executed. Production meditrack_db was not used.
- Migration status therefore remains unverified for this attempt; the last successful read-only database observation is the prior preflight entry above. The migration approval remains unused because its successful-preflight condition was not met. Backend tests/build were not run because no migration or code change was made.
- README updated to distinguish the successful Windows diagnostics from the Node runtime DNS failure. Next step: resolve why Node DNS in the migration environment differs from Windows DNS, then repeat the guarded preflight.

## Node DNS diagnosis and read-only migration preflight — 2026-12-11

- Runtime: Node.js v24.11.1, process platform win32, Windows 10.0.26200. Commands ran under PowerShell 7.7.0 (ComSpec is cmd.exe), not WSL or Git Bash. Node and PowerShell were on the same Windows host, but the Codex command sandbox initially had restricted network access; this differs from the user's interactive PowerShell session.
- Before network access was enabled for this turn, Node dns.lookup returned ENOTFOUND, Node resolve4/resolveAny timed out, PowerShell Resolve-DnsName returned access denied, and nslookup in the restricted execution context returned loopback only. After enabling network access for this turn, fresh-process PowerShell Resolve-DnsName, Windows nslookup, Node dns.lookup, Node dns.resolve4, Node dns.resolveAny, and nslookup launched as a Node child all resolved the TiDB hostname to the expected addresses (99.83.224.222 and 75.2.106.174). This identifies the earlier failure as the command sandbox's network restriction; no application or system DNS setting was changed.
- Host formatting checks passed: exact supplied hostname; no leading/trailing whitespace or CR/LF; not URL-shaped. Port is 4000, target is meditrack_dev, SSL is true, and the password is present. No credential was displayed. Node proxy environment variables were absent; no active VPN connection or VPN-like adapter was detected. The sandbox exposed no DNS interface entries, so local DNS-server configuration could not be independently enumerated. WinHTTP proxy output did not expose a classifiable proxy setting; no proxy value was printed.
- Node hostname-based TCP connectivity to port 4000 succeeded without sending credentials. A fresh mysql2 connection then succeeded with the configured CA, TLS 1.2+, and rejectUnauthorized=true. SELECT DATABASE() returned exactly meditrack_dev. Production meditrack_db was not accessed.
- Read-only inspection found the nine partial foundation tables present, plus equipment and schema_migrations. All nine foundation tables, equipment, and schema_migrations have zero rows. Equipment still has its original columns and indexes, no hospital_id, and no foreign key. The migration ledger is empty. Source checksums still match the prior report: 001 c9c20bfb95813e43aa161a7acda0a820ddc5e49b7db4d540c2ad61e39e631ef5; 002 e4e51c01d323b761a82ab20b8538dfe3c8d8bb74ffea7a9d9b7b1602231f93e5.
- The existing nine tables' indexes and foreign keys match the migration definitions. Their raw defaults also match, but the runner's current metadata normalizer lowercases unquoted string defaults. This makes the runner report false conflicts for users.platform_role default User, hospitals.time_zone default UTC, user_hospital_memberships.role default Staff, and beds.status default Available. It also rejects the intended enum extensions for equipment.status (default Available) and membership role (default Staff) for the same case-normalization reason. Therefore migration 001/002 are NOT ready to run with the current comparison code; an attempted runner execution would stop at an existing-table conflict before applying the migration. This is a code-comparison issue, not a database object mismatch.
- No migration runner command, DDL, DML, seed, or other database write was executed. No source code or DNS setting was changed. Next step is to repair the migration default-value normalization and add coverage against the TiDB metadata representation, then repeat the read-only object preflight before considering migration execution.

## Migration comparison normalization fix — 2026-12-11

- Fixed migration metadata normalization after the read-only TiDB preflight exposed false conflicts. TiDB reports string defaults as unquoted values; normalization now preserves their exact case and meaningful whitespace using the column type. SQL string quoting and doubled quote escapes are normalized without altering literal contents. Known SQL defaults such as CURRENT_TIMESTAMP are canonicalized separately.
- Enum values remain case-sensitive and order-sensitive. The runner only accepts a strict append-only enum extension when nullability, default, and other column attributes match; a changed default, reordered enum, or changed existing enum value remains a conflict. Metadata comparison still validates columns, indexes, and foreign keys exactly.
- Added regression tests for TiDB-style defaults User, UTC, Staff, and Available; whitespace and SQL quoting; expression defaults; a matching existing partial schema; conflicting defaults; exact ordered enum extension; reordered/case-changed enum values; and wrong defaults. Existing tests continue to cover partial DDL resumption, missing columns/indexes, completed reruns, checksums, wrong targets, and migration ordering.
- Verification: npm run build passed. Migration-focused Jest suites passed 40/40 tests. The full npm test command was run; 40 tests passed and 22 Supertest cases failed before assertions because the sandbox denied local loopback connections with EACCES to 127.0.0.1. No code test connected to TiDB.
- No database connection, migration, DDL, DML, or seed script was run during this phase. The actual dev database remains at the last read-only observed state. The corrected normalizer has not yet been rechecked against live TiDB metadata; perform Phase 2 read-only preflight before considering migration execution. Do not run migrations until the schema comparison reports no conflicts.

## Phase 2 — post-fix development database preflight — 2026-12-11

- Rechecked backend/.env.migration without printing values: exact TiDB hostname and port 4000, meditrack_dev, development migration target, SSL enabled, password present, CA PEM readable. Fresh Node DNS and hostname-based TCP succeeded after network access was enabled for this Codex turn.
- A fresh mysql2 read-only connection with the configured CA and TLS 1.2+ certificate verification succeeded. SELECT DATABASE() returned exactly meditrack_dev. Production meditrack_db was not accessed.
- SHOW TABLES returned the nine existing foundation tables, equipment, and schema_migrations. Read-only counts confirmed all 11 tables are empty. The nine foundation tables' columns, indexes, foreign keys, defaults, and enum definitions match migration 001 after the normalization fix. The equipment table retains its original columns/indexes and has no hospital_id or foreign key yet.
- The schema_migrations ledger remains empty. Migration source SHA-256 checksums match the expected values: 001 c9c20bfb95813e43aa161a7acda0a820ddc5e49b7db4d540c2ad61e39e631ef5; 002 e4e51c01d323b761a82ab20b8538dfe3c8d8bb74ffea7a9d9b7b1602231f93e5. Read-only SHOW GRANTS indicates SELECT, CREATE, ALTER, INDEX, REFERENCES, and INSERT privileges.
- Ran an in-memory, no-DDL reconciliation using the repaired object comparator against live information_schema metadata. It reported no conflicts: existing ledger and nine tables would be skipped; the absent equipment tenant column/indexes/foreign key, status enum extension, and three missing tables would be applied by migration 001; migration 002 would append Viewer to the membership role enum.
- npm run migrate:plan passed without opening a database connection. It lists migration 001 first with 17 statements and migration 002 second with 1 statement. No migration, DDL, DML, or seed was executed in this phase.
- Phase 2 preflight is complete and the repaired runner's object comparison is ready. Stop here for explicit approval before executing migrations 001 and 002 against meditrack_dev.

## Phase 4 — development migrations applied and verified — 2026-12-11

- Immediately before DDL, reloaded only backend/.env.migration and verified the active configuration targeted meditrack_dev, development mode/target, SSL, and the expected TiDB endpoint. A fresh verified-TLS connection returned SELECT DATABASE() = meditrack_dev. Both migration source SHA-256 checksums matched the reviewed values, schema_migrations was empty, equipment had zero rows, and a read-only object reconciliation found no conflicts. The runner uses the fixed migration env path and rejects production meditrack_db.
- Ran the existing command npm run migrate:dev once. Migration 001 ran first: its nine already-matching foundation tables were skipped; the nullable equipment.hospital_id column, composite unique index, hospital/status index, hospital FK, and Out of Service status value were applied; equipment_status_history, maintenance_tasks, and audit_logs were created; migration 001 was recorded. Migration 002 then added Viewer to the membership role enum and was recorded. The command exited successfully. No seed script ran.
- Fresh read-only verification confirmed SELECT DATABASE() is meditrack_dev and TLS verification remains enabled. The database has exactly the 14 expected tables: the nine foundation tables, equipment, schema_migrations, equipment_status_history, maintenance_tasks, and audit_logs. Both ledger entries match their current migration source checksums.
- equipment.hospital_id is nullable INT; uq_equipment_hospital_id(hospital_id,id), idx_equipment_hospital_status(hospital_id,status), and fk_equipment_hospital referencing hospitals(id) exist. The equipment status enum is Available, In Use, Under Maintenance, Out of Service, still nullable with default Available. Original equipment indexes remain. The membership role enum includes Viewer and retains NOT NULL/default Staff.
- Read-only counts show the nine foundation tables, equipment, equipment_status_history, maintenance_tasks, and audit_logs contain zero rows; schema_migrations contains exactly the two expected rows. No unexpected table exists, no equipment record was inserted or changed, and production meditrack_db was not accessed.
- Post-migration dry reconciliation found all 19 ledger/migration operations already satisfied. npm run migrate:plan passed offline and still lists 001 (17 statements) then 002 (1 statement); combined with the live ledger and reconciliation this confirms no migration operation remains pending.
- Verification after migration: npm run build passed; npm test passed all 62 tests (4 suites). No deployment, GitHub push, or live authenticated browser/API integration test was performed.

## Authentication verification — 2026-12-11

- Added mocked route regression coverage for hospital administrator registration, duplicate registration rollback, login, invalid credentials, session-token hashing, session expiry checks, logout invalidation, and cookie behavior.
- The authentication tests verify bcrypt password hashes are used and API responses do not expose passwords, hashes, or session tokens.
- Ran a live integration flow against the isolated `meditrack_dev` database with a fresh process and verified TLS. Registration, current-user lookup, invalid login, duplicate registration handling, valid login, logout, and access denial after logout all returned the expected outcomes.
- The one-off integration harness reported an internal post-check assertion error because its initial cleanup flag was included in an assertion before cleanup. All endpoint outcome checks had passed; cleanup then completed successfully. A follow-up read-only check confirmed zero rows in `users`, `hospitals`, `user_hospital_memberships`, `sessions`, and `audit_logs`, including zero integration-test users.
- `npm test -- --runInBand` passed: 4 suites, 68 tests. `npm run build` passed.
- No production database was accessed. The test-only development records were removed by exact generated test identities. No seed or migration was run in this phase.
- Authentication endpoints are now verified against the development database. Multi-hospital membership administration, tenant isolation integration coverage, and the remaining operations modules are still incomplete.
