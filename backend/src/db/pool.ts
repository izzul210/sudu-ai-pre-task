import pg from 'pg';

export type Pool = pg.Pool;

export function createPool(connectionString: string): Pool {
  const pool = new pg.Pool({ connectionString, connectionTimeoutMillis: 10_000 });

  // A hosted database may close idle connections. The pool replaces them by itself, but without
  // this listener the event would crash the process.
  pool.on('error', (error) => console.error('Idle database connection lost:', error.message));
  return pool;
}
