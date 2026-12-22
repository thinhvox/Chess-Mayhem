import { and, eq, isNull, sql } from 'drizzle-orm';
import type { TypingPayload } from '@chess/shared';
import type { AppContext } from '../context.js';
import { matches, users } from '../db/schema.js';
import { areFriends, blockedBetween } from '../social/graph.js';

/** Who may see that `userId` is typing: a friend, or the (person) opponent of a match. */
export async function typingTarget(
  ctx: AppContext,
  userId: string,
  p: TypingPayload,
): Promise<string | null> {
  const db = ctx.database.db;
  if ('to' in p) {
    const [other] = await db
      .select({ id: users.id })
      .from(users)
      .where(
        and(
          sql`lower(${users.username}) = ${p.to.toLowerCase()}`,
          isNull(users.botDifficulty),
          eq(users.status, 'active'),
        ),
      );
    return other && (await areFriends(db, userId, other.id)) ? other.id : null;
  }
  const [m] = await db.select().from(matches).where(eq(matches.id, p.matchId));
  if (!m || (m.whiteId !== userId && m.blackId !== userId)) return null;
  const otherId = m.whiteId === userId ? m.blackId : m.whiteId;
  return (await blockedBetween(db, userId, otherId)) ? null : otherId;
}
