import { z } from 'zod';
import { ORDER_STATUSES } from './order-status.js';

const MAX_QUANTITY = 1_000_000;

/** The sort orders the API accepts. A leading minus means descending. */
export const SORT_OPTIONS = ['-priority', 'dueDate', '-quantity', '-id'] as const;
export type SortOption = (typeof SORT_OPTIONS)[number];

const status = z.enum(ORDER_STATUSES, `Status must be one of: ${ORDER_STATUSES.join(', ')}.`);

export const createOrderSchema = z.object({
  productName: z
    .string('Product name is required.')
    .trim()
    .min(1, 'Product name is required.')
    .max(120, 'Product name must be 120 characters or fewer.'),
  quantity: z
    .number('Quantity must be a number.')
    .int('Quantity must be a whole number.')
    .positive('Quantity must be greater than zero.')
    .max(MAX_QUANTITY, `Quantity must be ${MAX_QUANTITY.toLocaleString('en')} or less.`),
  dueDate: z.iso.date('Due date must be a real date in YYYY-MM-DD format.'),
});
export type CreateOrderInput = z.output<typeof createOrderSchema>;

export const updateStatusSchema = z.object({ status });

export const orderIdSchema = z.object({
  // Capped at PostgreSQL's integer range, so a huge ID is a clean 400 and not a database error.
  id: z.coerce.number('Order ID is not valid.').int().positive().max(2_147_483_647),
});

export const listOrdersSchema = z.object({
  status: status.optional(),
  search: z.string().trim().max(120).default(''),
  sort: z
    .enum(SORT_OPTIONS, `Sort must be one of: ${SORT_OPTIONS.join(', ')}.`)
    .default('-priority'),
  page: z.coerce.number().int().min(1).max(1_000_000).default(1),
  pageSize: z.coerce.number().int().min(1).max(100).default(20),
});
export type ListOrdersInput = z.output<typeof listOrdersSchema>;
