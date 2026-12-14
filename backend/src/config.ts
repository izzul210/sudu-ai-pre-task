import { z } from 'zod';

const DEV_DATABASE_URL = 'postgres://orders:orders@localhost:5434/orders';
const DEV_JWT_SECRET = 'development-only-secret-never-use-in-production';

const environmentSchema = z
  .object({
    NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
    PORT: z.coerce.number().int().min(0).max(65535).default(4000),
    DATABASE_URL: z.string().optional(),
    JWT_SECRET: z.string().min(32, 'must be at least 32 characters').optional(),
    PLANT_TIMEZONE: z
      .string()
      .refine(isTimeZone, 'must be an IANA time zone such as Asia/Kuala_Lumpur')
      .default(Intl.DateTimeFormat().resolvedOptions().timeZone),
    TRUSTED_PROXIES: z.coerce.number().int().min(0).default(0),
    LOG_LEVEL: z
      .enum(['fatal', 'error', 'warn', 'info', 'debug', 'silent'])
      .default('info'),
  })
  // Development has working defaults. Production must be told, so it never runs on a public secret.
  .superRefine((env, context) => {
    if (env.NODE_ENV !== 'production') return;
    for (const name of ['DATABASE_URL', 'JWT_SECRET'] as const) {
      if (!env[name]) {
        context.addIssue({ code: 'custom', path: [name], message: 'is required in production' });
      }
    }
  });

/** Reads and checks the environment once, so a bad value stops startup instead of a later request. */
export function loadConfig(environment: NodeJS.ProcessEnv = process.env) {
  // A line such as `JWT_SECRET=` in .env means "not set".
  const provided = Object.fromEntries(Object.entries(environment).filter(([, value]) => value));

  const result = environmentSchema.safeParse(provided);
  if (!result.success) {
    const problems = result.error.issues.map(
      ({ path, message }) => `  ${path.join('.')}: ${message}`,
    );
    throw new Error(`Invalid configuration\n${problems.join('\n')}`);
  }

  const env = result.data;
  return {
    isProduction: env.NODE_ENV === 'production',
    port: env.PORT,
    databaseUrl: env.DATABASE_URL ?? DEV_DATABASE_URL,
    jwtSecret: env.JWT_SECRET ?? DEV_JWT_SECRET,
    plantTimeZone: env.PLANT_TIMEZONE,
    trustedProxies: env.TRUSTED_PROXIES,
    logLevel: env.LOG_LEVEL,
  };
}

function isTimeZone(value: string): boolean {
  try {
    new Intl.DateTimeFormat('en', { timeZone: value });
    return true;
  } catch {
    return false;
  }
}
