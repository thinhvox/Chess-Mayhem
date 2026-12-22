import { createInterface } from 'node:readline/promises';
import { fileURLToPath } from 'node:url';
import { DB_NAME, backup, backupsDir, restore, verify } from './backup.js';

/**
 * npm run db:backup                         → backups/chess-<UTC time>.dump (+ .sha256)
 * npm run db:verify -- <file>               → checksum + pg_restore --list
 * npm run db:restore -- <file> [database]   → asks to type the database name first
 * Run from the repository root, with the Docker stack's `db` service running.
 */
const root = fileURLToPath(new URL('../../../../', import.meta.url));
const [command, file, target = DB_NAME] = process.argv.slice(2);

async function main(): Promise<number> {
  switch (command) {
    case 'backup': {
      const r = await backup(backupsDir(root), new Date());
      const v = await verify(r.file);
      console.log(`${r.file}\nsha256 ${r.sha256}\nverified: ${v.ok} (${v.tables ?? 0} tables)`);
      return v.ok ? 0 : 1;
    }
    case 'verify': {
      if (!file) break;
      const v = await verify(file);
      console.log(v.ok ? `OK: ${v.tables} tables` : `NOT VALID: ${v.reason}`);
      return v.ok ? 0 : 1;
    }
    case 'restore': {
      if (!file) break;
      console.log(`This REPLACES every table of database "${target}" with ${file}.`);
      console.log('Stop the server first (docker compose stop server).');
      const rl = createInterface({ input: process.stdin, output: process.stdout });
      const typed = await rl.question(`Type the database name (${target}) to confirm: `);
      rl.close();
      if (typed.trim() !== target) {
        console.log('Not confirmed; nothing changed.');
        return 1;
      }
      await restore(file, target);
      console.log('Restored.');
      return 0;
    }
  }
  console.log('usage: backup | verify <file> | restore <file> [database]');
  return 2;
}

main().then(
  (code) => process.exit(code),
  (err: unknown) => {
    console.error(err instanceof Error ? err.message : err);
    process.exit(1);
  },
);
