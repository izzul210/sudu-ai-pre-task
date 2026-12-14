import { randomUUID } from 'node:crypto';
import pg from 'pg';
import request from 'supertest';
import { createApp } from '../../src/app.js';
import { hashPassword } from '../../src/auth/password.js';
import { createUserRepository } from '../../src/auth/user.repository.js';
import { migrate } from '../../src/db/migrate.js';
import { createPool } from '../../src/db/pool.js';

const SERVER_URL =
  process.env.TEST_DATABASE_URL ?? 'postgres://orders:orders@localhost:5434/orders';

export const TODAY = '2026-03-10';
export const JWT_SECRET = 'a-secret-used-only-by-the-automated-tests';
export const USER = { username: 'manager', password: 'correct horse' };

/**
 * Starts the real app on a brand new database with one user. Each test file gets its own database,
 * so files can run side by side and never touch development data.
 */
export async function startTestApp() {
  const name = `orders_test_${randomUUID().replaceAll('-', '')}`;
  await runOnServer(`CREATE DATABASE ${name}`);

  const url = new URL(SERVER_URL);
  url.pathname = `/${name}`;
  await migrate(url.href);

  const pool = createPool(url.href);
  const { username, password } = USER;
  await createUserRepository(pool).create({ username, passwordHash: await hashPassword(password) });

  return {
    app: createApp({ pool, today: () => TODAY, jwtSecret: JWT_SECRET, logLevel: 'silent' }),
    pool,
    async stop() {
      await pool.end();
      await runOnServer(`DROP DATABASE ${name} WITH (FORCE)`);
    },
  };
}

export type TestApp = Awaited<ReturnType<typeof startTestApp>>;

/** Signs in and returns the header that authenticates a request. */
export async function signIn({ app }: TestApp): Promise<{ Authorization: string }> {
  const response = await request(app).post('/api/auth/login').send(USER).expect(200);
  return { Authorization: `Bearer ${response.body.data.token}` };
}

async function runOnServer(sql: string): Promise<void> {
  const client = new pg.Client({ connectionString: SERVER_URL });
  try {
    await client.connect();
  } catch (cause) {
    throw new Error('The API tests need PostgreSQL. Start it with: npm run db:up', { cause });
  }
  try {
    await client.query(sql);
  } finally {
    await client.end();
  }
}
