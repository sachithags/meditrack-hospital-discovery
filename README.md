# MediTrack – Hospital Discovery & Affordability Platform

**Discover hospitals. Compare treatment costs. Make more informed healthcare decisions.**

MediTrack is a full-stack, India-focused hospital discovery and affordability comparison platform designed to help individuals and families explore nearby hospitals, compare estimated treatment costs, find maternity and diagnostic facilities, and understand the freshness of hospital availability information.

Built with **Next.js, React, TypeScript, Node.js, Express, and MySQL-compatible TiDB Cloud**, the platform brings hospital discovery, maternity care exploration, affordability comparison, and medical equipment availability into one responsive interface.

---

## 1. The Problem

Finding suitable and affordable healthcare can involve contacting or visiting multiple hospitals, especially when families need information about:

- Hospitals offering a particular specialty or treatment.
- Approximate costs for normal delivery, C-sections, consultations, and hospital rooms.
- Availability of maternity, NICU, ICU, diagnostic, and emergency facilities.
- Medical equipment such as MRI, CT scanners, ventilators, and X-ray machines.
- Whether reported bed availability and hospital information have been verified recently.

MediTrack explores how this information could be organized into a single, accessible platform, helping people compare options without navigating multiple disconnected sources.

## 2. Key Features

### Hospital Discovery

- Search by Indian city, locality, hospital name, specialty, treatment, or six-digit PIN code.
- Optional browser-based location access with explicit user permission.
- Filter by hospital ownership, distance, specialties, estimated costs, equipment, and facilities.
- Sort hospital results using multiple criteria.
- Switch between list and map-placeholder views.

### Maternity Care Discovery

- Dedicated maternity hospital discovery workflow.
- Filters for normal delivery, C-section, obstetrics, labour rooms, NICU, blood-bank access, and emergency maternity services.
- Estimated INR cost ranges for delivery, consultations, and room charges.
- Government scheme information and affordability context.
- Prominent emergency and labour guidance.

### Hospital Comparison

Compare up to four hospitals across relevant criteria:

- Distance and ownership.
- Estimated treatment and consultation costs.
- Room charges.
- Specialties and maternity facilities.
- ICU and NICU facilities.
- Diagnostic services.
- Medical equipment availability.
- Bed information and verification dates.
- Government schemes.

### Hospital Details

Individual hospital profile pages include:

- Location and contact information fields.
- Specialties and services.
- Maternity facilities.
- Bed availability information.
- Medical equipment status.
- Estimated treatment costs.
- Government scheme information.
- Verification history.

### Medical Equipment Availability

Search across 12 equipment categories:

MRI, CT Scanner, X-Ray, Ultrasound, ECG, Ventilator, Infusion Pump, Defibrillator, Dialysis Machine, Anaesthesia Workstation, Patient Monitor, and NICU Equipment.

Equipment availability uses four distinct states:

1. Available for patient use.
2. Operational.
3. Exists at hospital.
4. Unverified.

The original hospital equipment inventory and maintenance monitoring functionality is also preserved.

### Data Freshness and Transparency

- Verification metadata accompanies availability information.
- Expired bed availability snapshots are identified as outdated.
- Stale bed counts are suppressed rather than presented as current availability.
- Public discovery APIs are read-only.
- Illustrative data is distinguished from verified real-world information.

---

## 3. Application Pages

| Route | Description |
|---|---|
| `/` | Location-first hospital discovery |
| `/maternity` | Maternity and delivery facility discovery |
| `/compare` | Side-by-side hospital comparison |
| `/hospitals/[slug]` | Hospital details and verification history |
| `/equipment` | Hospital equipment finder and inventory monitor |

The frontend also includes legacy operational routes that are redirected to the public discovery experience.

---

## 4. Technology Stack

