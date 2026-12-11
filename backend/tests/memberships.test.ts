jest.mock('../src/db', () => ({ pool: { execute: jest.fn(), getConnection: jest.fn() } }));

import request from 'supertest';
import { app } from '../src/app';
import { pool } from '../src/db';

const execute = pool.execute as jest.Mock;
const getConnection = pool.getConnection as jest.Mock;

const adminContext = (role = 'Hospital Admin') => {
  execute
    .mockResolvedValueOnce([[{ id: 7, email: 'admin@hospital.test', full_name: 'Hospital Admin', platform_role: 'User' }], []])
    .mockResolvedValueOnce([[{ role, department_id: null, department_name: null }], []]);
};

beforeEach(() => {
  execute.mockReset();
  getConnection.mockReset();
});

describe('hospital membership management', () => {
  it('lists only memberships in the selected hospital for a Hospital Admin', async () => {
    adminContext();
    execute.mockResolvedValueOnce([[{
      membership_id: 21, user_id: 8, email: 'staff@hospital.test', full_name: 'Staff Member',
      role: 'Staff', department_id: null, department_name: null, is_active: 1, created_at: '2026-12-11 00:00:00',
    }], []]);

    const response = await request(app).get('/api/memberships')
      .set('Cookie', 'meditrack_session=valid-session')
      .set('x-hospital-id', '22');

    expect(response.status).toBe(200);
    expect(response.body.meta.count).toBe(1);
    expect(response.body.data[0]).toMatchObject({ membership_id: 21, role: 'Staff', is_active: true });
    expect(execute.mock.calls[2][0]).toContain('WHERE m.hospital_id = ?');
    expect(execute.mock.calls[2][1]).toEqual([22]);
  });

  it('blocks Viewer membership management before running a member query', async () => {
    adminContext('Viewer');

    const response = await request(app).get('/api/memberships')
      .set('Cookie', 'meditrack_session=valid-session')
      .set('x-hospital-id', '22');

    expect(response.status).toBe(403);
    expect(response.body.error.code).toBe('FORBIDDEN');
    expect(execute).toHaveBeenCalledTimes(2);
  });

  it('denies access when the authenticated user is not a member of the selected hospital', async () => {
    execute
      .mockResolvedValueOnce([[{ id: 7, email: 'admin@hospital.test', full_name: 'Hospital Admin', platform_role: 'User' }], []])
      .mockResolvedValueOnce([[], []]);

    const response = await request(app).get('/api/memberships')
      .set('Cookie', 'meditrack_session=valid-session')
      .set('x-hospital-id', '999');

    expect(response.status).toBe(403);
    expect(execute).toHaveBeenCalledTimes(2);
  });

  it('creates an existing user membership and records an audit event in one transaction', async () => {
    adminContext();
    const connection = {
      beginTransaction: jest.fn().mockResolvedValue(undefined),
      execute: jest.fn()
        .mockResolvedValueOnce([[], []])
        .mockResolvedValueOnce([[{ id: 8, email: 'staff@hospital.test', full_name: 'Staff Member' }], []])
        .mockResolvedValueOnce([{ insertId: 21 }, []])
        .mockResolvedValueOnce([{}, []]),
      commit: jest.fn().mockResolvedValue(undefined),
      rollback: jest.fn().mockResolvedValue(undefined),
      release: jest.fn(),
    };
    getConnection.mockResolvedValue(connection);

    const response = await request(app).post('/api/memberships')
      .set('Origin', 'http://localhost:3000')
      .set('Cookie', 'meditrack_session=valid-session')
      .set('x-hospital-id', '22')
      .send({ email: 'STAFF@hospital.test', role: 'Viewer', department_id: null });

    expect(response.status).toBe(201);
    expect(response.body.data).toMatchObject({ membership_id: 21, user_id: 8, role: 'Viewer' });
    expect(connection.beginTransaction).toHaveBeenCalledTimes(1);
    expect(connection.commit).toHaveBeenCalledTimes(1);
    expect(connection.rollback).not.toHaveBeenCalled();
    expect(connection.execute.mock.calls[0][0]).toContain('FROM hospitals WHERE id = ? FOR UPDATE');
    expect(connection.execute.mock.calls[2][0]).toContain('INSERT INTO user_hospital_memberships');
    expect(connection.execute.mock.calls[3][0]).toContain('INSERT INTO audit_logs');
    expect(connection.release).toHaveBeenCalledTimes(1);
  });

  it('prevents demoting or deactivating the last active Hospital Admin', async () => {
    adminContext();
    const connection = {
      beginTransaction: jest.fn().mockResolvedValue(undefined),
      execute: jest.fn()
        .mockResolvedValueOnce([[], []])
        .mockResolvedValueOnce([[{ id: 21, user_id: 7, role: 'Hospital Admin', department_id: null, is_active: 1 }], []])
        .mockResolvedValueOnce([[{ id: 21 }], []]),
      commit: jest.fn().mockResolvedValue(undefined),
      rollback: jest.fn().mockResolvedValue(undefined),
      release: jest.fn(),
    };
    getConnection.mockResolvedValue(connection);

    const response = await request(app).patch('/api/memberships/21')
      .set('Origin', 'http://localhost:3000')
      .set('Cookie', 'meditrack_session=valid-session')
      .set('x-hospital-id', '22')
      .send({ is_active: false });

    expect(response.status).toBe(409);
    expect(response.body.error.code).toBe('CONFLICT');
    expect(connection.rollback).toHaveBeenCalledTimes(1);
    expect(connection.commit).not.toHaveBeenCalled();
  });
});
