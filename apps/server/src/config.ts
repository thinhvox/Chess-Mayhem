import { z } from 'zod';

const bool = z.enum(['true', 'false']).transform((v) => v === 'true');

const envSchema = z.object({
  DATABASE_URL: z.string().url(),
  IP_HASH_SALT: z.string().min(16),
  APP_ORIGINS: z
    .string()
    .min(1)
    .transform((s) =>
      s
        .split(',')
        .map((o) => o.trim())
        .filter(Boolean),
    ),
  COOKIE_SECURE: bool.default(true),
  TRUST_PROXY: bool.default(false),
  PORT: z.coerce.number().int().min(1).max(65_535).default(3000),
  HOST: z.string().default('0.0.0.0'),
  LOG_LEVEL: z.enum(['fatal', 'error', 'warn', 'info', 'debug', 'trace', 'silent']).default('info'),
});

export interface Config {
  readonly databaseUrl: string;
  readonly ipHashSalt: string;
  readonly appOrigins: readonly string[];
  readonly cookieSecure: boolean;
  readonly trustProxy: boolean;
  readonly port: number;
  readonly host: string;
  readonly logLevel: string;
}

/** Reads the configuration from environment variables; throws listing every invalid variable. */
export function loadConfig(env: NodeJS.ProcessEnv = process.env): Config {
  const parsed = envSchema.safeParse(env);
  if (!parsed.success) {
    const vars = parsed.error.issues.map((i) => i.path.join('.')).join(', ');
    throw new Error(`Invalid or missing environment variables: ${vars} (see .env.example)`);
  }
  const e = parsed.data;
  return {
    databaseUrl: e.DATABASE_URL,
    ipHashSalt: e.IP_HASH_SALT,
    appOrigins: e.APP_ORIGINS,
    cookieSecure: e.COOKIE_SECURE,
    trustProxy: e.TRUST_PROXY,
    port: e.PORT,
    host: e.HOST,
    logLevel: e.LOG_LEVEL,
  };
}
