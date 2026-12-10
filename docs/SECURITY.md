# MediTrack Security

## Implemented controls

- Express Helmet security headers.
- CORS allowlisting through `CLIENT_URL` and the local development origin.
- Zod request validation and centralized error responses.
- Parameterized SQL through `mysql2/promise`.
- TiDB TLS with a configured CA, TLS 1.2 minimum, and certificate verification enabled.
- `.env` files are ignored by Git; the private backend `.env` is not tracked.
- Auth code now hashes passwords with bcryptjs, stores only SHA-256 hashes of random session tokens, issues 12-hour HttpOnly cookies, requires allowed browser origins for state-changing auth requests, and rate-limits login/onboarding attempts.

## Critical gaps

- The equipment API remains unauthenticated and unscoped. Do not deploy it publicly.
- The identity migration has not been applied; auth routes cannot yet be integration-tested against TiDB.
- There is no verified tenant isolation on equipment or other operational APIs.
- Auth tests currently mock the database and cover only input/origin/session rejection boundaries; login, registration, logout, session expiry, membership isolation, and role permissions still need isolated-database integration tests.
- The rate limiter is in-process and must be replaced or backed by shared storage before horizontal multi-instance deployment.
- The existing equipment table has no hospital relationship.
- Deployment and production security have not been verified.

## Required before public deployment

- Complete isolated-database integration testing of password hashing, secure session cookies, login rate limiting, and initial-admin onboarding.
- Enforce role and hospital membership on every protected backend action.
- Add CSRF protection for cookie-authenticated state changes and validate allowed origins.
- Use least-privilege database accounts for runtime and migrations.
- Add audit events for sensitive administrative and operational changes.
- Test cross-hospital access denial and secret redaction.
- Perform an independent security review before claiming readiness or regulatory compliance.

MediTrack is not certified HIPAA, NABH, or any other compliance framework.
