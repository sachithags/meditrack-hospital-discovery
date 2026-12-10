import { timingSafeEqual, randomBytes } from 'node:crypto';
import type { Request, Response } from 'express';
import type { ResultSetHeader, RowDataPacket } from 'mysql2';
import bcrypt from 'bcryptjs';
import { pool } from '../db';
import { AppError, validationDetails } from '../middleware/errorHandler';
import { hashPassword, verifyPassword } from '../auth/password';
import { createSessionToken, hashSessionToken, setSessionCookie, clearSessionCookie, sessionLifetimeSeconds } from '../auth/session';
import { loginSchema, registerSchema } from '../validators/auth';
import type { AuthUser } from '../types';
import { ZodError } from 'zod';

const dummyHash = bcrypt.hash('MediTrack-invalid-login-dummy', 12);

const readBody = <T>(schema: { parse: (body: unknown) => T }, body: unknown): T => {
  try {
    return schema.parse(body);
  } catch (error) {
    if (error instanceof ZodError) {
      throw new AppError('VALIDATION_ERROR', 400, 'Request validation failed.', validationDetails(error));
    }
    throw error;
  }
};

const registrationCodeMatches = (provided: string, configured: string | undefined): boolean => {
  if (!configured) return false;
  const providedBytes = Buffer.from(provided);
  const configuredBytes = Buffer.from(configured);
  return providedBytes.length === configuredBytes.length && timingSafeEqual(providedBytes, configuredBytes);
};

const createSession = async (userId: number): Promise<string> => {
  const token = createSessionToken();
  await pool.execute(
    `INSERT INTO sessions (token_hash, user_id, expires_at)
     VALUES (?, ?, DATE_ADD(CURRENT_TIMESTAMP, INTERVAL 12 HOUR))`,
    [hashSessionToken(token), userId],
  );
  return token;
};

export const registerHospitalAdmin = async (req: Request, res: Response): Promise<void> => {
  const input = readBody(registerSchema, req.body);
  if (!registrationCodeMatches(input.registration_code, process.env.HOSPITAL_REGISTRATION_SECRET)) {
    throw new AppError('FORBIDDEN', 403, 'Hospital onboarding is not enabled or the registration code is invalid.');
  }

  const passwordHash = await hashPassword(input.password);
  const connection = await pool.getConnection();
  const token = createSessionToken();
  let userId = 0;
  let hospitalId = 0;
  try {
    await connection.beginTransaction();
    const [hospitalResult] = await connection.execute<ResultSetHeader>(
      `INSERT INTO hospitals (
        hospital_code, name, hospital_type, address, city, state, country,
        postal_code, contact_number, official_email, time_zone
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        input.hospital.hospital_code,
        input.hospital.name,
        input.hospital.hospital_type ?? null,
        input.hospital.address ?? null,
        input.hospital.city ?? null,
        input.hospital.state ?? null,
        input.hospital.country ?? null,
        input.hospital.postal_code ?? null,
        input.hospital.contact_number ?? null,
        input.hospital.official_email ?? null,
        input.hospital.time_zone,
      ],
    );
    hospitalId = Number(hospitalResult.insertId);

    const [userResult] = await connection.execute<ResultSetHeader>(
      `INSERT INTO users (email, password_hash, full_name)
       VALUES (?, ?, ?)`,
      [input.email.toLowerCase(), passwordHash, input.full_name],
    );
    userId = Number(userResult.insertId);
    await connection.execute(
      `INSERT INTO user_hospital_memberships (user_id, hospital_id, role)
       VALUES (?, ?, 'Hospital Admin')`,
      [userId, hospitalId],
    );
    await connection.execute(
      `INSERT INTO sessions (token_hash, user_id, expires_at)
       VALUES (?, ?, DATE_ADD(CURRENT_TIMESTAMP, INTERVAL 12 HOUR))`,
      [hashSessionToken(token), userId],
    );
    await connection.execute(
      `INSERT INTO audit_logs (hospital_id, actor_user_id, action, entity_type, entity_id)
       VALUES (?, ?, 'hospital_admin_registered', 'hospital', ?)`,
      [hospitalId, userId, String(hospitalId)],
    );
    await connection.commit();
  } catch (error) {
    await connection.rollback();
    if (typeof error === 'object' && error !== null && 'code' in error && error.code === 'ER_DUP_ENTRY') {
      throw new AppError('DUPLICATE', 409, 'The email or hospital code is already registered.');
    }
    throw error;
  } finally {
    connection.release();
  }

  setSessionCookie(res, token);
  res.status(201).json({
    success: true,
    data: {
      user: { id: userId, email: input.email.toLowerCase(), full_name: input.full_name, platform_role: 'User' },
      hospital: { id: hospitalId, hospital_code: input.hospital.hospital_code, name: input.hospital.name },
    },
  });
};

export const login = async (req: Request, res: Response): Promise<void> => {
  const input = readBody(loginSchema, req.body);
  const email = input.email.toLowerCase();
  const [rows] = await pool.execute<(RowDataPacket & AuthUser & { password_hash: string; is_active: number })[]>(
    `SELECT id, email, full_name, platform_role, password_hash, is_active
     FROM users WHERE email = ? LIMIT 1`,
    [email],
  );
  const account = rows[0];
  const storedHash = account?.password_hash ?? await dummyHash;
  const passwordMatches = await verifyPassword(input.password, storedHash);
  if (!account || !account.is_active || !passwordMatches) {
    throw new AppError('UNAUTHORIZED', 401, 'Email or password is incorrect.');
  }

  const token = await createSession(Number(account.id));
  setSessionCookie(res, token);
  res.status(200).json({
    success: true,
    data: {
      user: {
        id: Number(account.id),
        email: account.email,
        full_name: account.full_name,
        platform_role: account.platform_role,
      },
    },
  });
};

export const logout = async (req: Request, res: Response): Promise<void> => {
  if (req.sessionTokenHash) {
    await pool.execute('DELETE FROM sessions WHERE token_hash = ?', [req.sessionTokenHash]);
  }
  clearSessionCookie(res);
  res.status(200).json({ success: true, data: { logged_out: true } });
};

export const currentUser = async (req: Request, res: Response): Promise<void> => {
  const user = req.authUser;
  if (!user) throw new AppError('UNAUTHORIZED', 401, 'Authentication is required.');

  let hospitals: RowDataPacket[];
  if (user.platform_role === 'Super Admin') {
    const [rows] = await pool.execute<RowDataPacket[]>(
      "SELECT id, hospital_code, name, city, state, 'Super Admin' AS role FROM hospitals WHERE is_active = 1 ORDER BY name",
    );
    hospitals = rows;
  } else {
    const [rows] = await pool.execute<RowDataPacket[]>(
      `SELECT h.id, h.hospital_code, h.name, h.city, h.state, m.role
       FROM user_hospital_memberships m
       JOIN hospitals h ON h.id = m.hospital_id
       WHERE m.user_id = ? AND m.is_active = 1 AND h.is_active = 1
       ORDER BY h.name`,
      [user.id],
    );
    hospitals = rows;
  }

  res.status(200).json({ success: true, data: { user, hospitals } });
};

