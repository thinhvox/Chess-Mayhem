import { randomInt } from 'node:crypto';
import { and, eq, ne, or } from 'drizzle-orm';
import { ENGINE_VERSION } from '@chess/engine';
import { TIME_PRESETS, type QueueJoinPayload } from '@chess/shared';
import type { AppContext, SessionUser } from '../context.js';
import { blocks, matches } from '../db/schema.js';
import { HttpError } from '../http/errors.js';
import { newLawConfig } from '../match/manager.js';
import { blockedBetween } from '../social/graph.js';
import type { QueueEntry } from './queue.js';

const keyOf = (p: QueueJoinPayload): string => `${p.preset}:${p.laws ? 'laws' : 'plain'}`;

/** Builds the queue entry of a user; refuses one with an unfinished match against a person. */
export async function queueEntry(
  ctx: AppContext,
  user: SessionUser,
  socketId: string,
  payload: QueueJoinPayload,
): Promise<QueueEntry> {
  ctx.checkCanStartMatch();
  const db = ctx.database.db;
  const mine = or(eq(matches.whiteId, user.id), eq(matches.blackId, user.id));
  const rows = await db
    .select({ status: matches.status, result: matches.result, whiteId: matches.whiteId })
    .from(matches)
    .where(and(mine, ne(matches.mode, 'ai'), ne(matches.status, 'cancelled')));
  if (rows.some((r) => r.status === 'active')) throw new HttpError(409, 'ALREADY_IN_MATCH');
  let points = 0;
  for (const r of rows) {
    if (r.result === '1/2-1/2') points += 0.5;
    else if ((r.result === '1-0') === (r.whiteId === user.id)) points += 1;
  }
  const relations = await db
    .select({ a: blocks.blockerId, b: blocks.blockedId })
    .from(blocks)
    .where(or(eq(blocks.blockerId, user.id), eq(blocks.blockedId, user.id)));
  return {
    userId: user.id,
    socketId,
    key: keyOf(payload),
    joinedAt: ctx.now(),
    games: rows.length,
    score: rows.length === 0 ? 0.5 : points / rows.length,
    blocked: new Set(relations.map((r) => (r.a === user.id ? r.b : r.a))),
  };
}

/** Creates the match of a pair (colours at random); null if a block appeared meanwhile. */
export async function createQueueMatch(
  ctx: AppContext,
  a: QueueEntry,
  b: QueueEntry,
): Promise<string | null> {
  const db = ctx.database.db;
  if (await blockedBetween(db, a.userId, b.userId)) return null;
  const [preset, laws] = a.key.split(':');
  const tc = TIME_PRESETS[Number(preset)]!;
  const aWhite = randomInt(2) === 0;
  const [match] = await db
    .insert(matches)
    .values({
      mode: 'random',
      whiteId: aWhite ? a.userId : b.userId,
      blackId: aWhite ? b.userId : a.userId,
      timeControl: { initialMs: tc.initialMs, incrementMs: tc.incrementMs },
      engineVersion: ENGINE_VERSION,
      lawConfig: laws === 'laws' ? newLawConfig(ctx.settings().disabledLaws) : null,
      // Secret until the match ends (D-014).
      rngSeed: randomInt(0, 2 ** 32),
      privacy: 'public',
      createdAt: new Date(ctx.now()),
    })
    .returning({ id: matches.id });
  // Start the match's timers now (first-move limit, D-018).
  await ctx.matches.get(match!.id);
  return match!.id;
}
