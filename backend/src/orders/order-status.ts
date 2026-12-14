export const ORDER_STATUSES = ['Pending', 'In Progress', 'Completed'] as const;

export type OrderStatus = (typeof ORDER_STATUSES)[number];

/**
 * The order lifecycle. An order cannot skip straight from Pending to Completed, and every step can
 * be undone, because wrong taps happen on a shop floor.
 */
const TRANSITIONS: Record<OrderStatus, readonly OrderStatus[]> = {
  Pending: ['In Progress'],
  'In Progress': ['Completed', 'Pending'],
  Completed: ['In Progress'],
};

export const allowedTransitions = (from: OrderStatus) => TRANSITIONS[from];

export const canTransition = (from: OrderStatus, to: OrderStatus) => TRANSITIONS[from].includes(to);
