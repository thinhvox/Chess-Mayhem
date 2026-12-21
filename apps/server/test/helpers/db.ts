import { randomBytes } from 'node:crypto';
import pg from 'pg';
import { connect, runMigrations, type Database } from '../../src/db/client.js';
import { loadEnvFile } from '../../src/db/env.js';

export interface TestDatabase extends Database {
  readonly url: string;
  /** Closes the pool and drops the database. */
  drop(): Promise<void>;
}

function adminUrl(): string {
  loadEnvFile();
  const url = process.env.TEST_DATABASE_URL;
  if (!url) {
    throw new Error(
      'TEST_DATABASE_URL is not set. Start Postgres with `docker compose up -d db` and create .env from .env.example.',
    );
  }
  return url;
}

/** A fresh, migrated database for one test file (real Postgres, never a mock). */
export async function createTestDatabase(): Promise<TestDatabase> {
  const admin = adminUrl();
  const name = `chess_test_${randomBytes(6).toString('hex')}`;
  const client = new pg.Client({ connectionString: admin });
  await client.connect();
  await client.query(`CREATE DATABASE ${name}`);
  await client.end();
  const url = new URL(admin);
  url.pathname = `/${name}`;
  // A pool that survives a server instance closing (restart tests share the database).
  const database = connect(url.toString(), 10);
  await runMigrations(database);
  return {
    ...database,
    url: url.toString(),
    async drop() {
      await database.close();
      const c = new pg.Client({ connectionString: admin });
      await c.connect();
      await c.query(`DROP DATABASE IF EXISTS ${name} WITH (FORCE)`);
      await c.end();
    },
  };
}
