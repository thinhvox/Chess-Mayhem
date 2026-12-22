// Starts the real API server for the E2E run on a fresh database (real Postgres, never a mock).
// Playwright launches this before the tests (playwright.config.ts → webServer).
import pg from 'pg';
import { loadEnvFile } from '../apps/server/src/db/env.js';

loadEnvFile();
const admin = process.env.TEST_DATABASE_URL;
if (!admin) throw new Error('TEST_DATABASE_URL is not set (see .env.example)');

const NAME = 'chess_e2e';
const client = new pg.Client({ connectionString: admin });
await client.connect();
await client.query(`DROP DATABASE IF EXISTS ${NAME} WITH (FORCE)`);
await client.query(`CREATE DATABASE ${NAME}`);
await client.end();

const url = new URL(admin);
url.pathname = `/${NAME}`;
process.env.DATABASE_URL = url.toString();
process.env.PORT = process.env.E2E_API_PORT ?? '3100';
process.env.HOST = '127.0.0.1';
process.env.APP_ORIGINS = process.env.E2E_ORIGIN ?? 'http://localhost:5180';
process.env.COOKIE_SECURE = 'false';
process.env.TRUST_PROXY = 'false';
process.env.LOG_LEVEL = 'warn';

await import('../apps/server/src/main.js');
