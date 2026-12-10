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