| Layer | Technologies |
|---|---|
| Frontend | Next.js 16, React 19, TypeScript |
| Styling | Tailwind CSS 4 |
| Backend | Node.js 20+, Express 5, TypeScript |
| Validation | Zod |
| Database | MySQL-compatible TiDB Cloud |
| Database driver | mysql2/promise |
| Authentication | bcryptjs, session-based authentication |
| Security | Helmet, CORS, express-rate-limit |
| Testing | Jest, Supertest |
| API documentation | OpenAPI 3.1 |
| Deployment configuration | Vercel, Render |
| Version control | Git, GitHub |

---

## 5. Architecture

MediTrack follows a frontend–backend architecture.

```mermaid
flowchart TD
    U[User] --> F[Next.js Frontend]
    F --> P[Public Discovery Pages]
    F --> API[Express REST API]
    API --> V[Zod Validation]
    V --> C[Controllers]
    C --> DB[(TiDB Cloud / MySQL)]
    C --> AUTH[Authentication & Membership]
    P --> DEMO[Illustrative Hospital Data]
```

The public discovery experience currently uses illustrative frontend data. The backend contains public discovery API routes and the database foundation, but live database integration remains pending.

---

## 6. Database Design

MediTrack preserves the original equipment inventory table and introduces additive, versioned SQL migrations.

### Existing equipment inventory

The original equipment table supports equipment records, serial numbers, departments, status, and maintenance information.

### Multi-hospital foundation

The first migrations introduce the foundation for:

- Users and hospital records.
- Hospital memberships and roles.
- Session management.
- Departments and wards.
- Beds and bed status history.
- Maintenance tasks.
- Audit logs.
- Hospital-scoped equipment records.

### Public hospital discovery

The third migration introduces nine additional tables:

- `verification_sources`
- `hospital_profiles`
- `hospital_locations`
- `hospital_services`
- `hospital_beds`
- `bed_availability_updates`
- `treatment_prices`
- `equipment_availability`
- `availability_history`

These support hospital discovery, INR cost ranges, availability verification, and equipment status tracking.

**Migration safety:** The migration planner supports offline inspection using `npm run migrate:plan`. The migrations have not yet been applied to the existing TiDB database.

See [Database Documentation](docs/DATABASE.md) for the detailed schema and migration plan.

---

## 7. API Overview

Full endpoint definitions and request/response schemas are available in [`openapi.yaml`](openapi.yaml).

### Public discovery APIs

| Method | Endpoint | Purpose |
|---|---|---|
| GET | `/api/public/hospitals` | Search and filter hospitals |
| GET | `/api/public/hospitals/:idOrSlug` | Retrieve hospital details |
| GET | `/api/public/maternity` | Discover maternity facilities |
| GET | `/api/public/compare` | Compare selected hospitals |
| GET | `/api/public/equipment` | Search equipment availability |

### Operational and authentication APIs

| Method | Endpoint | Purpose |
|---|---|---|
| GET | `/health` | API liveness check |
| GET | `/ready` | Database readiness check |
| POST | `/api/auth/register` | Hospital administrator registration |
| POST | `/api/auth/login` | Authentication |
| POST | `/api/auth/logout` | Session termination |
| GET | `/api/auth/me` | Current authenticated user |
| GET/POST/PATCH | `/api/memberships` | Hospital membership management |
| GET/POST/PUT/DELETE | `/api/equipment` | Authenticated equipment management |

Public discovery endpoints are read-only. Operational write endpoints are separate and protected by the backend's authentication and authorization implementation.

---

## 8. Project Structure

```text
MediTrack/
│
├── backend/
│   ├── certs/
│   ├── sql/
│   │   ├── schema.sql
│   │   ├── seed.sql
│   │   └── migrations/
│   │       ├── 001_multihospital_foundation.sql
│   │       ├── 002_add_viewer_role.sql
│   │       └── 003_public_hospital_discovery.sql
│   │
│   ├── src/
│   │   ├── auth/
│   │   ├── controllers/
│   │   ├── middleware/
│   │   ├── routes/
│   │   ├── validators/
│   │   ├── app.ts
│   │   ├── db.ts
│   │   └── migrate.ts
│   │
│   ├── tests/
│   └── .env.example
│
├── frontend/
│   ├── app/
│   │   ├── maternity/
│   │   ├── compare/
│   │   ├── equipment/
│   │   ├── hospitals/
│   │   └── page.tsx
│   │
│   ├── components/
│   └── lib/
│
├── docs/
│   ├── ARCHITECTURE.md
│   ├── DATABASE.md
│   ├── API.md
│   ├── DEPLOYMENT.md
│   ├── SECURITY.md
│   └── DESIGN*.md
│
├── openapi.yaml
├── render.yaml
├── PROJECT_ROADMAP.md
├── PROJECT_STATUS.md
└── README.md
```

