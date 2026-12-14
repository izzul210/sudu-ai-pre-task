import type { RequestHandler } from 'express';
import { unauthorized } from '../lib/errors.js';
import type { AuthService, AuthUser } from './auth.service.js';

declare global {
  // Express publishes its Request type through this namespace so that apps can extend it.
  // eslint-disable-next-line @typescript-eslint/no-namespace
  namespace Express {
    interface Request {
      user?: AuthUser;
    }
  }
}

/** Rejects requests without a valid `Authorization: Bearer <token>` header. */
export function requireAuth(authService: AuthService): RequestHandler {
  return (req, _res, next) => {
    const [, token] = /^Bearer (.+)$/i.exec(req.get('Authorization') ?? '') ?? [];
    if (!token) throw unauthorized('Please sign in to continue.');

    req.user = authService.verifyToken(token);
    next();
  };
}
