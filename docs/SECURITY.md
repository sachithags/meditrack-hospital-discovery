# MediTrack Security

## Implemented controls

- Express Helmet security headers.
- CORS allowlisting through `CLIENT_URL` and the local development origin.
- Zod request validation and centralized error responses.
- Parameterized SQL through `mysql2/promise`.
- TiDB TLS with a configured CA, TLS 1.2 minimum, and certificate verification enabled.
- `.env` files are ignored by Git; the private backend `.env` is not tracked.
- Auth code now hashes passwords with bcryptjs, stores only SHA-256 hashes of random session tokens, issues 12-hour HttpOnly cookies, requires allowed browser origins for state-changing auth requests, and rate-limits login/onboarding attempts.
- Equipment endpoints now require a session and verified membership in the `x-hospital-id` context; SQL reads/writes are scoped to that hospital, and Department Managers are constrained to their assigned department.
- Public discovery API routes (`/api/public/*`) are strictly `GET`-only with Zod validation and expose no `POST`, `PUT`, `PATCH`, or `DELETE` operations.
- The public Next.js frontend exposes zero authentication/registration barriers or write/admin forms; legacy auth/write routes redirect to `/`.
- Map provider configuration (`NEXT_PUBLIC_MAP_PROVIDER`) contains no API secrets in frontend source code.

## Critical gaps

- Equipment routes now enforce auth and hospital scope in code, but cannot run against the current production schema before the isolated migration is applied and database-backed cross-tenant tests pass. Do not deploy until those checks complete.
- The identity migration has not been applied; auth routes cannot yet be integration-tested against TiDB.
- Equipment tenant scoping has mocked route coverage but has not yet been verified against a migrated database. Other operational modules are not implemented.
- Auth/tenant tests mock the database and verify boundary decisions and query scoping; credential lifecycle and cross-tenant behavior still need isolated-database integration tests.
- The rate limiter is in-process and must be replaced or backed by shared storage before horizontal multi-instance deployment.
- The existing equipment table has no hospital relationship.
- Deployment and production security have not been verified.

## Required before public deployment

- Complete isolated-database integration testing of password hashing, secure session cookies, login rate limiting, and initial-admin onboarding.
- Extend backend role and hospital membership checks to every future protected module.
- Complete origin/CSRF behavior tests for cookie-authenticated state changes.
- Use least-privilege database accounts for runtime and migrations.
- Add audit events for sensitive administrative and operational changes.
- Test cross-hospital access denial and secret redaction.
- Perform an independent security review before claiming readiness or regulatory compliance.

MediTrack is not certified HIPAA, NABH, or any other compliance framework.
