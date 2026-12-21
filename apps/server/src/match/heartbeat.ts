import { eq } from 'drizzle-orm';
import type { Db } from '../db/client.js';
import { systemSettings } from '../db/schema.js';
import type { Cancel, Scheduler } from './scheduler.js';

const KEY = 'heartbeat';

/** Records "the server is alive at `at`" (P-01: an outage is measured from the last beat). */
export async function writeHeartbeat(db: Db, at: number): Promise<void> {
  const row = { key: KEY, value: { at }, updatedAt: new Date(at) };
  await db
    .insert(systemSettings)
    .values(row)
    .onConflictDoUpdate({
      target: systemSettings.key,
      set: { value: row.value, updatedAt: row.updatedAt },
    });
}

export async function readHeartbeat(db: Db): Promise<number | null> {
  const [row] = await db.select().from(systemSettings).where(eq(systemSettings.key, KEY));
  const at = (row?.value as { at?: unknown } | undefined)?.at;
  return typeof at === 'number' ? at : null;
}

/** Writes a heartbeat every `everyMs` until the returned function is called. */
export function startHeartbeat(
  db: Db,
  scheduler: Scheduler,
  everyMs: number,
  onError: (err: unknown) => void,
): Cancel {
  let cancel: Cancel | null = null;
  let stopped = false;
  const beat = (): void => {
    if (stopped) return;
    writeHeartbeat(db, scheduler.now()).catch(onError);
    cancel = scheduler.at(scheduler.now() + everyMs, beat);
  };
  beat();
  return () => {
    stopped = true;
    cancel?.();
  };
}
