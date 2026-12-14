/**
 * Times the queries behind the dashboard against the current database.
 * Load a large data set first: npm run db:reset -- --count 1000000
 */
import { loadConfig } from '../config.js';
import { createToday } from '../lib/plant-date.js';
import { createOrderRepository } from '../orders/order.repository.js';
import type { ListOrdersInput } from '../orders/order.schemas.js';
import { createPool } from './pool.js';

const RUNS = 15;
const FIRST_PAGE: ListOrdersInput = { search: '', sort: '-priority', page: 1, pageSize: 20 };

const config = loadConfig();
const pool = createPool(config.databaseUrl);
const repository = createOrderRepository(pool);
const today = createToday(config.plantTimeZone)();
const list = (query: Partial<ListOrdersInput>) => () =>
  repository.list({ ...FIRST_PAGE, ...query }, today);

const queries: Record<string, () => Promise<unknown>> = {
  'By priority (default view)': list({}),
  'By priority, Pending only': list({ status: 'Pending' }),
  'By due date': list({ sort: 'dueDate' }),
  'By due date, Pending only': list({ sort: 'dueDate', status: 'Pending' }),
  'By largest quantity': list({ sort: '-quantity' }),
  'Newest first': list({ sort: '-id' }),
  'Search "valve"': list({ search: 'valve' }),
  'Search with no match': list({ search: 'unobtainium' }),
  'Page 1,000 by priority': list({ page: 1000 }),
  'Status counts': () => repository.countByStatus(''),
  'Status counts, search "valve"': () => repository.countByStatus('valve'),
};

try {
  const { rows } = await pool.query<{ count: number }>('SELECT count(*)::integer FROM orders');
  console.log(`${rows[0]!.count.toLocaleString('en')} orders, median of ${RUNS} runs\n`);

  for (const [name, run] of Object.entries(queries)) {
    console.log(`${name.padEnd(32)}${(await medianMs(run)).toFixed(1).padStart(8)} ms`);
  }
} finally {
  await pool.end();
}

async function medianMs(run: () => Promise<unknown>): Promise<number> {
  const times: number[] = [];
  for (let count = 0; count < RUNS; count += 1) {
    const start = performance.now();
    await run();
    times.push(performance.now() - start);
  }
  return times.sort((a, b) => a - b)[Math.floor(RUNS / 2)]!;
}
