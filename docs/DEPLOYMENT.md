# MediTrack Deployment

## Current state

Render and Vercel configuration files are present, but the application is not deployed and no public URLs are verified. Git has no configured remote. Do not push to an unknown repository.

## Backend on Render

The Render Blueprint uses `backend` as its root, builds with `npm ci && npm run build`, starts with `npm start`, and checks `/health`. Configure database values only in Render's private environment settings. Set `DB_SSL=true`, keep certificate verification enabled, and ensure `backend/certs/tidb-cloud-ca.pem` is included in the backend build context. Restrict `CLIENT_URL` to the actual frontend origin after deployment.

## Frontend on Vercel

Set the project root to `frontend` and configure `NEXT_PUBLIC_API_URL` to the deployed API base URL. This value is public. Never put database credentials or session secrets in `NEXT_PUBLIC_*` variables.

## Before deployment

1. Implement and verify authentication and authorization before exposing equipment endpoints publicly.
2. Review the database migration plan and get explicit approval before DDL or data writes.
3. Back up TiDB and verify the restore plan before production migrations.
4. Configure private platform secrets, verified database TLS, and exact CORS origins.
5. Build both apps and test the public health, login, hospital-scope, and equipment flows.
6. Check production logs and browser assets for secrets.

Account login, repository URL, and deployment authorization are not available in the current workspace, so no deployment has been attempted.
