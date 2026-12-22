import { and, eq, inArray } from 'drizzle-orm';
import type { FastifyBaseLogger } from 'fastify';
import { ENGINE_VERSION, type AnalysisLevel, type GameCommand } from '@chess/engine';
import type { AnalysisProgress, Notification } from '@chess/shared';
import type { Db } from '../db/client.js';
import { analyses } from '../db/schema.js';
import { gameOptionsOf } from '../match/manager.js';
import { loadMatch } from '../match/store.js';
import { AnalysisCancelled, type AnalysisRunner, type RunningAnalysis } from './runner.js';

export interface AnalysisQueueDeps {
  readonly db: Db;
  readonly now: () => number;
  readonly runner: AnalysisRunner;
  readonly log: FastifyBaseLogger;
  /** Sends progress to both players of the match. */
  readonly progress: (players: readonly string[], p: AnalysisProgress) => void;
  readonly notify: (userId: string, n: Notification) => void;
}

/**
 * PLAN-M7 F-11: analyses run one at a time, first come first served, so they never take more
 * than one core from the matches being played. Rows in `analyses` are the queue's truth; the
 * order and the running job live here (rebuilt from the rows at start).
 */
export class AnalysisQueue {
  private readonly waiting: string[] = [];
  /** The job in progress; `job` is null while its match is being loaded. */
  private running: { id: string; job: RunningAnalysis | null; cancelled: boolean } | null = null;
  private readonly progressOf = new Map<string, { done: number; total: number }>();
  private closed = false;
  private chain: Promise<void> = Promise.resolve();

  constructor(private readonly deps: AnalysisQueueDeps) {}

  /** Moves analysed so far for a running job. */
  progress(id: string): { done: number; total: number } | null {
    return this.progressOf.get(id) ?? null;
  }

  /** Queues the analysis row `id` (already stored as `queued`). */
  add(id: string): void {
    if (this.closed || this.waiting.includes(id) || this.running?.id === id) return;
    this.waiting.push(id);
    this.pump();
  }

  /** Basic analysis of a match that just ended (once per match). */
  async addBasic(matchId: string): Promise<void> {
    const [row] = await this.deps.db
      .insert(analyses)
      .values({
        matchId,
        level: 'basic',
        engineVersion: ENGINE_VERSION,
        createdAt: new Date(this.deps.now()),
      })
      .onConflictDoNothing()
      .returning({ id: analyses.id });
    if (row) this.add(row.id);
  }

  /** Stops a queued or running job; true if it was waiting or running. */
  cancel(id: string): boolean {
    const i = this.waiting.indexOf(id);
    if (i >= 0) {
      this.waiting.splice(i, 1);
      return true;
    }
    if (this.running?.id === id) {
      this.running.cancelled = true;
      this.running.job?.cancel();
      return true;
    }
    return false;
  }

  /** Re-queues the rows left queued or running by a previous server process. */
  async recover(): Promise<number> {
    const rows = await this.deps.db
      .select({ id: analyses.id })
      .from(analyses)
      .where(inArray(analyses.status, ['queued', 'running']))
      .orderBy(analyses.createdAt);
    for (const r of rows) this.add(r.id);
    return rows.length;
  }

  /** Stops the running job; waits for the queue's bookkeeping to finish. */
  async close(): Promise<void> {
    this.closed = true;
    this.waiting.length = 0;
    if (this.running) {
      this.running.cancelled = true;
      this.running.job?.cancel();
    }
    await this.chain;
  }

  private pump(): void {
    if (this.running || this.closed) return;
    const id = this.waiting.shift();
    if (!id) return;
    // Marked as running at once so a second pump does not start another job.
    this.running = { id, job: null, cancelled: false };
    this.chain = this.chain
      .then(() => this.runOne(id))
      .catch((err: unknown) => {
        this.deps.log.error({ err }, 'analysis failed');
      });
  }

  private async runOne(id: string): Promise<void> {
    const db = this.deps.db;
    try {
      const [row] = await db.select().from(analyses).where(eq(analyses.id, id));
      if (!row || (row.status !== 'queued' && row.status !== 'running')) return;
      const loaded = await loadMatch(db, row.matchId);
      if (!loaded) return;
      const players = [loaded.match.whiteId, loaded.match.blackId];
      const commands = loaded.events
        .filter((e) => e.type === 'cmd')
        .map((e) => (e.payload as { command: GameCommand }).command);
      await db.update(analyses).set({ status: 'running' }).where(eq(analyses.id, id));
      const level = row.level as AnalysisLevel;
      const job = this.deps.runner(
        { options: gameOptionsOf(loaded.match), commands, level },
        (done, total) => {
          this.progressOf.set(id, { done, total });
          this.deps.progress(players, { matchId: row.matchId, level, done, total });
        },
      );
      // A cancel that arrived while the match was loading applies to the real job.
      const current = this.running!;
      current.job = job;
      if (current.cancelled) job.cancel();
      try {
        const result = await job.result;
        const [done] = await db
          .update(analyses)
          .set({
            status: 'done',
            result,
            engineVersion: ENGINE_VERSION,
            finishedAt: new Date(this.deps.now()),
          })
          .where(and(eq(analyses.id, id), eq(analyses.status, 'running')))
          .returning();
        if (done?.requestedBy && level !== 'basic') {
          this.deps.notify(done.requestedBy, {
            type: 'analysis_done',
            matchId: row.matchId,
            level,
          });
        }
      } catch (err) {
        const cancelled = err instanceof AnalysisCancelled;
        if (!cancelled) this.deps.log.error({ err, id }, 'analysis job failed');
        // On shutdown the row stays "running" and is picked up again at the next start.
        if (!(cancelled && this.closed)) {
          await db
            .update(analyses)
            .set({
              status: cancelled ? 'cancelled' : 'failed',
              finishedAt: new Date(this.deps.now()),
            })
            .where(and(eq(analyses.id, id), eq(analyses.status, 'running')));
        }
      }
    } finally {
      this.progressOf.delete(id);
      this.running = null;
      this.pump();
    }
  }
}
