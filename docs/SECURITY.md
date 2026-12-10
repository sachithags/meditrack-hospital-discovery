# MediTrack Security

## Implemented controls

- Express Helmet security headers.
- CORS allowlisting through `CLIENT_URL` and the local development origin.
- Zod request validation and centralized error responses.
- Parameterized SQL through `mysql2/promise`.
- TiDB TLS with a configured CA, TLS 1.2 minimum, and certificate verification enabled.
- `.env` files are ignored by Git; the private backend `.env` is not tracked.

## Critical gaps

- The current API has no authentication or authorization. Equipment reads and writes are not protected by user identity.
- There is no hospital membership model or tenant isolation. Do not expose the current API as a multi-hospital service.
- There are no users, password hashes, secure sessions/cookies, login rate limits, CSRF protections, or audit logs.
- The existing equipment table has no hospital relationship.
- Deployment and production security have not been verified.

## Required before public deployment

- Implement password hashing with Argon2id or bcrypt, secure session cookies, login rate limiting, and a safe initial-admin onboarding process.
- Enforce role and hospital membership on every protected backend action.
- Add CSRF protection for cookie-authenticated state changes and validate allowed origins.
- Use least-privilege database accounts for runtime and migrations.
- Add audit events for sensitive administrative and operational changes.
- Test cross-hospital access denial and secret redaction.
- Perform an independent security review before claiming readiness or regulatory compliance.

MediTrack is not certified HIPAA, NABH, or any other compliance framework.
