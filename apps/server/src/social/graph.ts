import { and, count, eq, gt, or } from 'drizzle-orm';
import type { Relation } from '@chess/shared';
import type { Db } from '../db/client.js';
import { blocks, friendRequests, friendships } from '../db/schema.js';

/** Anything with the query builder: the database or a transaction. */
type Q = Pick<Db, 'select' | 'insert' | 'delete'>;

/** A friendship is stored once, lower id first. */
export function pairOf(a: string, b: string): { userLow: string; userHigh: string } {
  return a < b ? { userLow: a, userHigh: b } : { userLow: b, userHigh: a };
}

const pairWhere = (a: string, b: string) => {
  const p = pairOf(a, b);
  return and(eq(friendships.userLow, p.userLow), eq(friendships.userHigh, p.userHigh));
};

/** Either user blocked the other (SPEC §34: blocking works both ways for visibility). */
export async function blockedBetween(db: Q, a: string, b: string): Promise<boolean> {
  const [row] = await db
    .select({ id: blocks.blockerId })
    .from(blocks)
    .where(
      or(
        and(eq(blocks.blockerId, a), eq(blocks.blockedId, b)),
        and(eq(blocks.blockerId, b), eq(blocks.blockedId, a)),
      ),
    )
    .limit(1);
  return row !== undefined;
}

export async function areFriends(db: Q, a: string, b: string): Promise<boolean> {
  const [row] = await db
    .select({ id: friendships.userLow })
    .from(friendships)
    .where(pairWhere(a, b))
    .limit(1);
  return row !== undefined;
}

export async function friendCount(db: Q, userId: string): Promise<number> {
  const [row] = await db
    .select({ n: count() })
    .from(friendships)
    .where(or(eq(friendships.userLow, userId), eq(friendships.userHigh, userId)));
  return row?.n ?? 0;
}

/** A pending (not expired) request from `from` to `to`. */
export async function pendingRequest(db: Q, from: string, to: string, now: number) {
  const [row] = await db
    .select()
    .from(friendRequests)
    .where(
      and(
        eq(friendRequests.fromId, from),
        eq(friendRequests.toId, to),
        gt(friendRequests.expiresAt, new Date(now)),
      ),
    );
  return row ?? null;
}

export async function relationOf(
  db: Q,
  viewer: string,
  target: string,
  now: number,
): Promise<Relation> {
  if (viewer === target) return 'self';
  if (await areFriends(db, viewer, target)) return 'friend';
  if (await pendingRequest(db, viewer, target, now)) return 'request_out';
  if (await pendingRequest(db, target, viewer, now)) return 'request_in';
  return 'none';
}

export async function unfriend(db: Q, a: string, b: string): Promise<boolean> {
  const gone = await db.delete(friendships).where(pairWhere(a, b)).returning();
  return gone.length > 0;
}

/** Deletes requests between the two users, in both directions. */
export async function dropRequestsBetween(db: Q, a: string, b: string): Promise<void> {
  await db
    .delete(friendRequests)
    .where(
      or(
        and(eq(friendRequests.fromId, a), eq(friendRequests.toId, b)),
        and(eq(friendRequests.fromId, b), eq(friendRequests.toId, a)),
      ),
    );
}

/** Account deletion (PLAN-M5 C-07): friends, requests and blocks of the user are erased. */
export async function eraseSocial(db: Q, userId: string): Promise<void> {
  await db
    .delete(friendships)
    .where(or(eq(friendships.userLow, userId), eq(friendships.userHigh, userId)));
  await db
    .delete(friendRequests)
    .where(or(eq(friendRequests.fromId, userId), eq(friendRequests.toId, userId)));
  await db.delete(blocks).where(or(eq(blocks.blockerId, userId), eq(blocks.blockedId, userId)));
}
