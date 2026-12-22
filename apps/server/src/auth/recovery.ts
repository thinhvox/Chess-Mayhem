import { createHash, randomInt } from 'node:crypto';
import { and, eq, isNull } from 'drizzle-orm';
import { RECOVERY_CODE_COUNT, ROOM_CODE_ALPHABET, normalizeRecoveryCode } from '@chess/shared';
import type { Db } from '../db/client.js';
import { recoveryCodes } from '../db/schema.js';

const CODE_LENGTH = 10; // 30^10 ≈ 2^49
const hashCode = (code: string): string =>
  createHash('sha256').update(normalizeRecoveryCode(code)).digest('hex');

/** Replaces the user's recovery codes with 10 new ones; returns them for display, once (Q-13). */
export async function issueRecoveryCodes(db: Db, userId: string, now: Date): Promise<string[]> {
  const codes = Array.from({ length: RECOVERY_CODE_COUNT }, () => {
    let c = '';
    for (let i = 0; i < CODE_LENGTH; i++)
      c += ROOM_CODE_ALPHABET[randomInt(ROOM_CODE_ALPHABET.length)];
    return `${c.slice(0, 5)}-${c.slice(5)}`;
  });
  await db.transaction(async (tx) => {
    await tx.delete(recoveryCodes).where(eq(recoveryCodes.userId, userId));
    await tx
      .insert(recoveryCodes)
      .values(codes.map((c) => ({ userId, codeHash: hashCode(c), createdAt: now })));
  });
  return codes;
}

/** Marks one unused code as used; false if the code is wrong or already used. */
export async function consumeRecoveryCode(
  db: Db,
  userId: string,
  code: string,
  now: Date,
): Promise<boolean> {
  const rows = await db
    .update(recoveryCodes)
    .set({ usedAt: now })
    .where(
      and(
        eq(recoveryCodes.userId, userId),
        eq(recoveryCodes.codeHash, hashCode(code)),
        isNull(recoveryCodes.usedAt),
      ),
    )
    .returning({ id: recoveryCodes.id });
  return rows.length > 0;
}

export async function remainingRecoveryCodes(db: Db, userId: string): Promise<number> {
  const rows = await db
    .select({ id: recoveryCodes.id })
    .from(recoveryCodes)
    .where(and(eq(recoveryCodes.userId, userId), isNull(recoveryCodes.usedAt)));
  return rows.length;
}
