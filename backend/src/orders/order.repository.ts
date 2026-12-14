import type { Pool } from '../db/pool.js';
import { ORDER_STATUSES, type OrderStatus } from './order-status.js';
import type { CreateOrderInput, ListOrdersInput, SortOption } from './order.schemas.js';
import type { OrderRecord, StatusCounts } from './order.types.js';

/** What the service needs from storage. Tests can supply an in-memory version. */
export interface OrderRepository {
  create(order: CreateOrderInput, today: string): Promise<OrderRecord>;
  findById(id: number, today: string): Promise<OrderRecord | null>;
  updateStatus(change: StatusChange, today: string): Promise<OrderRecord | null>;
  list(query: ListOrdersInput, today: string): Promise<OrderRecord[]>;
  countByStatus(search: string): Promise<StatusCounts>;
  refreshPriorities(today: string): Promise<void>;
}

export interface StatusChange {
  id: number;
  from: OrderStatus;
  to: OrderStatus;
}

// $1 is today's date at the plant in every query that uses these columns.
// The due date is read as text because pg would otherwise turn a calendar day into a local-midnight
// Date, which can shift it by a day.
const ORDER_COLUMNS = `
  id,
  product_name AS "productName",
  quantity,
  status,
  to_char(due_date, 'YYYY-MM-DD') AS "dueDate",
  created_at AS "createdAt",
  updated_at AS "updatedAt",
  due_date - $1::date AS "daysUntilDue",
  priority_score AS "priorityScore"
`;

// Only these fixed strings reach ORDER BY, so a client cannot inject SQL through `sort`. Each ends
// with the unique id, so orders that tie never move between pages, and each has a matching index.
const ORDER_BY: Record<SortOption, string> = {
  '-priority': 'priority_score DESC NULLS LAST, due_date, id',
  dueDate: 'due_date, id',
  '-quantity': 'quantity DESC, id',
  '-id': 'id DESC',
};

/** The only module that knows how orders are stored. */
export function createOrderRepository(pool: Pool): OrderRepository {
  return {
    async create({ productName, quantity, dueDate }, today) {
      const { rows } = await pool.query<OrderRecord>(
        `INSERT INTO orders (product_name, quantity, due_date, priority_score)
         VALUES ($2, $3, $4, priority_score($3, $4, 'Pending', $1::date))
         RETURNING ${ORDER_COLUMNS}`,
        [today, productName, quantity, dueDate],
      );
      return rows[0]!;
    },

    async findById(id, today) {
      const { rows } = await pool.query<OrderRecord>(
        `SELECT ${ORDER_COLUMNS} FROM orders WHERE id = $2`,
        [today, id],
      );
      return rows[0] ?? null;
    },

    /**
     * Changes the status only if it is still `from`. Returns null when another request got there
     * first, which stays correct with several API servers on one database.
     */
    async updateStatus({ id, from, to }, today) {
      const { rows } = await pool.query<OrderRecord>(
        `UPDATE orders
         SET status = $4,
             priority_score = priority_score(quantity, due_date, $4, $1::date),
             updated_at = now()
         WHERE id = $2 AND status = $3
         RETURNING ${ORDER_COLUMNS}`,
        [today, id, from, to],
      );
      return rows[0] ?? null;
    },

    async list({ status, search, sort, page, pageSize }, today) {
      const { rows } = await pool.query<OrderRecord>(
        `SELECT ${ORDER_COLUMNS} FROM orders
         WHERE ($2::text IS NULL OR product_name ILIKE $2)
           AND ($3::text IS NULL OR status = $3)
         ORDER BY ${ORDER_BY[sort]}
         LIMIT $4 OFFSET $5`,
        [today, toLikePattern(search), status ?? null, pageSize, (page - 1) * pageSize],
      );
      return rows;
    },

    async countByStatus(search) {
      const { rows } = await pool.query<{ status: OrderStatus; count: number }>(
        `SELECT status, count(*)::integer AS count FROM orders
         WHERE $1::text IS NULL OR product_name ILIKE $1
         GROUP BY status`,
        [toLikePattern(search)],
      );
      const found = new Map(rows.map(({ status, count }) => [status, count]));
      return Object.fromEntries(
        ORDER_STATUSES.map((status) => [status, found.get(status) ?? 0]),
      ) as StatusCounts;
    },

    /**
     * Brings every open order's saved score up to date for a new day. Safe to call from several API
     * servers at once: the first one claims the day, and the rest wait, then find nothing to do.
     */
    async refreshPriorities(today) {
      await pool.query(
        `WITH claimed AS (
           UPDATE priority_refresh SET refreshed_for = $1
           WHERE refreshed_for < $1::date
           RETURNING refreshed_for
         )
         UPDATE orders
         SET priority_score = priority_score(quantity, due_date, status, $1::date)
         FROM claimed
         WHERE status <> 'Completed'
           AND priority_score IS DISTINCT FROM priority_score(quantity, due_date, status, $1::date)`,
        [today],
      );
    },
  };
}

/**
 * Matches anywhere in the name, treating % and _ as ordinary characters. Without a search it returns
 * null, and PostgreSQL then skips the name filter completely.
 */
const toLikePattern = (search: string) =>
  search ? `%${search.replace(/[\\%_]/g, '\\$&')}%` : null;
