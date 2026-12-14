import type { OrderStatus } from './order-status.js';

/** A stored order, plus the number of days left, which the database works out from today's date. */
export interface OrderRecord {
  id: number;
  productName: string;
  quantity: number;
  status: OrderStatus;
  /** YYYY-MM-DD */
  dueDate: string;
  createdAt: Date;
  updatedAt: Date;
  /** Negative when the due date has passed. */
  daysUntilDue: number;
  /** 0 to 100, or null once the order is completed. Saved with the order and refreshed daily. */
  priorityScore: number | null;
}

export type PriorityLevel = 'High' | 'Medium' | 'Low';

/** An order as the API returns it. */
export interface Order extends OrderRecord {
  priorityLevel: PriorityLevel | null;
  /** The statuses this order may move to next, so clients need no copy of the lifecycle rules. */
  allowedTransitions: readonly OrderStatus[];
}

export type StatusCounts = Record<OrderStatus, number>;

export interface OrderPage {
  data: Order[];
  meta: {
    page: number;
    pageSize: number;
    /** Orders that match the current filters, across all pages. */
    total: number;
    /** Orders per status that match the search, whichever status is selected. */
    counts: StatusCounts;
  };
}
