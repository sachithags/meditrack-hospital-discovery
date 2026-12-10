# TiDB Cloud CA certificate

Download the CA certificate from the TiDB Cloud Connect dialog and save it here as `tidb-cloud-ca.pem`:

`backend/certs/tidb-cloud-ca.pem`

The backend resolves this file relative to its source or compiled directory, so the path works on Windows and when the `backend/` folder is deployed to Render. Keep certificate verification enabled. The CA certificate is public certificate material, not a database password.
