jest.mock('../src/db', () => ({
  pool: { execute: jest.fn() },
}));

jest.mock('../src/middleware/auth', () => ({
  requireAuth: (_req: unknown, _res: unknown, next: () => void) => next(),
  requireHospitalAccess: (req: { hospitalContext?: unknown }, _res: unknown, next: () => void) => {
    req.hospitalContext = { hospitalId: 42, role: 'Hospital Admin', departmentId: null, departmentName: null };
    next();
  },
  requireTrustedOrigin: (_req: unknown, _res: unknown, next: () => void) => next(),
  requireRoles: () => (_req: unknown, _res: unknown, next: () => void) => next(),
}));

import request from 'supertest';
import { pool } from '../src/db';
import { app } from '../src/app';

const execute = pool.execute as jest.Mock;

const sampleRow = {
  id: 7,
  name: 'MRI Scanner',
  serial_number: 'MRI-2024-007',
  category: 'MRI',
  location: 'Block A, Floor 2',
  department: 'Radiology',
  status: 'Available',
  maintenance_due: '2026-12-01',
  notes: null,
  created_at: '2026-01-01 10:00:00',
  updated_at: '2026-01-01 10:00:00',
  is_overdue: 1,
  days_overdue: 9,
};

const dbResult = (rows: unknown[]): [unknown[], unknown[]] => [rows, []];

beforeEach(() => {
  execute.mockReset();
});

