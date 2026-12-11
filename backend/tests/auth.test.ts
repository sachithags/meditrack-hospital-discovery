jest.mock('../src/db', () => ({
  pool: { execute: jest.fn(), getConnection: jest.fn() },
}));

import request from 'supertest';
import { pool } from '../src/db';
import { app } from '../src/app';
import { hashPassword } from '../src/auth/password';
import { hashSessionToken } from '../src/auth/session';

const execute = pool.execute as jest.Mock;
const getConnection = pool.getConnection as jest.Mock;
const priorRegistrationSecret = process.env.HOSPITAL_REGISTRATION_SECRET;

beforeEach(() => {
  execute.mockReset();
  getConnection.mockReset();
  process.env.HOSPITAL_REGISTRATION_SECRET = 'test-only-registration-code';
});

afterAll(() => {
  if (priorRegistrationSecret === undefined) delete process.env.HOSPITAL_REGISTRATION_SECRET;
  else process.env.HOSPITAL_REGISTRATION_SECRET = priorRegistrationSecret;
});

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

  it('registers a hospital administrator transactionally without returning credentials', async () => {
    const connection = {
      beginTransaction: jest.fn().mockResolvedValue(undefined),
      execute: jest.fn()
        .mockResolvedValueOnce([{ insertId: 31 }, []])
        .mockResolvedValueOnce([{ insertId: 42 }, []])
        .mockResolvedValueOnce([{}, []])
        .mockResolvedValueOnce([{}, []])
        .mockResolvedValueOnce([{}, []]),
      commit: jest.fn().mockResolvedValue(undefined),
      rollback: jest.fn().mockResolvedValue(undefined),
      release: jest.fn(),
    };
    getConnection.mockResolvedValue(connection);

    const response = await request(app)
      .post('/api/auth/register')
      .set('Origin', 'http://localhost:3000')
      .send({
        full_name: 'Demo Administrator',
        email: 'ADMIN@example.test',
        password: 'a-long-test-password-123',
        registration_code: 'test-only-registration-code',
        hospital: { hospital_code: 'TEST-HOSP-31', name: 'Demo Hospital' },
      });

    expect(response.status).toBe(201);
    expect(response.body.data.user).toMatchObject({ id: 42, email: 'admin@example.test' });
    expect(response.body.data.hospital).toMatchObject({ id: 31, hospital_code: 'TEST-HOSP-31' });
    expect(JSON.stringify(response.body)).not.toMatch(/password|session|registration_code/i);
    expect(response.headers['set-cookie'][0]).toContain('HttpOnly');
    expect(response.headers['set-cookie'][0]).toContain('SameSite=Lax');
    expect(connection.beginTransaction).toHaveBeenCalledTimes(1);
    expect(connection.commit).toHaveBeenCalledTimes(1);
    expect(connection.rollback).not.toHaveBeenCalled();
    expect(connection.release).toHaveBeenCalledTimes(1);
    const insertedHash = connection.execute.mock.calls[1][1][1] as string;
    expect(insertedHash).toMatch(/^\$2[aby]\$12\$/);
    expect(insertedHash).not.toBe('a-long-test-password-123');
  });

  it('rolls registration back and returns a safe conflict for duplicate email or hospital code', async () => {
    const duplicate = Object.assign(new Error('duplicate entry'), { code: 'ER_DUP_ENTRY' });
    const connection = {
      beginTransaction: jest.fn().mockResolvedValue(undefined),
      execute: jest.fn()
        .mockResolvedValueOnce([{ insertId: 31 }, []])
        .mockRejectedValueOnce(duplicate),
      commit: jest.fn().mockResolvedValue(undefined),
      rollback: jest.fn().mockResolvedValue(undefined),
      release: jest.fn(),
    };
    getConnection.mockResolvedValue(connection);

    const response = await request(app)
      .post('/api/auth/register')
      .set('Origin', 'http://localhost:3000')
      .send({
        full_name: 'Duplicate Administrator',
        email: 'duplicate@example.test',
        password: 'another-long-test-password',
        registration_code: 'test-only-registration-code',
        hospital: { hospital_code: 'DUPLICATE-HOSP', name: 'Duplicate Hospital' },
      });

    expect(response.status).toBe(409);
    expect(response.body.error.code).toBe('DUPLICATE');
    expect(response.body.error.message).not.toContain('duplicate entry');
    expect(connection.rollback).toHaveBeenCalledTimes(1);
    expect(connection.commit).not.toHaveBeenCalled();
    expect(connection.release).toHaveBeenCalledTimes(1);
  });

  it('logs in with a valid password and stores only the hashed session token', async () => {
    const password = 'correct-long-test-password';
    execute
      .mockResolvedValueOnce([[
        {
          id: 72,
          email: 'login@example.test',
          full_name: 'Login Tester',
          platform_role: 'User',
          password_hash: await hashPassword(password),
          is_active: 1,
        },
      ], []])
      .mockResolvedValueOnce([{ affectedRows: 1 }, []]);

    const response = await request(app)
      .post('/api/auth/login')
      .set('Origin', 'http://localhost:3000')
      .send({ email: 'LOGIN@example.test', password });

    expect(response.status).toBe(200);
    expect(response.body.data.user).toMatchObject({ id: 72, email: 'login@example.test' });
    expect(JSON.stringify(response.body)).not.toMatch(/password_hash|session_token/i);
    expect(response.headers['set-cookie'][0]).toContain('HttpOnly');
    expect(response.headers['set-cookie'][0]).toContain('Max-Age=43200');
    const cookieToken = decodeURIComponent(response.headers['set-cookie'][0].match(/meditrack_session=([^;]+)/)?.[1] ?? '');
    expect(cookieToken).toMatch(/^[A-Za-z0-9_-]{43}$/);
    expect(execute.mock.calls[1][0]).toContain('INSERT INTO sessions');
    expect(execute.mock.calls[1][1][0]).toBe(hashSessionToken(cookieToken));
    expect(execute.mock.calls[1][1][0]).not.toBe(cookieToken);
  });

  it('rejects an incorrect password with the same generic credential response', async () => {
    execute.mockResolvedValueOnce([[
      {
        id: 73,
        email: 'wrong-password@example.test',
        full_name: 'Password Tester',
        platform_role: 'User',
        password_hash: await hashPassword('the-correct-test-password'),
        is_active: 1,
      },
    ], []]);

    const response = await request(app)
      .post('/api/auth/login')
      .set('Origin', 'http://localhost:3000')
      .send({ email: 'wrong-password@example.test', password: 'the-wrong-test-password' });

    expect(response.status).toBe(401);
    expect(response.body.error.code).toBe('UNAUTHORIZED');
    expect(response.body.error.message).toBe('Email or password is incorrect.');
    expect(execute).toHaveBeenCalledTimes(1);
  });

  it('rejects expired sessions using the database expiry condition', async () => {
    execute.mockResolvedValueOnce([[], []]);

    const response = await request(app)
      .get('/api/auth/me')
      .set('Cookie', 'meditrack_session=expired-session-token');

    expect(response.status).toBe(401);
    expect(response.body.error.code).toBe('UNAUTHORIZED');
    expect(execute.mock.calls[0][0]).toContain('expires_at > CURRENT_TIMESTAMP');
  });

  it('invalidates the current session on logout and clears its HttpOnly cookie', async () => {
    const rawToken = 'logout-session-token';
    execute
      .mockResolvedValueOnce([[
        { id: 74, email: 'logout@example.test', full_name: 'Logout Tester', platform_role: 'User' },
      ], []])
      .mockResolvedValueOnce([{ affectedRows: 1 }, []]);

    const response = await request(app)
      .post('/api/auth/logout')
      .set('Origin', 'http://localhost:3000')
      .set('Cookie', `meditrack_session=${rawToken}`);

    expect(response.status).toBe(200);
    expect(response.body.data.logged_out).toBe(true);
    expect(execute.mock.calls[1][0]).toContain('DELETE FROM sessions');
    expect(execute.mock.calls[1][1]).toEqual([hashSessionToken(rawToken)]);
    expect(response.headers['set-cookie'][0]).toContain('HttpOnly');
    expect(response.headers['set-cookie'][0]).toContain('Max-Age=0');
  });

  it('trusts a single reverse-proxy hop so rate limiting works cleanly with X-Forwarded-For', async () => {
    expect(app.get('trust proxy')).toBe(1);

    const response = await request(app)
      .post('/api/auth/login')
      .set('Origin', 'http://localhost:3000')
      .set('X-Forwarded-For', '203.0.113.42')
      .send({ email: 'not-an-email', password: '' });

    expect(response.status).toBe(400);
    expect(response.headers['ratelimit']).toBeDefined();
    expect(execute).not.toHaveBeenCalled();
  });
});
