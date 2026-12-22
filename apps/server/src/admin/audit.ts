import type { Db } from '../db/client.js';
import { auditLog } from '../db/schema.js';

type Q = Pick<Db, 'insert'>;

/** Appends to the audit log (PLAN-M7 F-02). */
export async function audit(
  db: Q,
  entry: {
    actorId: string | null;
    action: string;
    targetId?: string | null;
    payload?: Record<string, unknown>;
    at: number;
  },
): Promise<void> {
  await db.insert(auditLog).values({
    actorId: entry.actorId,
    action: entry.action,
    targetId: entry.targetId ?? null,
    payload: entry.payload ?? {},
    createdAt: new Date(entry.at),
  });
}