describe('MediTrack API', () => {
  it('returns process liveness on /health without querying the database', async () => {
    const response = await request(app).get('/health');

    expect(response.status).toBe(200);
    expect(response.body).toEqual({ status: 'ok' });
    expect(execute).not.toHaveBeenCalled();
  });

  it('confirms database readiness on /ready when SELECT 1 succeeds', async () => {
    execute.mockResolvedValueOnce(dbResult([]));

    const response = await request(app).get('/ready');

    expect(response.status).toBe(200);
    expect(response.body).toEqual({ status: 'ready', database: 'connected' });
    expect(execute).toHaveBeenCalledWith('SELECT 1');
  });

  it('reports database unavailability accurately on /ready without leaking internal errors', async () => {
    execute.mockRejectedValueOnce(
      Object.assign(new Error('Access denied for user secret_user'), { code: 'ER_ACCESS_DENIED_ERROR' }),
    );

    const response = await request(app).get('/ready');

    expect(response.status).toBe(503);
    expect(response.body).toEqual({ status: 'not_ready', database: 'unavailable' });
    expect(JSON.stringify(response.body)).not.toMatch(/ER_ACCESS_DENIED_ERROR|secret_user/);
  });

  it('lists equipment with computed overdue fields and filters', async () => {
    execute.mockResolvedValueOnce(dbResult([sampleRow]));

    const response = await request(app).get('/api/equipment?status=Available&overdue=true');

    expect(response.status).toBe(200);
    expect(response.body.success).toBe(true);
    expect(response.body.meta.count).toBe(1);
    expect(response.body.data[0]).toMatchObject({
      id: 7,
      is_overdue: true,
      days_overdue: 9,
    });
    expect(execute.mock.calls[0][0]).toContain('maintenance_due < CURDATE()');
    expect(execute.mock.calls[0][1]).toEqual([42, null, null, 'Available', 'Available', 1]);
  });

  it('preserves nullable status and timestamp columns from the existing schema', async () => {
    execute.mockResolvedValueOnce(dbResult([{
      ...sampleRow,
      status: null,
      created_at: null,
      updated_at: null,
    }]));

    const response = await request(app).get('/api/equipment');

    expect(response.status).toBe(200);
    expect(response.body.data[0]).toMatchObject({
      status: null,
      created_at: null,
      updated_at: null,
    });
  });

  it('rejects an invalid status query with a validation error', async () => {
    const response = await request(app).get('/api/equipment?status=Broken');

    expect(response.status).toBe(400);
    expect(response.body.error.code).toBe('VALIDATION_ERROR');
    expect(execute).not.toHaveBeenCalled();
  });

  it('returns one equipment item by id', async () => {
    execute.mockResolvedValueOnce(dbResult([sampleRow]));

    const response = await request(app).get('/api/equipment/7');

    expect(response.status).toBe(200);
    expect(response.body.data.serial_number).toBe('MRI-2024-007');
    expect(execute.mock.calls[0][1]).toEqual([42, 7, null, null]);
  });

  it('rejects a non-integer id', async () => {
    const response = await request(app).get('/api/equipment/not-a-number');

    expect(response.status).toBe(400);
    expect(response.body.error.code).toBe('VALIDATION_ERROR');
    expect(execute).not.toHaveBeenCalled();
  });

  it('returns 404 for an unknown equipment id', async () => {
    execute.mockResolvedValueOnce(dbResult([]));

    const response = await request(app).get('/api/equipment/99999');

    expect(response.status).toBe(404);
    expect(response.body.error.code).toBe('NOT_FOUND');
  });

  it('creates equipment and applies the default Available status', async () => {
    execute
      .mockResolvedValueOnce([{ insertId: 8 }, []])
      .mockResolvedValueOnce(dbResult([{ ...sampleRow, id: 8, status: 'Available' }]));

    const response = await request(app).post('/api/equipment').send({
      name: 'Portable ECG',
      serial_number: 'ECG-2026-008',
      category: 'ECG',
      location: 'Block B, Floor 1',
      department: 'Cardiology',
    });

    expect(response.status).toBe(201);
    expect(execute.mock.calls[0][1]).toEqual([
      42,
      'Portable ECG',
      'ECG-2026-008',
      'ECG',
      'Block B, Floor 1',
      'Cardiology',
      'Available',
      null,
      null,
    ]);
  });

  it('rejects invalid equipment input', async () => {
    const response = await request(app).post('/api/equipment').send({
      name: 'Invalid equipment',
      serial_number: 'INVALID-001',
      category: 'CT',
      location: 'Block A',
      department: 'Radiology',
    });

    expect(response.status).toBe(400);
    expect(response.body.error.code).toBe('VALIDATION_ERROR');
    expect(execute).not.toHaveBeenCalled();
  });

  it('maps duplicate serial numbers to HTTP 409 on create', async () => {
    execute.mockRejectedValueOnce({ code: 'ER_DUP_ENTRY' });

    const response = await request(app).post('/api/equipment').send({
      name: 'Duplicate ECG',
      serial_number: sampleRow.serial_number,
      category: 'ECG',
      location: 'Block B, Floor 1',
      department: 'Cardiology',
    });

    expect(response.status).toBe(409);
    expect(response.body.error.code).toBe('DUPLICATE');
  });

  it('fully updates an equipment item', async () => {
    execute
      .mockResolvedValueOnce([{ affectedRows: 1 }, []])
      .mockResolvedValueOnce(dbResult([{ ...sampleRow, name: 'Updated MRI Scanner', status: 'In Use' }]));

    const response = await request(app).put('/api/equipment/7').send({
      name: 'Updated MRI Scanner',
      serial_number: 'MRI-2024-007',
      category: 'MRI',
      location: 'Block A, Floor 2',
      department: 'Radiology',
      status: 'In Use',
      maintenance_due: '2027-01-15',
      notes: 'Updated service schedule',
    });

    expect(response.status).toBe(200);
    expect(response.body.data.name).toBe('Updated MRI Scanner');
    expect(response.body.data.status).toBe('In Use');
    expect(execute.mock.calls[0][0]).toContain('UPDATE equipment SET');
    expect(execute.mock.calls[0][1]).toHaveLength(12);
  });

  it('updates equipment and maps duplicate serial numbers to HTTP 409', async () => {
    execute.mockRejectedValueOnce({ code: 'ER_DUP_ENTRY' });

    const response = await request(app).put('/api/equipment/7').send({
      name: 'Updated MRI',
      serial_number: 'MRI-2025-008',
      category: 'MRI',
      location: 'Block A, Floor 2',
      department: 'Radiology',
    });

    expect(response.status).toBe(409);
    expect(response.body.error.code).toBe('DUPLICATE');
  });

  it('deletes an existing item', async () => {
    execute.mockResolvedValueOnce([{ affectedRows: 1 }, []]);

    const response = await request(app).delete('/api/equipment/7');

    expect(response.status).toBe(200);
    expect(response.body.data).toEqual({ id: 7 });
    expect(execute.mock.calls[0][1]).toEqual([7, 42, null, null]);
  });

  it('returns a consistent 404 for an unknown route', async () => {
    const response = await request(app).get('/unknown');

    expect(response.status).toBe(404);
    expect(response.body.error.code).toBe('NOT_FOUND');
  });
});
