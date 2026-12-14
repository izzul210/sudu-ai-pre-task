export const ORDER_STATUSES = ['Pending', 'In Progress', 'Completed'] as const;
export type OrderStatus = (typeof ORDER_STATUSES)[number];

export interface Order {
  id: number;
  productName: string;
  quantity: number;
  status: OrderStatus;
  /** YYYY-MM-DD */
  dueDate: string;
  createdAt: string;
  updatedAt: string;
  /** Negative when the due date has passed. */
  daysUntilDue: number;
  /** 0 to 100, or null once the order is completed. */
  priorityScore: number | null;
  priorityLevel: 'High' | 'Medium' | 'Low' | null;
  /** The statuses the API will accept next for this order. */
  allowedTransitions: OrderStatus[];
}

export interface NewOrder {
  productName: string;
  quantity: number;
  dueDate: string;
}

export type SortOption = '-priority' | 'dueDate' | '-quantity' | '-id';

export interface OrderQuery {
  status: OrderStatus | null;
  search: string;
  sort: SortOption;
  page: number;
}

export interface OrderPage {
  data: Order[];
  meta: {
    page: number;
    pageSize: number;
    total: number;
    counts: Record<OrderStatus, number>;
  };
}

export interface Session {
  token: string;
  user: { id: number; username: string };
}
