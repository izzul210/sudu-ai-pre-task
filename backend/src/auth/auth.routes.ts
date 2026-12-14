import { Router } from 'express';
import { rateLimit } from 'express-rate-limit';
import { tooManyRequests } from '../lib/errors.js';
import { validate } from '../lib/validate.js';
import { loginSchema } from './auth.schemas.js';
import type { AuthService } from './auth.service.js';

export function createAuthRouter(authService: AuthService): Router {
  const router = Router();

  const limitFailedLogins = rateLimit({
    windowMs: 15 * 60 * 1000,
    limit: 20,
    skipSuccessfulRequests: true,
    standardHeaders: 'draft-8',
    legacyHeaders: false,
    handler: () => {
      throw tooManyRequests('Too many failed sign-ins. Please wait 15 minutes and try again.');
    },
  });

  router.post('/login', limitFailedLogins, async (req, res) => {
    const { username, password } = validate(loginSchema, req.body);
    res.json({ data: await authService.login(username, password) });
  });

  return router;
}
