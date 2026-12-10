import 'dotenv/config';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import mysql from 'mysql2/promise';

const dbPort = Number(process.env.DB_PORT ?? 4000);
const caCertificatePath = resolve(__dirname, '..', 'certs', 'tidb-cloud-ca.pem');
const ssl = process.env.DB_SSL === 'true'
  ? {
      ca: readFileSync(caCertificatePath),
      minVersion: 'TLSv1.2' as const,
      rejectUnauthorized: true,
    }
  : undefined;

export const pool = mysql.createPool({
  host: process.env.DB_HOST,
  port: dbPort,
  user: process.env.DB_USER,
  password: process.env.DB_PASSWORD,
  database: process.env.DB_NAME,
  waitForConnections: true,
  connectionLimit: 10,
  dateStrings: true,
  ...(ssl ? { ssl } : {}),
});
