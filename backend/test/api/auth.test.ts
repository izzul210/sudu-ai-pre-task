import jwt from 'jsonwebtoken';
import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { JWT_SECRET, USER, signIn, startTestApp, type TestApp } from './test-app.js';

let testApp: TestApp;

beforeAll(async () => {
  testApp = await startTestApp();
});
afterAll(() => testApp?.stop());

const getOrders = (authorization: string) =>
  request(testApp.app).get('/api/orders').set('Authorization', authorization);

describe('signing in', () => {
  it('returns a token that opens the orders API', async () => {
    const { Authorization } = await signIn(testApp);
    await getOrders(Authorization).expect(200);
  });

  it('ignores the case of the username', async () => {
    await request(testApp.app)
      .post('/api/auth/login')
      .send({ ...USER, username: 'MANAGER' })
      .expect(200);
  });

  it('gives the same answer for a wrong password and an unknown user', async () => {
    const login = (body: object) => request(testApp.app).post('/api/auth/login').send(body);

    const wrongPassword = await login({ ...USER, password: 'wrong' }).expect(401);
    const unknownUser = await login({ ...USER, username: 'nobody' }).expect(401);

    expect(wrongPassword.body).toEqual(unknownUser.body);
  });
});

describe('protecting the orders API', () => {
  it.each(['get', 'post'] as const)('rejects %s /api/orders without a token', async (method) => {
    await request(testApp.app)[method]('/api/orders').expect(401);
  });

  it('rejects PATCH /api/orders/:id without a token', async () => {
    await request(testApp.app).patch('/api/orders/1').send({ status: 'In Progress' }).expect(401);
  });

  it('rejects a token signed with another secret', async () => {
    const token = jwt.sign({ sub: '1', username: 'manager' }, 'some-other-secret');
    await getOrders(`Bearer ${token}`).expect(401);
  });

  it('rejects an expired token', async () => {
    const token = jwt.sign({ sub: '1', username: 'manager' }, JWT_SECRET, { expiresIn: -1 });
    await getOrders(`Bearer ${token}`).expect(401);
  });
});

// Last, because it uses up the limit for this app.
describe('guessing passwords', () => {
  it('is blocked after too many failures', async () => {
    const attempt = () =>
      request(testApp.app).post('/api/auth/login').send({ ...USER, password: 'guess' });

    let status = 401;
    for (let tries = 0; tries < 25 && status === 401; tries += 1) {
      status = (await attempt()).status;
    }
    expect(status).toBe(429);
  });
});
