import { buildApp } from './app.js';
import { loadConfig } from './config.js';
import { connect, runMigrations } from './db/client.js';
import { loadEnvFile } from './db/env.js';

loadEnvFile();
const config = loadConfig();
const database = connect(config.databaseUrl);
await runMigrations(database);
const { app } = await buildApp({ config, database });

const shutdown = async (signal: string): Promise<void> => {
  app.log.info({ signal }, 'shutting down');
  await app.close();
  await database.close();
  process.exit(0);
};
process.once('SIGINT', () => void shutdown('SIGINT'));
process.once('SIGTERM', () => void shutdown('SIGTERM'));

await app.listen({ port: config.port, host: config.host });
