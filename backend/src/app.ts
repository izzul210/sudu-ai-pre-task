import type { IncomingMessage } from 'node:http';
import express, { type Express } from 'express';
import helmet from 'helmet';
import { pino } from 'pino';
import { pinoHttp } from 'pino-http';
import { createAuthRouter } from './auth/auth.routes.js';
import { createAuthService, type AuthUser } from './auth/auth.service.js';
import { requireAuth } from './auth/require-auth.js';
import { createUserRepository } from './auth/user.repository.js';
import type { Pool } from './db/pool.js';
import { handleError, handleUnknownRoute } from './lib/error-handler.js';
import type { Today } from './lib/plant-date.js';
import { createOrderRepository } from './orders/order.repository.js';
import { createOrderRouter } from './orders/order.routes.js';
import { createOrderService } from './orders/order.service.js';

interface Dependencies {
  pool: Pool;
  today: Today;
  jwtSecret: string;
  logLevel: string;
  /** How many reverse proxies sit in front of the API. Needed to see real client addresses. */
  trustedProxies?: number;
}

/** Wires the modules together. The caller owns the database and the port, so tests can supply theirs. */
export function createApp({
  pool,
  today,
  jwtSecret,
  logLevel,
  trustedProxies = 0,
}: Dependencies): Express {
  const authService = createAuthService({ users: createUserRepository(pool), jwtSecret });
  const orderService = createOrderService({ repository: createOrderRepository(pool), today });

  const app = express();
  app.set('trust proxy', trustedProxies);
  app.use(createRequestLogger(logLevel));
  app.use(helmet());
  app.use(express.json({ limit: '10kb' }));

  // Only says that this process is up. It leaves the database out, because restarting the API would
  // not fix a database outage, and constant checks would keep a free-tier database awake.
  app.get('/api/health', (_req, res) => {
    res.json({ status: 'ok' });
  });
  app.use('/api/auth', createAuthRouter(authService));
  app.use('/api/orders', requireAuth(authService), createOrderRouter(orderService));

  app.use(handleUnknownRoute);
  app.use(handleError);
  return app;
}

function createRequestLogger(level: string) {
  return pinoHttp({
    logger: pino({ level }),
    // Headers are left out on purpose: they carry the sign-in token.
    serializers: {
      req: ({ id, method, url }) => ({ id, method, url }),
      res: ({ statusCode }) => ({ statusCode }),
    },
    // Records who did what.
    customProps: (req: IncomingMessage & { user?: AuthUser }) =>
      req.user ? { userId: req.user.id } : {},
  });
}
