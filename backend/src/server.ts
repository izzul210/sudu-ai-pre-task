import { createApp } from './app.js';
import { loadConfig } from './config.js';
import { createPool } from './db/pool.js';
import { createToday } from './lib/plant-date.js';
import { createOrderRepository } from './orders/order.repository.js';
import { createPriorityRefresh } from './orders/priority-refresh.js';

const NEW_DAY_CHECK_MS = 60_000;

const config = loadConfig();
const pool = createPool(config.databaseUrl);
const today = createToday(config.plantTimeZone);

// Before accepting requests, so nobody sees yesterday's priorities after a restart.
const refreshPriorities = createPriorityRefresh({ repository: createOrderRepository(pool), today });
await refreshPriorities();
const newDayCheck = setInterval(() => {
  refreshPriorities().catch((error) => console.error('Could not refresh priorities:', error));
}, NEW_DAY_CHECK_MS);

const app = createApp({
  pool,
  today,
  jwtSecret: config.jwtSecret,
  logLevel: config.logLevel,
  trustedProxies: config.trustedProxies,
});

const server = app.listen(config.port, (error) => {
  if (error) {
    console.error(`Could not listen on port ${config.port}: ${error.message}`);
    process.exit(1);
  }
  console.log(`API listening on http://localhost:${config.port}`);
});

// Let requests in flight finish before closing the database, so a deploy drops nothing.
for (const signal of ['SIGINT', 'SIGTERM'] as const) {
  process.once(signal, () => {
    clearInterval(newDayCheck);
    server.close(() => void pool.end());
    server.closeIdleConnections();
  });
}
