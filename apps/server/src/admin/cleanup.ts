import { and, eq, inArray, isNotNull, isNull, lt, notInArray, or, type SQL } from 'drizzle-orm';
import type { AppContext } from '../context.js';
import { analyses, messages, reports } from '../db/schema.js';
import type { Cancel } from '../match/scheduler.js';
import { audit } from './audit.js';

export const CLEANUP_EVERY_MS = 60 * 60 * 1000;
const DAY_MS = 24 * 60 * 60 * 1000;

export interface CleanupCounts {
  readonly directMessages: number;
  readonly matchMessages: number;
  readonly analyses: number;
}

/**
 * PLAN-M7 F-12: deletes chat messages and analyses older than the Admin's retention settings
 * (0 days = keep forever). Messages to or from a player with an open report are kept as
 * evidence. Writes the counts to the audit log when something was deleted.
 */
export async function runCleanup(ctx: AppContext): Promise<CleanupCounts> {
  const db = ctx.database.db;
  const s = ctx.settings();
  const now = ctx.now();
  const reported = db
    .selectDistinct({ id: reports.targetId })
    .from(reports)
    .where(eq(reports.status, 'open'));
  const kept = (): SQL =>
    and(notInArray(messages.senderId, reported), notInArray(messages.recipientId, reported))!;

  const deleteMessages = async (days: number, direct: boolean): Promise<number> => {
    if (days <= 0) return 0;
    const gone = await db
      .delete(messages)
      .where(
        and(
          direct ? isNull(messages.matchId) : isNotNull(messages.matchId),
          lt(messages.createdAt, new Date(now - days * DAY_MS)),
          kept(),
        ),
      )
      .returning({ id: messages.id });
    return gone.length;
  };

  const directMessages = await deleteMessages(s.directChatRetentionDays, true);
  const matchMessages = await deleteMessages(s.matchChatRetentionDays, false);
  let analysesGone = 0;
  if (s.analysisRetentionDays > 0) {
    const cutoff = new Date(now - s.analysisRetentionDays * DAY_MS);
    const gone = await db
      .delete(analyses)
      .where(
        and(
          inArray(analyses.status, ['done', 'failed', 'cancelled']),
          or(
            lt(analyses.finishedAt, cutoff),
            and(isNull(analyses.finishedAt), lt(analyses.createdAt, cutoff)),
          ),
        ),
      )
      .returning({ id: analyses.id });
    analysesGone = gone.length;
  }
  const counts = { directMessages, matchMessages, analyses: analysesGone };
  if (directMessages + matchMessages + analysesGone > 0) {
    await audit(db, { actorId: null, action: 'cleanup', payload: { ...counts }, at: now });
  }
  return counts;
}

/** Runs the cleanup now and then every hour, on the server's scheduler. */
export function startCleanup(ctx: AppContext, onError: (err: unknown) => void): Cancel {
  let cancel: Cancel = () => undefined;
  let stopped = false;
  const loop = () => {
    if (stopped) return;
    runCleanup(ctx)
      .catch(onError)
      .finally(() => {
        if (!stopped) cancel = ctx.scheduler.at(ctx.scheduler.now() + CLEANUP_EVERY_MS, loop);
      });
  };
  loop();
  return () => {
    stopped = true;
    cancel();
  };
}
