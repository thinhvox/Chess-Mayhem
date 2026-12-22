// PLAN-M7 F-01: the first Admin is made on the server machine, never through the website.
//   npm run admin:grant -w @chess/server -- <username>
import { and, eq, isNull, sql } from 'drizzle-orm';
import { connect } from '../db/client.js';
import { loadEnvFile } from '../db/env.js';
import { users } from '../db/schema.js';
import { audit } from './audit.js';

loadEnvFile();
const url = process.env.DATABASE_URL;
const username = process.argv[2];
if (!url) throw new Error('DATABASE_URL is not set (see .env.example)');
if (!username) throw new Error('Usage: npm run admin:grant -w @chess/server -- <username>');
const database = connect(url, 1);
try {
  const [user] = await database.db
    .update(users)
    .set({ role: 'admin' })
    .where(
      and(
        sql`lower(${users.username}) = ${username.toLowerCase()}`,
        eq(users.status, 'active'),
        isNull(users.botDifficulty),
      ),
    )
    .returning({ id: users.id, username: users.username });
  if (!user) throw new Error(`No active player named ${username}`);
  await audit(database.db, {
    actorId: null,
    action: 'admin_granted_cli',
    targetId: user.id,
    at: Date.now(),
  });
  console.log(`${user.username} is now an Admin.`);
} finally {
  await database.close();
}
