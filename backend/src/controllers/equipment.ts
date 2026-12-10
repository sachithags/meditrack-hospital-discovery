import type { Request, Response } from 'express';
import type { ResultSetHeader, RowDataPacket } from 'mysql2';
import { ZodError } from 'zod';
import { pool } from '../db';
import { AppError, validationDetails } from '../middleware/errorHandler';
import type { ApiSuccess, Equipment, EquipmentInput, EquipmentStatus } from '../types';
import {
  createEquipmentSchema,
  listEquipmentQuerySchema,
  updateEquipmentSchema,
} from '../validators/equipment';

interface EquipmentRow extends RowDataPacket {
  id: number;
  name: string;
  serial_number: string;
  category: Equipment['category'];
  location: string;
  department: string;
  status: EquipmentStatus | null;
  maintenance_due: string | null;
  notes: string | null;
  created_at: string | null;
  updated_at: string | null;
  is_overdue: number | boolean;
  days_overdue: number;
}

const equipmentSelect =
  'SELECT id, name, serial_number, category, location, department, status, maintenance_due, notes, created_at, updated_at, ' +
  '(maintenance_due IS NOT NULL AND maintenance_due < CURDATE()) AS is_overdue, ' +
  'CASE WHEN maintenance_due IS NOT NULL AND maintenance_due < CURDATE() THEN DATEDIFF(CURDATE(), maintenance_due) ELSE 0 END AS days_overdue ' +
  'FROM equipment';

const toEquipment = (row: EquipmentRow): Equipment => ({
  ...row,
  id: Number(row.id),
  is_overdue: Boolean(row.is_overdue),
  days_overdue: Number(row.days_overdue),
});

const getEquipmentById = async (id: number, hospitalId: number, departmentName: string | null): Promise<Equipment | null> => {
  const [rows] = await pool.execute<EquipmentRow[]>(
    equipmentSelect + ' WHERE hospital_id = ? AND id = ? AND (? IS NULL OR department = ?)',
    [hospitalId, id, departmentName, departmentName],
  );
  return rows.length > 0 ? toEquipment(rows[0]) : null;
};

const getHospitalContext = (req: Request): { hospitalId: number; role: string; departmentName: string | null } => {
  if (!req.hospitalContext) throw new AppError('FORBIDDEN', 403, 'A hospital membership is required.');
  return req.hospitalContext;
};

const readId = (value: unknown): number => {
  if (typeof value !== 'string') {
    throw new AppError('VALIDATION_ERROR', 400, 'Invalid equipment id.', [
      { field: 'id', message: 'id must be a positive integer.' },
    ]);
  }
  const id = Number(value);
  if (!value || !Number.isInteger(id) || id < 1) {
    throw new AppError('VALIDATION_ERROR', 400, 'Invalid equipment id.', [
      { field: 'id', message: 'id must be a positive integer.' },
    ]);
  }
  return id;
};

const parseBody = (body: unknown, schema: typeof createEquipmentSchema): EquipmentInput => {
  try {
    return schema.parse(body) as EquipmentInput;
  } catch (error) {
    if (error instanceof ZodError) {
      throw new AppError(
        'VALIDATION_ERROR',
        400,
        'Request validation failed.',
        validationDetails(error),
      );
    }
    throw error;
  }
};

const isDuplicateEntryError = (error: unknown): boolean => {
  return (
    typeof error === 'object' &&
    error !== null &&
    'code' in error &&
    error.code === 'ER_DUP_ENTRY'
  );
};

const throwDuplicateError = (): never => {
  throw new AppError('DUPLICATE', 409, 'An equipment item with this serial_number already exists.', [
    { field: 'serial_number', message: 'serial_number must be unique.' },
  ]);
};

export const listEquipment = async (req: Request, res: Response): Promise<void> => {
  const context = getHospitalContext(req);
  const parsed = listEquipmentQuerySchema.safeParse(req.query);
  if (!parsed.success) {
    throw new AppError(
      'VALIDATION_ERROR',
      400,
      'Request validation failed.',
      validationDetails(parsed.error),
    );
  }

  const status = parsed.data.status ?? null;
  const overdue = parsed.data.overdue === 'true' ? 1 : 0;
  const [rows] = await pool.execute<EquipmentRow[]>(
    equipmentSelect +
      ' WHERE hospital_id = ? AND (? IS NULL OR department = ?) AND (? IS NULL OR status = ?) AND (? = 0 OR (maintenance_due IS NOT NULL AND maintenance_due < CURDATE()))' +
      ' ORDER BY maintenance_due IS NULL, maintenance_due ASC, id DESC',
    [context.hospitalId, context.role === 'Department Manager' ? context.departmentName : null, context.role === 'Department Manager' ? context.departmentName : null, status, status, overdue],
  );

  const data = rows.map(toEquipment);
  const response: ApiSuccess<Equipment[]> = {
    success: true,
    data,
    meta: { count: data.length },
  };
  res.status(200).json(response);
};

