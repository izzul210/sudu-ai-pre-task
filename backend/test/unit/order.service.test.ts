import { describe, expect, it, vi } from 'vitest';
import type { OrderStatus } from '../../src/orders/order-status.js';
import type { OrderRepository } from '../../src/orders/order.repository.js';
import { createOrderService } from '../../src/orders/order.service.js';
import type { OrderRecord } from '../../src/orders/order.types.js';

const TODAY = '2026-03-10';

function buildRecord(overrides: Partial<OrderRecord> = {}): OrderRecord {
  return {
    id: 1,
    productName: 'Valve body',
    quantity: 100,
    status: 'Pending',
    dueDate: '2026-03-20',
    createdAt: new Date('2026-03-01T08:00:00Z'),
    updatedAt: new Date('2026-03-01T08:00:00Z'),
    daysUntilDue: 10,
    priorityScore: 60,
    ...overrides,
  };
}

/** A service whose storage holds one order, so each test shows only what matters to it. */
function setUp(stored: OrderRecord | null = buildRecord()) {
  const repository = {
    create: vi.fn<OrderRepository['create']>(async (input) => buildRecord(input)),
    findById: vi.fn<OrderRepository['findById']>(async () => stored),
    updateStatus: vi.fn<OrderRepository['updateStatus']>(async ({ to }) => buildRecord({ status: to })),
    list: vi.fn<OrderRepository['list']>(async () => (stored ? [stored] : [])),
    countByStatus: vi.fn<OrderRepository['countByStatus']>(async () => ({
      Pending: 5,
      'In Progress': 3,
      Completed: 2,
    })),
    refreshPriorities: vi.fn<OrderRepository['refreshPriorities']>(async () => {}),
  };
  return { repository, service: createOrderService({ repository, today: () => TODAY }) };
}

describe('creating an order', () => {
  const input = { productName: 'Valve body', quantity: 100, dueDate: '2026-03-20' };

  it('stores the order and returns it with its priority level and next steps', async () => {
    const { service, repository } = setUp();

    const order = await service.createOrder(input);

    expect(repository.create).toHaveBeenCalledWith(input, TODAY);
    expect(order).toMatchObject({
      ...input,
      status: 'Pending',
      priorityLevel: 'Medium',
      allowedTransitions: ['In Progress'],
    });
  });

  it('accepts an order due today', async () => {
    const { service } = setUp();
    await expect(service.createOrder({ ...input, dueDate: TODAY })).resolves.toBeDefined();
  });

  it('rejects a due date in the past and stores nothing', async () => {
    const { service, repository } = setUp();

    await expect(service.createOrder({ ...input, dueDate: '2026-03-09' })).rejects.toMatchObject({
      status: 400,
      details: [{ field: 'dueDate', message: 'Due date cannot be in the past.' }],
    });
    expect(repository.create).not.toHaveBeenCalled();
  });
});

describe('changing the status of an order', () => {
  it.each<[OrderStatus, OrderStatus]>([
    ['Pending', 'In Progress'],
    ['In Progress', 'Pending'],
    ['In Progress', 'Completed'],
    ['Completed', 'In Progress'],
  ])('allows %s to %s', async (from, to) => {
    const { service, repository } = setUp(buildRecord({ status: from }));

    await expect(service.changeStatus(1, to)).resolves.toMatchObject({ status: to });
    expect(repository.updateStatus).toHaveBeenCalledWith({ id: 1, from, to }, TODAY);
  });

  it.each<[OrderStatus, OrderStatus]>([
    ['Pending', 'Completed'],
    ['Completed', 'Pending'],
  ])('refuses %s to %s', async (from, to) => {
    const { service, repository } = setUp(buildRecord({ status: from }));

    await expect(service.changeStatus(1, to)).rejects.toMatchObject({ status: 409 });
    expect(repository.updateStatus).not.toHaveBeenCalled();
  });

  it('changes nothing when the order already has that status', async () => {
    const { service, repository } = setUp(buildRecord({ status: 'In Progress' }));

    await expect(service.changeStatus(1, 'In Progress')).resolves.toMatchObject({
      status: 'In Progress',
    });
    expect(repository.updateStatus).not.toHaveBeenCalled();
  });

  it('reports an order that does not exist', async () => {
    const { service } = setUp(null);
    await expect(service.changeStatus(1, 'In Progress')).rejects.toMatchObject({ status: 404 });
  });

  it('reports a conflict when someone else changes the order first', async () => {
    const { service, repository } = setUp();
    repository.updateStatus.mockResolvedValue(null);

    await expect(service.changeStatus(1, 'In Progress')).rejects.toMatchObject({
      status: 409,
      message: expect.stringContaining('Someone else'),
    });
  });
});

describe('listing orders', () => {
  const query = { search: '', sort: '-priority', page: 1, pageSize: 20 } as const;

  it('totals every status when none is selected', async () => {
    const { service } = setUp();
    await expect(service.listOrders(query)).resolves.toMatchObject({ meta: { total: 10 } });
  });

  it('totals only the selected status', async () => {
    const { service } = setUp();
    const page = await service.listOrders({ ...query, status: 'In Progress' });
    expect(page.meta.total).toBe(3);
  });

  it.each([
    [100, 'High'],
    [75, 'High'],
    [74, 'Medium'],
    [45, 'Medium'],
    [44, 'Low'],
    [0, 'Low'],
    [null, null],
  ])('labels a priority score of %s as %s', async (priorityScore, priorityLevel) => {
    const { service } = setUp(buildRecord({ priorityScore }));
    const page = await service.listOrders(query);
    expect(page.data[0]).toMatchObject({ priorityLevel });
  });
});
