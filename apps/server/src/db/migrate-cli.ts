import { loadEnvFile } from './env.js';
import { connect, runMigrations } from './client.js';

loadEnvFile();
const url = process.env.DATABASE_URL;
if (!url) throw new Error('DATABASE_URL is not set (see .env.example)');
const database = connect(url, 1);
await runMigrations(database);
await database.close();
console.log('Migrations applied.');