export const getEquipment = async (req: Request, res: Response): Promise<void> => {
  const context = getHospitalContext(req);
  const item = await getEquipmentById(readId(req.params.id), context.hospitalId, context.role === 'Department Manager' ? context.departmentName : null);
  if (!item) {
    throw new AppError('NOT_FOUND', 404, 'Equipment not found.');
  }
  const response: ApiSuccess<Equipment> = { success: true, data: item };
  res.status(200).json(response);
};

export const createEquipment = async (req: Request, res: Response): Promise<void> => {
  const context = getHospitalContext(req);
  const input = parseBody(req.body, createEquipmentSchema);
  if (context.role === 'Department Manager' && input.department !== context.departmentName) {
    throw new AppError('FORBIDDEN', 403, 'You can only manage equipment in your assigned department.');
  }
  try {
    const [result] = await pool.execute<ResultSetHeader>(
      'INSERT INTO equipment (hospital_id, name, serial_number, category, location, department, status, maintenance_due, notes) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)',
      [
        context.hospitalId,
        input.name,
        input.serial_number,
        input.category,
        input.location,
        input.department,
        input.status,
        input.maintenance_due ?? null,
        input.notes ?? null,
      ],
    );
    const item = await getEquipmentById(result.insertId, context.hospitalId, context.role === 'Department Manager' ? context.departmentName : null);
    if (!item) {
      throw new AppError('INTERNAL', 500, 'An unexpected error occurred.');
    }
    const response: ApiSuccess<Equipment> = { success: true, data: item };
    res.status(201).json(response);
  } catch (error) {
    if (isDuplicateEntryError(error)) {
      throwDuplicateError();
    }
    throw error;
  }
};

export const updateEquipment = async (req: Request, res: Response): Promise<void> => {
  const context = getHospitalContext(req);
  const id = readId(req.params.id);
  const input = parseBody(req.body, updateEquipmentSchema);
  if (context.role === 'Department Manager' && input.department !== context.departmentName) {
    throw new AppError('FORBIDDEN', 403, 'You can only manage equipment in your assigned department.');
  }
  try {
    const [result] = await pool.execute<ResultSetHeader>(
      'UPDATE equipment SET name = ?, serial_number = ?, category = ?, location = ?, department = ?, status = ?, maintenance_due = ?, notes = ? WHERE id = ? AND hospital_id = ? AND (? IS NULL OR department = ?)',
      [
        input.name,
        input.serial_number,
        input.category,
        input.location,
        input.department,
        input.status,
        input.maintenance_due ?? null,
        input.notes ?? null,
        id,
        context.hospitalId,
        context.role === 'Department Manager' ? context.departmentName : null,
        context.role === 'Department Manager' ? context.departmentName : null,
      ],
    );
    if (result.affectedRows === 0) {
      const existing = await getEquipmentById(id, context.hospitalId, context.role === 'Department Manager' ? context.departmentName : null);
      if (!existing) {
        throw new AppError('NOT_FOUND', 404, 'Equipment not found.');
      }
    }
    const item = await getEquipmentById(id, context.hospitalId, context.role === 'Department Manager' ? context.departmentName : null);
    if (!item) {
      throw new AppError('NOT_FOUND', 404, 'Equipment not found.');
    }
    const response: ApiSuccess<Equipment> = { success: true, data: item };
    res.status(200).json(response);
  } catch (error) {
    if (isDuplicateEntryError(error)) {
      throwDuplicateError();
    }
    throw error;
  }
};

export const deleteEquipment = async (req: Request, res: Response): Promise<void> => {
  const context = getHospitalContext(req);
  const id = readId(req.params.id);
  const [result] = await pool.execute<ResultSetHeader>(
    'DELETE FROM equipment WHERE id = ? AND hospital_id = ? AND (? IS NULL OR department = ?)',
    [id, context.hospitalId, context.role === 'Department Manager' ? context.departmentName : null, context.role === 'Department Manager' ? context.departmentName : null],
  );
  if (result.affectedRows === 0) {
    throw new AppError('NOT_FOUND', 404, 'Equipment not found.');
  }
  const response: ApiSuccess<{ id: number }> = { success: true, data: { id } };
  res.status(200).json(response);
};
