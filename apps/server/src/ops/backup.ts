import { spawn } from 'node:child_process';
import { createHash } from 'node:crypto';
import { createReadStream, createWriteStream } from 'node:fs';
import { mkdir, readFile, rm, writeFile } from 'node:fs/promises';
import { basename, join } from 'node:path';
import { pipeline } from 'node:stream/promises';

/**
 * PLAN-M7 F-13: backups of the Postgres database of the Docker stack. pg_dump runs inside the
 * `db` container (custom format, already compressed); each file gets a `.sha256` beside it.
 * Nothing is ever downloadable through the web.
 */
export const DB_USER = 'chess';
export const DB_NAME = 'chess';

/** `chess-20261223-140501.dump` for that UTC moment. */
export function backupName(at: Date): string {
  const p = (n: number) => String(n).padStart(2, '0');
  return (
    `chess-${at.getUTCFullYear()}${p(at.getUTCMonth() + 1)}${p(at.getUTCDate())}-` +
    `${p(at.getUTCHours())}${p(at.getUTCMinutes())}${p(at.getUTCSeconds())}.dump`
  );
}

export async function sha256File(path: string): Promise<string> {
  const hash = createHash('sha256');
  await pipeline(createReadStream(path), hash);
  return hash.digest('hex');
}

/** Writes `<file>.sha256` in the usual `sha256sum` format. */
export async function writeChecksum(path: string): Promise<string> {
  const sum = await sha256File(path);
  await writeFile(`${path}.sha256`, `${sum}  ${basename(path)}\n`);
  return sum;
}

/** Whether the file still matches its `.sha256` (false if the checksum file is missing). */
export async function checksumMatches(path: string): Promise<boolean> {
  let expected: string;
  try {
    expected = (await readFile(`${path}.sha256`, 'utf8')).split(/\s+/)[0]!;
  } catch {
    return false;
  }
  return /^[0-9a-f]{64}$/.test(expected) && expected === (await sha256File(path));
}

/** Runs `docker compose exec -T db <args>`, with a file as stdin and/or stdout. */
export function inDb(
  args: readonly string[],
  io: { stdin?: string; stdout?: string } = {},
): Promise<{ code: number; out: string; err: string }> {
  return new Promise((resolve, reject) => {
    const child = spawn('docker', ['compose', 'exec', '-T', 'db', ...args], {
      stdio: ['pipe', 'pipe', 'pipe'],
    });
    let out = '';
    let err = '';
    child.stderr.on('data', (d: Buffer) => (err += d.toString()));
    const done: Promise<unknown>[] = [];
    if (io.stdout) done.push(pipeline(child.stdout, createWriteStream(io.stdout)));
    else child.stdout.on('data', (d: Buffer) => (out += d.toString()));
    if (io.stdin) done.push(pipeline(createReadStream(io.stdin), child.stdin));
    else child.stdin.end();
    child.on('error', reject);
    child.on('close', (code) => {
      void Promise.all(done).then(
        () => resolve({ code: code ?? 1, out, err }),
        (e: unknown) => reject(e instanceof Error ? e : new Error(String(e))),
      );
    });
  });
}

export async function backup(dir: string, at: Date): Promise<{ file: string; sha256: string }> {
  await mkdir(dir, { recursive: true });
  const file = join(dir, backupName(at));
  const r = await inDb(['pg_dump', '-U', DB_USER, '-d', DB_NAME, '--format=custom'], {
    stdout: file,
  });
  if (r.code !== 0) {
    await rm(file, { force: true });
    throw new Error(`pg_dump failed: ${r.err.trim()}`);
  }
  return { file, sha256: await writeChecksum(file) };
}

/** Checksum, then a full read of the archive's table of contents by pg_restore. */
export async function verify(
  file: string,
): Promise<{ ok: boolean; reason?: string; tables?: number }> {
  if (!(await checksumMatches(file))) return { ok: false, reason: 'checksum' };
  const r = await inDb(['pg_restore', '--list'], { stdin: file });
  if (r.code !== 0) return { ok: false, reason: `pg_restore: ${r.err.trim()}` };
  const tables = r.out.split('\n').filter((l) => / TABLE public /.test(l)).length;
  return tables > 0 ? { ok: true, tables } : { ok: false, reason: 'no tables' };
}

/** Replaces the content of database `target` with the backup (after verifying it). */
export async function restore(file: string, target: string): Promise<void> {
  const v = await verify(file);
  if (!v.ok) throw new Error(`backup not valid: ${v.reason}`);
  const r = await inDb(
    [
      'pg_restore',
      '-U',
      DB_USER,
      '-d',
      target,
      '--clean',
      '--if-exists',
      '--no-owner',
      '--single-transaction',
    ],
    { stdin: file },
  );
  if (r.code !== 0) throw new Error(`pg_restore failed: ${r.err.trim()}`);
}

export const backupsDir = (root: string): string => join(root, 'backups');
