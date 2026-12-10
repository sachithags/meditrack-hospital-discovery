jest.mock('../src/db', () => ({
  pool: { execute: jest.fn(), getConnection: jest.fn() },
}));

import request from 'supertest';
import { pool } from '../src/db';
import { app } from '../src/app';

const execute = pool.execute as jest.Mock;

beforeEach(() => execute.mockReset());

describe('authentication boundary', () => {
  it('requires a session for the current-user endpoint without querying the database', async () => {
    const response = await request(app).get('/api/auth/me');

    expect(response.status).toBe(401);
    expect(response.body.error.code).toBe('UNAUTHORIZED');
    expect(execute).not.toHaveBeenCalled();
  });

  it('requires a session before an equipment request can reach its controller', async () => {
    const response = await request(app).get('/api/equipment').set('x-hospital-id', '17');

    expect(response.status).toBe(401);
    expect(response.body.error.code).toBe('UNAUTHORIZED');
    expect(execute).not.toHaveBeenCalled();
  });

  it('denies a valid user without membership in the selected hospital', async () => {
    execute
      .mockResolvedValueOnce([[{ id: 3, email: 'staff@example.com', full_name: 'Staff User', platform_role: 'User' }], []])
      .mockResolvedValueOnce([[], []]);

    const response = await request(app)
      .get('/api/equipment')
      .set('Cookie', 'meditrack_session=valid-token')
      .set('x-hospital-id', '999');

    expect(response.status).toBe(403);
    expect(response.body.error.code).toBe('FORBIDDEN');
    expect(execute).toHaveBeenCalledTimes(2);
  });

  it('returns an authentication error for an expired or invalid session token', async () => {
    execute.mockResolvedValueOnce([[], []]);

    const response = await request(app)
      .get('/api/equipment')
      .set('Cookie', 'meditrack_session=expired-token')
      .set('x-hospital-id', '22');

    expect(response.status).toBe(401);
    expect(response.body.error.code).toBe('UNAUTHORIZED');
    expect(execute).toHaveBeenCalledTimes(1);
  });

  it('scopes department managers to their assigned equipment department', async () => {
    execute
      .mockResolvedValueOnce([[{ id: 8, email: 'manager@example.com', full_name: 'Department Manager', platform_role: 'User' }], []])
      .mockResolvedValueOnce([[{ role: 'Department Manager', department_id: 5, department_name: 'Cardiology' }], []])
      .mockResolvedValueOnce([[{ id: 3, name: 'Portable ECG', serial_number: 'ECG-2026-003', category: 'ECG', location: 'Block A', department: 'Cardiology', status: 'Available', maintenance_due: null, notes: null, created_at: null, updated_at: null, is_overdue: 0, days_overdue: 0 }], []]);

    const response = await request(app)
      .get('/api/equipment')
      .set('Cookie', 'meditrack_session=valid-token')
      .set('x-hospital-id', '22');

    expect(response.status).toBe(200);
    expect(execute.mock.calls[2][0]).toContain('hospital_id = ?');
    expect(execute.mock.calls[2][0]).toContain('department = ?');
    expect(execute.mock.calls[2][1]).toEqual([22, 'Cardiology', 'Cardiology', null, null, 0]);
  });

  it('denies read-only members equipment creation before the insert query', async () => {
    execute
      .mockResolvedValueOnce([[{ id: 4, email: 'viewer@example.com', full_name: 'Viewer', platform_role: 'User' }], []])
      .mockResolvedValueOnce([[{ role: 'Viewer', department_id: null, department_name: null }], []]);

    const response = await request(app)
      .post('/api/equipment')
      .set('Origin', 'http://localhost:3000')
      .set('Cookie', 'meditrack_session=valid-token')
      .set('x-hospital-id', '22')
      .send({ name: 'ECG', serial_number: 'ECG-TEST-01', category: 'ECG', location: 'Unit A', department: 'Cardiology' });

    expect(response.status).toBe(403);
    expect(response.body.error.code).toBe('FORBIDDEN');
    expect(execute).toHaveBeenCalledTimes(2);
  });

  it('requires an allowed browser origin for login attempts', async () => {
    const response = await request(app).post('/api/auth/login').send({ email: 'user@example.com', password: 'secret' });

    expect(response.status).toBe(403);
    expect(response.body.error.code).toBe('FORBIDDEN');
    expect(execute).not.toHaveBeenCalled();
  });

  it('validates login input before accessing the database', async () => {
    const response = await request(app)
      .post('/api/auth/login')
      .set('Origin', 'http://localhost:3000')
      .send({ email: 'not-an-email', password: '' });

    expect(response.status).toBe(400);
    expect(response.body.error.code).toBe('VALIDATION_ERROR');
    expect(execute).not.toHaveBeenCalled();
  });
});
