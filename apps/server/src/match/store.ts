import { asc, eq } from 'drizzle-orm';
import type { Db } from '../db/client.js';
import { matchEvents, matches, users } from '../db/schema.js';

export type MatchRow = typeof matches.$inferSelect;
export type EventRow = typeof matchEvents.$inferSelect;

export interface NewEvent {
  readonly matchId: string;
  readonly seq: number;
  readonly type: string;
  readonly payload: Record<string, unknown>;
  readonly actorId: string | null;
  readonly clientActionId: string | null;
  readonly serverTime: Date;
}

export interface MatchEnd {
  readonly status: 'finished' | 'cancelled';
  readonly result: '1-0' | '0-1' | '1/2-1/2' | null;
  readonly endReason: string;
  readonly endedAt: Date;
}

/**
 * Appends one event (and, when the match ends, closes the match row) in a single transaction.
 * The primary key (match_id, seq) makes a duplicate or out-of-order write fail (NFR-020).
 */
export async function appendEvent(db: Db, event: NewEvent, end?: MatchEnd): Promise<void> {
  await db.transaction(async (tx) => {
    await tx.insert(matchEvents).values(event);
    if (end) await tx.update(matches).set(end).where(eq(matches.id, event.matchId));
  });
}

export interface PlayerRow {
  readonly id: string;
  readonly username: string;
  /** Computer opponent level, null for a person. */
  readonly bot: 'easy' | 'medium' | 'hard' | null;
}

export interface LoadedMatch {
  readonly match: MatchRow;
  readonly white: PlayerRow;
  readonly black: PlayerRow;
  readonly events: readonly EventRow[];
}

export async function loadMatch(db: Db, id: string): Promise<LoadedMatch | null> {
  const [match] = await db.select().from(matches).where(eq(matches.id, id)).limit(1);
  if (!match) return null;
  const players = await db
    .select({ id: users.id, username: users.username, bot: users.botDifficulty })
    .from(users)
    .where(eq(users.id, match.whiteId))
    .union(
      db
        .select({ id: users.id, username: users.username, bot: users.botDifficulty })
        .from(users)
        .where(eq(users.id, match.blackId)),
    );
  const find = (uid: string) => players.find((p) => p.id === uid)!;
  const events = await loadEvents(db, id);
  return { match, white: find(match.whiteId), black: find(match.blackId), events };
}

export function loadEvents(db: Db, matchId: string): Promise<EventRow[]> {
  return db
    .select()
    .from(matchEvents)
    .where(eq(matchEvents.matchId, matchId))
    .orderBy(asc(matchEvents.seq));
}