---

## 9. Running Locally

### Prerequisites

- Node.js 20 or later.
- npm.
- Git.
- TiDB Cloud credentials only if you intend to run database-backed backend functionality.

### Frontend setup

```bash
git clone https://github.com/sachithags/meditrack-hospital-discovery.git

cd meditrack-hospital-discovery/frontend

npm install

npm run lint

npm run build

npm run dev
```

Open:

`http://localhost:3000`

The public discovery frontend can run independently using illustrative sample data.

### Backend setup

Open another terminal:

```bash
cd meditrack-hospital-discovery/backend

npm install

npm run build

npm run migrate:plan

npm test
```

To run the backend locally, configure a private `backend/.env` file using `.env.example` as a template.

Required database settings:

```env
DB_HOST=your_tidb_host
DB_PORT=4000
DB_USER=your_tidb_username
DB_PASSWORD=your_tidb_password
DB_NAME=meditrack_db
DB_SSL=true

PORT=4000
CLIENT_URL=http://localhost:3000
NODE_ENV=development
```

Never commit `.env` files or expose database credentials.

See [Deployment Documentation](docs/DEPLOYMENT.md) and [Database Documentation](docs/DATABASE.md) for additional configuration details.

---

## 10. Testing and Verification

The following results were recorded in the development workspace:

| Verification | Result |
|---|---|
| Backend TypeScript build | Passed |
| Backend migration plan | Passed offline |
| Backend automated tests | 82 tests across 6 suites passed |
| Frontend TypeScript check | Passed |
| Frontend production build | Passed |
| Browser responsive checks | Passed |
| Browser runtime errors in tested journeys | 0 |
| Horizontal overflow in tested viewports | 0 |
| OpenAPI specification validation | Passed |

Responsive checks covered 360px, 390px, 768px, and 1280px viewports and the main discovery, maternity, comparison, equipment, and hospital detail journeys.

---


## 11. Security and Limitations

- Public discovery APIs are designed as read-only interfaces.
- Hospital operational write functionality is separated from public discovery.
- Backend authentication and role-based membership functionality are implemented in the codebase and covered by automated tests.
- Real database connectivity and production authorization behavior still require integration verification.
- Hospital records and cost ranges currently shown in the public frontend are illustrative.
- Map functionality requires a configured provider and verified coordinates.
- No patient medical records are stored or processed by the current public discovery experience.
- MediTrack is not a certified clinical system or a replacement for professional medical advice.

Never use illustrative data to make real medical, emergency, or hospital admission decisions.


## 12. Project Documentation

- [Architecture](docs/ARCHITECTURE.md)
- [Database & Migration Plan](docs/DATABASE.md)
- [API Documentation](docs/API.md)
- [Security Posture](docs/SECURITY.md)
- [Deployment Guide](docs/DEPLOYMENT.md)
- [Project Status](PROJECT_STATUS.md)
- [Project Roadmap](PROJECT_ROADMAP.md)
- [OpenAPI Specification](openapi.yaml)

---

## About the Project

MediTrack is an independent full-stack engineering project exploring how hospital discovery, affordability information, and availability transparency could be brought together through a modern web application.

**Developer:** Sachitha GS

**GitHub:** [@sachithags](https://github.com/sachithags)

**Repository:** [meditrack-hospital-discovery](https://github.com/sachithags/meditrack-hospital-discovery)

**Tech focus:** Full-stack development · TypeScript · React · Next.js · Node.js · REST APIs · SQL · Database design

---
