import { and, eq, gt, isNull, or } from 'drizzle-orm';
import type { SanctionType } from '@chess/shared';
import type { Db } from '../db/client.js';
import { sanctions } from '../db/schema.js';

export type SanctionRow = typeof sanctions.$inferSelect;

/** Types that lock the account (PLAN-M7 F-04): only the notice and appeals stay usable. */
export const LOCKING: readonly SanctionType[] = ['suspension', 'ban'];

/** Whether a sanction is still in force at `now` (warnings are never "in force"). */
export const inForce = (s: SanctionRow, now: number): boolean =>
  s.type !== 'warning' && s.liftedAt === null && (s.endsAt === null || s.endsAt.getTime() > now);

/** Restrictions of the user in force now. */
export async function activeSanctions(db: Db, userId: string, now: number): Promise<SanctionRow[]> {
  const rows = await db
    .select()
    .from(sanctions)
    .where(
      and(
        eq(sanctions.userId, userId),
        isNull(sanctions.liftedAt),
        or(isNull(sanctions.endsAt), gt(sanctions.endsAt, new Date(now))),
      ),
    );
  return rows.filter((s) => inForce(s, now));
}

export async function isLocked(db: Db, userId: string, now: number): Promise<boolean> {
  return (await activeSanctions(db, userId, now)).some((s) => LOCKING.includes(s.type));
}

export async function isMuted(db: Db, userId: string, now: number): Promise<boolean> {
  return (await activeSanctions(db, userId, now)).some((s) => s.type === 'chat_mute');
}
