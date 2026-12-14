import type { Pool } from '../db/pool.js';

export interface UserRecord {
  id: number;
  username: string;
  passwordHash: string;
}

export interface UserRepository {
  findByUsername(username: string): Promise<UserRecord | null>;
  create(user: Omit<UserRecord, 'id'>): Promise<void>;
}

export function createUserRepository(pool: Pool): UserRepository {
  return {
    async findByUsername(username) {
      const { rows } = await pool.query<UserRecord>(
        `SELECT id, username, password_hash AS "passwordHash" FROM users WHERE username = $1`,
        [username],
      );
      return rows[0] ?? null;
    },

    async create({ username, passwordHash }) {
      await pool.query('INSERT INTO users (username, password_hash) VALUES ($1, $2)', [
        username,
        passwordHash,
      ]);
    },
  };
}
