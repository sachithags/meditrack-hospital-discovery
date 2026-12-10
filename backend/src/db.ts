import 'dotenv/config';
import mysql from 'mysql2/promise';

const dbPort = Number(process.env.DB_PORT ?? 4000);

export const pool = mysql.createPool({
  host: process.env.DB_HOST,
  port: dbPort,
  user: process.env.DB_USER,
  password: process.env.DB_PASSWORD,
  database: process.env.DB_NAME,
  waitForConnections: true,
  connectionLimit: 10,
  dateStrings: true,
  ...(process.env.DB_SSL === 'true'
    ? { ssl: { minVersion: 'TLSv1.2' as const, rejectUnauthorized: true } }
    : {}),
});
