import type { RequestHandler } from 'express';
import type { RowDataPacket } from 'mysql2';
import { pool } from '../db';
import { AppError, asyncHandler } from './errorHandler';
import { getSessionToken, hashSessionToken } from '../auth/session';
import { isAllowedOrigin } from './origin';
import type { AuthUser, HospitalRole } from '../types';

interface AuthRow extends RowDataPacket, AuthUser {}

export const requireTrustedOrigin: RequestHandler = (req, _res, next) => {
  const origin = req.get('origin');
  if (!origin || !isAllowedOrigin(origin)) {
    next(new AppError('FORBIDDEN', 403, 'Request origin is not allowed.'));
    return;
  }
  next();
};

export const requireAuth: RequestHandler = asyncHandler(async (req, _res, next) => {
  const token = getSessionToken(req);
  if (!token) throw new AppError('UNAUTHORIZED', 401, 'Authentication is required.');

  const tokenHash = hashSessionToken(token);
  const [rows] = await pool.execute<AuthRow[]>(
    `SELECT u.id, u.email, u.full_name, u.platform_role
     FROM sessions s
     JOIN users u ON u.id = s.user_id
     WHERE s.token_hash = ? AND s.expires_at > CURRENT_TIMESTAMP AND u.is_active = 1
     LIMIT 1`,
    [tokenHash],
  );
  if (rows.length === 0) throw new AppError('UNAUTHORIZED', 401, 'Authentication is required.');

  req.authUser = {
    id: Number(rows[0].id),
    email: rows[0].email,
    full_name: rows[0].full_name,
    platform_role: rows[0].platform_role,
  };
  req.sessionTokenHash = tokenHash;
  next();
});

export const requireHospitalAccess: RequestHandler = asyncHandler(async (req, _res, next) => {
  const user = req.authUser;
  const selected = req.get('x-hospital-id');
  const hospitalId = selected ? Number(selected) : NaN;
  if (!user) throw new AppError('UNAUTHORIZED', 401, 'Authentication is required.');
  if (!Number.isSafeInteger(hospitalId) || hospitalId < 1) {
    throw new AppError('VALIDATION_ERROR', 400, 'Select a hospital to continue.', [
      { field: 'hospital_id', message: 'A positive x-hospital-id is required.' },
    ]);
  }

  if (user.platform_role === 'Super Admin') {
    const [hospitals] = await pool.execute<RowDataPacket[]>(
      'SELECT id FROM hospitals WHERE id = ? AND is_active = 1 LIMIT 1',
      [hospitalId],
    );
    if (hospitals.length === 0) throw new AppError('NOT_FOUND', 404, 'Hospital not found.');
    req.hospitalContext = {
      hospitalId,
      role: 'Super Admin',
      departmentId: null,
      departmentName: null,
    };
    next();
    return;
  }

  const [memberships] = await pool.execute<RowDataPacket[]>(
    `SELECT m.role, m.department_id, d.name AS department_name
     FROM user_hospital_memberships m
     JOIN hospitals h ON h.id = m.hospital_id AND h.is_active = 1
     LEFT JOIN departments d ON d.id = m.department_id AND d.hospital_id = m.hospital_id
     WHERE m.user_id = ? AND m.hospital_id = ? AND m.is_active = 1
     LIMIT 1`,
    [user.id, hospitalId],
  );
  const membership = memberships[0];
  if (!membership) throw new AppError('FORBIDDEN', 403, 'You do not have access to this hospital.');
  if (membership.role === 'Department Manager' && !membership.department_id) {
    throw new AppError('FORBIDDEN', 403, 'A department assignment is required for this account.');
  }

  req.hospitalContext = {
    hospitalId,
    role: membership.role as HospitalRole,
    departmentId: membership.department_id === null ? null : Number(membership.department_id),
    departmentName: membership.department_name ?? null,
  };
  next();
});

export const requireRoles = (...roles: HospitalRole[]): RequestHandler => (req, _res, next) => {
  const role = req.hospitalContext?.role;
  if (!role) {
    next(new AppError('FORBIDDEN', 403, 'A hospital membership is required.'));
    return;
  }
  if (role !== 'Super Admin' && !roles.includes(role)) {
    next(new AppError('FORBIDDEN', 403, 'You do not have permission to perform this action.'));
    return;
  }
  next();
};

