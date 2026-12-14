import { conflict, notFound, validationError } from '../lib/errors.js';
import type { Today } from '../lib/plant-date.js';
import { allowedTransitions, canTransition, type OrderStatus } from './order-status.js';
import type { OrderRepository } from './order.repository.js';
import type { CreateOrderInput, ListOrdersInput } from './order.schemas.js';
import type { Order, OrderPage, OrderRecord, PriorityLevel } from './order.types.js';

interface Dependencies {
  repository: OrderRepository;
  today: Today;
}

export type OrderService = ReturnType<typeof createOrderService>;

/** Business rules for production orders. Knows nothing about HTTP or SQL. */
export function createOrderService({ repository, today }: Dependencies) {
  return {
    async listOrders(query: ListOrdersInput): Promise<OrderPage> {
      const [orders, counts] = await Promise.all([
        repository.list(query, today()),
        repository.countByStatus(query.search),
      ]);
      const total = query.status
        ? counts[query.status]
        : Object.values(counts).reduce((sum, count) => sum + count, 0);

      return {
        data: orders.map(toOrder),
        meta: { page: query.page, pageSize: query.pageSize, total, counts },
      };
    },

    /** New orders always start as Pending, which is the database default. */
    async createOrder(input: CreateOrderInput): Promise<Order> {
      if (input.dueDate < today()) {
        throw validationError([{ field: 'dueDate', message: 'Due date cannot be in the past.' }]);
      }
      return toOrder(await repository.create(input, today()));
    },

    async changeStatus(id: number, nextStatus: OrderStatus): Promise<Order> {
      const order = await repository.findById(id, today());
      if (!order) throw notFound(`Order ${id} does not exist.`);

      // Already there, for example after a retry or when two managers press the same button.
      if (order.status === nextStatus) return toOrder(order);

      if (!canTransition(order.status, nextStatus)) {
        throw conflict(`This order is ${order.status}, so it cannot move to ${nextStatus}.`);
      }

      const updated = await repository.updateStatus(
        { id, from: order.status, to: nextStatus },
        today(),
      );
      if (!updated) throw conflict('Someone else just changed this order. Refresh and try again.');
      return toOrder(updated);
    },
  };
}

const toOrder = (record: OrderRecord): Order => ({
  ...record,
  priorityLevel: toPriorityLevel(record.priorityScore),
  allowedTransitions: allowedTransitions(record.status),
});

function toPriorityLevel(score: number | null): PriorityLevel | null {
  if (score === null) return null;
  if (score >= 75) return 'High'; // priority_score() gives every overdue order at least this much
  if (score >= 45) return 'Medium';
  return 'Low';
}
