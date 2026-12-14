import request from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { createApp } from '../../src/app.js';
import { createOrderRepository } from '../../src/orders/order.repository.js';
import type { Order } from '../../src/orders/order.types.js';
import { JWT_SECRET, TODAY, signIn, startTestApp, type TestApp } from './test-app.js';

let testApp: TestApp;
let auth: { Authorization: string };

beforeAll(async () => {
  testApp = await startTestApp();
  auth = await signIn(testApp);
});
afterAll(() => testApp?.stop());
beforeEach(() => testApp.pool.query('TRUNCATE orders RESTART IDENTITY'));

const list = (query: object = {}) =>
  request(testApp.app).get('/api/orders').set(auth).query(query);
const create = (body: object) => request(testApp.app).post('/api/orders').set(auth).send(body);
const changeStatus = (id: number | string, status: string) =>
  request(testApp.app).patch(`/api/orders/${id}`).set(auth).send({ status });

const names = (body: { data: Order[] }) => body.data.map((order) => order.productName);

/** Writes straight to the table, because the API rightly refuses to create overdue orders. */
async function store(productName: string, order: Partial<Order> = {}): Promise<void> {
  const { quantity = 100, status = 'Pending', dueDate = '2026-03-20' } = order;
  await testApp.pool.query(
    `INSERT INTO orders (product_name, quantity, status, due_date, priority_score)
     VALUES ($1, $2, $3, $4, priority_score($2, $4, $3, $5))`,
    [productName, quantity, status, dueDate, TODAY],
  );
}

describe('POST /api/orders', () => {
  it('creates a pending order that then appears in the list', async () => {
    const input = { productName: 'Valve body', quantity: 100, dueDate: '2026-03-20' };

    const created = await create(input).expect(201);
    expect(created.body.data).toMatchObject({
      ...input,
      id: 1,
      status: 'Pending',
      daysUntilDue: 10,
      priorityScore: 60,
      priorityLevel: 'Medium',
    });

    const listed = await list().expect(200);
    expect(listed.body.data).toEqual([created.body.data]);
  });

  it('explains what is wrong with each field and stores nothing', async () => {
    const response = await create({ productName: '', quantity: -1, dueDate: 'soon' }).expect(400);

    expect(response.body.error.code).toBe('VALIDATION_ERROR');
    expect(response.body.error.details.map(({ field }: { field: string }) => field)).toEqual([
      'productName',
      'quantity',
      'dueDate',
    ]);
    expect((await list()).body.meta.total).toBe(0);
  });

  it('rejects a body that is not JSON', async () => {
    const response = await request(testApp.app)
      .post('/api/orders')
      .set(auth)
      .set('Content-Type', 'application/json')
      .send('{oops')
      .expect(400);
    expect(response.body.error.code).toBe('INVALID_JSON');
  });
});

describe('PATCH /api/orders/:id', () => {
  beforeEach(() => store('Valve body'));

  it('saves the new status', async () => {
    const response = await changeStatus(1, 'In Progress').expect(200);

    expect(response.body.data).toMatchObject({
      status: 'In Progress',
      allowedTransitions: ['Completed', 'Pending'],
    });
    expect((await list()).body.data[0].status).toBe('In Progress');
  });

  it.each([
    ['a step that is not allowed', 1, 'Completed', 409],
    ['an unknown status', 1, 'Cancelled', 400],
    ['an order that does not exist', 999, 'In Progress', 404],
    ['an ID that is not a number', 'abc', 'In Progress', 400],
    ['an ID too large for the database', '99999999999', 'In Progress', 400],
  ])('rejects %s', async (_case, id, status, expected) => {
    await changeStatus(id, status).expect(expected);
  });

  it('lets only one of two conflicting changes through', async () => {
    await changeStatus(1, 'In Progress').expect(200);

    const responses = await Promise.all([
      changeStatus(1, 'Completed'),
      changeStatus(1, 'Pending'),
    ]);

    expect(responses.map(({ status }) => status).sort()).toEqual([200, 409]);
  });
});

