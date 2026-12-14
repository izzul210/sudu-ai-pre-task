import jwt from 'jsonwebtoken';
import { z } from 'zod';
import { unauthorized } from '../lib/errors.js';
import { hashPassword, verifyPassword } from './password.js';
import type { UserRepository } from './user.repository.js';

const TOKEN_LIFETIME = '8h'; // one shift
const ALGORITHM = 'HS256';

export interface AuthUser {
  id: number;
  username: string;
}

interface Dependencies {
  users: UserRepository;
  jwtSecret: string;
}

export type AuthService = ReturnType<typeof createAuthService>;

const tokenPayloadSchema = z.object({ sub: z.coerce.number(), username: z.string() });

export function createAuthService({ users, jwtSecret }: Dependencies) {
  // Checked when the username is unknown, so response times do not reveal which users exist.
  const decoyHash = hashPassword('no user has this password');

  return {
    async login(username: string, password: string): Promise<{ token: string; user: AuthUser }> {
      const user = await users.findByUsername(username);
      const isCorrect = await verifyPassword(password, user?.passwordHash ?? (await decoyHash));
      if (!user || !isCorrect) throw unauthorized('Incorrect username or password.');

      const token = jwt.sign({ username: user.username }, jwtSecret, {
        subject: String(user.id),
        expiresIn: TOKEN_LIFETIME,
        algorithm: ALGORITHM,
      });
      return { token, user: { id: user.id, username: user.username } };
    },

    verifyToken(token: string): AuthUser {
      try {
        const payload = jwt.verify(token, jwtSecret, { algorithms: [ALGORITHM] });
        const { sub, username } = tokenPayloadSchema.parse(payload);
        return { id: sub, username };
      } catch {
        throw unauthorized('Your session has expired. Please sign in again.');
      }
    },
  };
}
