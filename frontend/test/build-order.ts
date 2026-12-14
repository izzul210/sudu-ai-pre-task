import type { Order } from '../src/api/types';

export function buildOrder(overrides: Partial<Order> = {}): Order {
  return {
    id: 12,
    productName: 'Valve body',
    quantity: 1200,
    status: 'Pending',
    dueDate: '2026-03-20',
    createdAt: '2026-03-01T08:00:00.000Z',
    updatedAt: '2026-03-01T08:00:00.000Z',
    daysUntilDue: 10,
    priorityScore: 71,
    priorityLevel: 'Medium',
    allowedTransitions: ['In Progress'],
    ...overrides,
  };
}
