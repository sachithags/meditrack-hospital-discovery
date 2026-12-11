import type { Request, Response } from 'express';
import type { ResultSetHeader, RowDataPacket } from 'mysql2';
import { ZodError } from 'zod';
import { pool } from '../db';
import { AppError, validationDetails } from '../middleware/errorHandler';
import { createMembershipSchema, updateMembershipSchema } from '../validators/membership';

interface MembershipRow extends RowDataPacket {
  membership_id: number;
  user_id: number;
  email: string;
  full_name: string;
  role: string;
  department_id: number | null;
  department_name: string | null;
  is_active: number | boolean;
  created_at: string;
}

const parseId = (value: string | string[]): number => {
  if (typeof value !== 'string') {
    throw new AppError('VALIDATION_ERROR', 400, 'Invalid membership id.', [
      { field: 'id', message: 'id must be a positive integer.' },
    ]);
  }
  const id = Number(value);
  if (!Number.isSafeInteger(id) || id < 1) {
    throw new AppError('VALIDATION_ERROR', 400, 'Invalid membership id.', [
      { field: 'id', message: 'id must be a positive integer.' },
    ]);
  }
  return id;
};

const parse = <T>(schema: { parse: (input: unknown) => T }, input: unknown): T => {
  try {
    return schema.parse(input);
  } catch (error) {
    if (error instanceof ZodError) {
      throw new AppError('VALIDATION_ERROR', 400, 'Request validation failed.', validationDetails(error));
    }
    throw error;
  }
};

const hospitalId = (req: Request): number => {
  if (!req.hospitalContext) throw new AppError('FORBIDDEN', 403, 'A hospital membership is required.');
  return req.hospitalContext.hospitalId;
};

const listSql = `SELECT m.id AS membership_id, u.id AS user_id, u.email, u.full_name,
  m.role, m.department_id, d.name AS department_name, m.is_active, m.created_at
  FROM user_hospital_memberships m
  JOIN users u ON u.id = m.user_id
  LEFT JOIN departments d ON d.id = m.department_id AND d.hospital_id = m.hospital_id
  WHERE m.hospital_id = ? ORDER BY u.full_name, u.email`;

const toMembership = (row: MembershipRow) => ({
  ...row,
  membership_id: Number(row.membership_id),
  user_id: Number(row.user_id),
  department_id: row.department_id === null ? null : Number(row.department_id),
  is_active: Boolean(row.is_active),
});

const ensureDepartment = async (connection: Awaited<ReturnType<typeof pool.getConnection>>, hospital: number, departmentId: number | null) => {
  if (departmentId === null) return;
  const [rows] = await connection.execute<RowDataPacket[]>(
    'SELECT id FROM departments WHERE hospital_id = ? AND id = ? AND is_active = 1 LIMIT 1',
    [hospital, departmentId],
  );
  if (rows.length === 0) throw new AppError('VALIDATION_ERROR', 400, 'Department is not available in this hospital.', [
    { field: 'department_id', message: 'Choose an active department in the selected hospital.' },
  ]);
};

export const listMemberships = async (req: Request, res: Response): Promise<void> => {
  const [rows] = await pool.execute<MembershipRow[]>(listSql, [hospitalId(req)]);
  res.status(200).json({ success: true, data: rows.map(toMembership), meta: { count: rows.length } });
};