describe('GET /api/orders', () => {
  it('filters by status and still counts the others', async () => {
    await store('A');
    await store('B', { status: 'In Progress' });
    await store('C', { status: 'Completed' });

    const { body } = await list({ status: 'In Progress' }).expect(200);

    expect(names(body)).toEqual(['B']);
    expect(body.meta).toMatchObject({
      total: 1,
      counts: { Pending: 1, 'In Progress': 1, Completed: 1 },
    });
  });

  it('searches product names in any case, treating % as an ordinary character', async () => {
    await store('Valve body');
    await store('Recycled steel 100%');

    expect(names((await list({ search: 'VALVE' })).body)).toEqual(['Valve body']);
    expect(names((await list({ search: '%' })).body)).toEqual(['Recycled steel 100%']);
  });

  it.each([
    ['-priority', ['urgent', 'large', 'small', 'done']],
    ['dueDate', ['done', 'urgent', 'small', 'large']],
    ['-quantity', ['large', 'done', 'urgent', 'small']],
    ['-id', ['done', 'urgent', 'large', 'small']],
  ])('sorts by %s', async (sort, expected) => {
    await store('small', { quantity: 1, dueDate: '2026-03-24' });
    await store('large', { quantity: 9000, dueDate: '2026-03-25' });
    await store('urgent', { quantity: 200, dueDate: '2026-03-11' });
    await store('done', { quantity: 5000, dueDate: '2026-03-01', status: 'Completed' });

    expect(names((await list({ sort })).body)).toEqual(expected);
  });

  it('splits tied orders into pages without repeating or losing any', async () => {
    for (const name of ['A', 'B', 'C', 'D', 'E']) await store(name);

    const pages = await Promise.all([1, 2, 3].map((page) => list({ page, pageSize: 2 })));

    expect(pages.map(({ body }) => names(body))).toEqual([['A', 'B'], ['C', 'D'], ['E']]);
    expect(pages[0]!.body.meta.total).toBe(5);
  });
});

describe('priority score', () => {
  async function score(quantity: number, dueDate: string, status = 'Pending') {
    const { rows } = await testApp.pool.query<{ score: number | null }>(
      'SELECT priority_score($1, $2, $3, $4) AS score',
      [quantity, dueDate, status, TODAY],
    );
    return rows[0]!.score;
  }

  it('rises as the due date gets closer', async () => {
    expect(await score(100, '2026-03-12')).toBeGreaterThan((await score(100, '2026-03-25'))!);
  });

  it('rises with quantity', async () => {
    expect(await score(5000, '2026-03-20')).toBeGreaterThan((await score(50, '2026-03-20'))!);
  });

  it('stays between 0 and 100', async () => {
    expect(await score(1, '2027-12-31')).toBe(0);
    expect(await score(1_000_000, '2025-01-01')).toBe(100);
  });

  it('is at least 75, the start of High, for any overdue order', async () => {
    expect(await score(1, '2026-03-09')).toBe(75);
    expect(await score(1, TODAY)).toBe(60); // due today is not overdue yet
  });

  it('is empty once the order is completed', async () => {
    expect(await score(5000, '2026-03-09', 'Completed')).toBeNull();
  });
});

describe('saved priority scores', () => {
  const scores = async () =>
    (await list({ sort: '-id' })).body.data.map((order: Order) => order.priorityScore).reverse();

  it('are cleared when an order is completed and come back when it is reopened', async () => {
    await store('Valve body', { status: 'In Progress' });

    expect((await changeStatus(1, 'Completed')).body.data.priorityScore).toBeNull();
    expect((await changeStatus(1, 'In Progress')).body.data.priorityScore).toBe(60);
  });

  it('are refreshed for open orders when a new day starts, and only once', async () => {
    const repository = createOrderRepository(testApp.pool);
    await store('due today', { quantity: 1, dueDate: TODAY });
    await store('due later', { quantity: 1, dueDate: '2026-03-25' });
    await store('done', { status: 'Completed' });
    expect(await scores()).toEqual([60, 30, null]);

    // Several API servers notice the new day at the same moment.
    await Promise.all([1, 2, 3].map(() => repository.refreshPriorities('2026-03-11')));
    expect(await scores()).toEqual([75, 32, null]); // the first one is now overdue

    await testApp.pool.query('UPDATE orders SET priority_score = 1 WHERE id = 1');
    await repository.refreshPriorities('2026-03-11');
    expect(await scores()).toEqual([1, 32, null]); // the day was already done, so nothing ran
  });
});

describe('unexpected failures', () => {
  it('returns a plain 500 without leaking details', async () => {
    const pool = { query: () => Promise.reject(new Error('password=hunter2')) };
    const app = createApp({
      pool: pool as never,
      today: () => TODAY,
      jwtSecret: JWT_SECRET,
      logLevel: 'silent',
    });

    const response = await request(app).get('/api/orders').set(auth).expect(500);

    expect(response.body.error.code).toBe('INTERNAL_ERROR');
    expect(response.text).not.toContain('hunter2');
  });
});
