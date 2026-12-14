/**
 * Fills an empty database with demo data.
 *   --reset      delete existing orders and users first
 *   --count <n>  insert n generated orders instead of the demo set, to try the app at volume
 */
import { parseArgs } from 'node:util';
import { hashPassword } from '../auth/password.js';
import { createUserRepository } from '../auth/user.repository.js';
import { loadConfig } from '../config.js';
import { createToday } from '../lib/plant-date.js';
import { DEMO_ORDERS, DEMO_USER } from './demo-data.js';
import { createPool } from './pool.js';

const { values: options } = parseArgs({
  options: { reset: { type: 'boolean', default: false }, count: { type: 'string' } },
});

const config = loadConfig();
if (config.isProduction) {
  throw new Error('Refusing to seed in production: the demo user has a public password.');
}

const pool = createPool(config.databaseUrl);
const today = createToday(config.plantTimeZone)();
try {
  if (options.reset) await pool.query('TRUNCATE orders, users RESTART IDENTITY');
  await seedUser();
  await seedOrders(options.count === undefined ? null : Number(options.count));
} finally {
  await pool.end();
}

async function seedUser(): Promise<void> {
  const users = createUserRepository(pool);
  if (await users.findByUsername(DEMO_USER.username)) return;

  await users.create({
    username: DEMO_USER.username,
    passwordHash: await hashPassword(DEMO_USER.password),
  });
  console.log(`Created demo user "${DEMO_USER.username}"`);
}

async function seedOrders(generatedCount: number | null): Promise<void> {
  const { rowCount: hasOrders } = await pool.query('SELECT 1 FROM orders LIMIT 1');
  if (hasOrders) {
    console.log('Orders already exist, leaving them alone');
    return;
  }

  const inserted =
    generatedCount === null ? await insertDemoOrders() : await insertGeneratedOrders(generatedCount);
  console.log(`Inserted ${inserted.toLocaleString('en')} orders`);
}

/** Writes to the table directly because the demo includes overdue orders, which the API rejects. */
async function insertDemoOrders(): Promise<number> {
  const { rowCount } = await pool.query(
    `INSERT INTO orders (product_name, quantity, status, due_date, priority_score)
     SELECT "productName", quantity, status, due_date,
            priority_score(quantity, due_date, status, $2::date)
     FROM json_to_recordset($1)
            AS demo("productName" text, quantity integer, status text, "dueInDays" integer),
          LATERAL (SELECT $2::date + "dueInDays" AS due_date) AS due`,
    [JSON.stringify(DEMO_ORDERS), today],
  );
  return rowCount ?? 0;
}

/**
 * Imitates one company after years of use: 95% of the orders are completed, over the past six years,
 * and the newest 5% are open. PostgreSQL makes the rows itself, so a million takes seconds.
 */
async function insertGeneratedOrders(count: number): Promise<number> {
  if (!Number.isInteger(count) || count < 1) {
    throw new Error('--count must be a positive whole number');
  }

  const { rowCount } = await pool.query(
    `INSERT INTO orders (product_name, quantity, status, due_date, priority_score)
     SELECT ($2::text[])[1 + n % cardinality($2::text[])], quantity, status, due_date,
            priority_score(quantity, due_date, status, $3::date)
     FROM generate_series(1, $1::integer) AS n,
          LATERAL (
            SELECT
              1 + (n::bigint * 7919 % 12000)::integer AS quantity,
              CASE WHEN n <= $1::integer * 0.95 THEN 'Completed'
                   WHEN n % 3 = 0 THEN 'In Progress'
                   ELSE 'Pending' END AS status,
              CASE WHEN n <= $1::integer * 0.95 THEN $3::date - (n::bigint * 31 % 2190)::integer
                   ELSE $3::date + (n::bigint * 31 % 95)::integer - 5 END AS due_date
          ) AS generated`,
    [count, DEMO_ORDERS.map((order) => order.productName), today],
  );
  // Gives the query planner fresh statistics now, instead of whenever PostgreSQL gets round to it.
  await pool.query('VACUUM ANALYZE orders');
  return rowCount ?? 0;
}