export const createMembership = async (req: Request, res: Response): Promise<void> => {
  const input = parse(createMembershipSchema, req.body);
  const selectedHospital = hospitalId(req);
  const connection = await pool.getConnection();
  try {
    await connection.beginTransaction();
    await connection.execute('SELECT id FROM hospitals WHERE id = ? FOR UPDATE', [selectedHospital]);
    await ensureDepartment(connection, selectedHospital, input.department_id);
    const [users] = await connection.execute<RowDataPacket[]>(
      'SELECT id, email, full_name FROM users WHERE email = ? AND is_active = 1 LIMIT 1',
      [input.email.toLowerCase()],
    );
    const user = users[0];
    if (!user) throw new AppError('NOT_FOUND', 404, 'An active registered user with this email was not found.');
    const [result] = await connection.execute<ResultSetHeader>(
      'INSERT INTO user_hospital_memberships (user_id, hospital_id, department_id, role) VALUES (?, ?, ?, ?)',
      [user.id, selectedHospital, input.department_id, input.role],
    );
    await connection.execute(
      `INSERT INTO audit_logs (hospital_id, actor_user_id, action, entity_type, entity_id, details)
       VALUES (?, ?, 'membership_created', 'membership', ?, ?)`,
      [selectedHospital, req.authUser?.id ?? null, String(result.insertId), JSON.stringify({ user_id: user.id, role: input.role })],
    );
    await connection.commit();
    res.status(201).json({ success: true, data: {
      membership_id: Number(result.insertId), user_id: Number(user.id), email: user.email,
      full_name: user.full_name, role: input.role, department_id: input.department_id, is_active: true,
    } });
  } catch (error) {
    await connection.rollback();
    if (typeof error === 'object' && error !== null && 'code' in error && error.code === 'ER_DUP_ENTRY') {
      throw new AppError('DUPLICATE', 409, 'This user already has a membership in the selected hospital.');
    }
    throw error;
  } finally {
    connection.release();
  }
};

export const updateMembership = async (req: Request, res: Response): Promise<void> => {
  const input = parse(updateMembershipSchema, req.body);
  const selectedHospital = hospitalId(req);
  const id = parseId(req.params.id);
  const connection = await pool.getConnection();
  try {
    await connection.beginTransaction();
    await connection.execute('SELECT id FROM hospitals WHERE id = ? FOR UPDATE', [selectedHospital]);
    const [rows] = await connection.execute<RowDataPacket[]>(
      'SELECT id, user_id, role, department_id, is_active FROM user_hospital_memberships WHERE hospital_id = ? AND id = ? FOR UPDATE',
      [selectedHospital, id],
    );
    const current = rows[0];
    if (!current) throw new AppError('NOT_FOUND', 404, 'Membership not found.');
    const role = input.role ?? current.role;
    const departmentId = input.department_id === undefined
      ? (current.department_id === null ? null : Number(current.department_id))
      : input.department_id;
    const isActive = input.is_active ?? Boolean(current.is_active);
    if ((role === 'Department Manager') !== (departmentId !== null)) {
      throw new AppError('VALIDATION_ERROR', 400, 'Department assignment does not match the selected role.', [
        { field: 'department_id', message: 'Department Managers require a department; other roles must not have one.' },
      ]);
    }
    await ensureDepartment(connection, selectedHospital, departmentId);
    if (current.role === 'Hospital Admin' && Boolean(current.is_active) && (role !== 'Hospital Admin' || !isActive)) {
      const [admins] = await connection.execute<RowDataPacket[]>(
        "SELECT id FROM user_hospital_memberships WHERE hospital_id = ? AND role = 'Hospital Admin' AND is_active = 1 FOR UPDATE",
        [selectedHospital],
      );
      if (admins.length <= 1) throw new AppError('CONFLICT', 409, 'The last active Hospital Admin cannot be demoted or deactivated.');
    }
    await connection.execute<ResultSetHeader>(
      'UPDATE user_hospital_memberships SET role = ?, department_id = ?, is_active = ? WHERE hospital_id = ? AND id = ?',
      [role, departmentId, isActive ? 1 : 0, selectedHospital, id],
    );
    await connection.execute(
      `INSERT INTO audit_logs (hospital_id, actor_user_id, action, entity_type, entity_id, details)
       VALUES (?, ?, 'membership_updated', 'membership', ?, ?)`,
      [selectedHospital, req.authUser?.id ?? null, String(id), JSON.stringify({ role, department_id: departmentId, is_active: isActive })],
    );
    const [updated] = await connection.execute<MembershipRow[]>(
      `SELECT m.id AS membership_id, u.id AS user_id, u.email, u.full_name,
       m.role, m.department_id, d.name AS department_name, m.is_active, m.created_at
       FROM user_hospital_memberships m JOIN users u ON u.id = m.user_id
       LEFT JOIN departments d ON d.id = m.department_id AND d.hospital_id = m.hospital_id
       WHERE m.hospital_id = ? AND m.id = ? LIMIT 1`,
      [selectedHospital, id],
    );
    await connection.commit();
    res.status(200).json({ success: true, data: toMembership(updated[0]) });
  } catch (error) {
    await connection.rollback();
    throw error;
  } finally {
    connection.release();
  }
};
