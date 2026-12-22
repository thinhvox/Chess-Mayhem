import { mkdtemp, rm, writeFile, appendFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterAll, describe, expect, it } from 'vitest';
import { backupName, checksumMatches, writeChecksum } from '../src/ops/backup.js';

// PLAN-M7 F-13: the parts of the backup scripts that do not need Docker (the rest was run by
// hand: backup → verify → restore into a scratch database, see STATUS).
const dirs: string[] = [];
afterAll(async () => {
  for (const d of dirs) await rm(d, { recursive: true, force: true });
});

describe('backup files', () => {
  it('are named by UTC time', () => {
    expect(backupName(new Date(Date.UTC(2026, 11, 3, 4, 5, 6)))).toBe('chess-20261203-040506.dump');
  });

  it('a checksum catches any change, and a missing checksum is not valid', async () => {
    const dir = await mkdtemp(join(tmpdir(), 'backup-'));
    dirs.push(dir);
    const file = join(dir, 'x.dump');
    await writeFile(file, 'PGDMP fake archive');
    expect(await checksumMatches(file)).toBe(false);
    const sum = await writeChecksum(file);
    expect(sum).toMatch(/^[0-9a-f]{64}$/);
    expect(await checksumMatches(file)).toBe(true);
    await appendFile(file, '!');
    expect(await checksumMatches(file)).toBe(false);
  });
});
