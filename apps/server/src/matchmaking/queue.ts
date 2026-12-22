import { randomInt } from 'node:crypto';
import { MATCHMAKING } from '@chess/shared';
import type { Cancel, Scheduler } from '../match/scheduler.js';

/** One person waiting (PLAN-M6 E-03). Each user is in at most one queue. */
export interface QueueEntry {
  readonly userId: string;
  readonly socketId: string;
  /** Time control preset index + laws: only equal keys are matched. */
  readonly key: string;
  readonly joinedAt: number;
  /** Finished matches against people (cancelled ones never count). */
  readonly games: number;
  /** (wins + draws / 2) / games; 0.5 without games. */
  readonly score: number;
  /** Users this one blocked or was blocked by, read when joining. */
  readonly blocked: ReadonlySet<string>;
}

export function distance(a: QueueEntry, b: QueueEntry): number {
  return (
    Math.abs(Math.log2(1 + a.games) - Math.log2(1 + b.games)) + 2 * Math.abs(a.score - b.score)
  );
}

/** How far an opponent may be for someone who has waited `waitedMs`. */
export function threshold(waitedMs: number): number {
  if (waitedMs >= MATCHMAKING.anyoneAfterMs) return Infinity;
  return (
    MATCHMAKING.baseThreshold +
    MATCHMAKING.thresholdStep * Math.floor(waitedMs / MATCHMAKING.stepMs)
  );
}

/**
 * Pairs people, oldest first: each picks at random among the not yet paired people with the same
 * key, no block between them, and close enough for the one of the two who waited longer.
 */
export function pairUp(
  entries: readonly QueueEntry[],
  now: number,
  random: (n: number) => number = randomInt,
): [QueueEntry, QueueEntry][] {
  const waiting = [...entries].sort((x, y) => x.joinedAt - y.joinedAt);
  const taken = new Set<string>();
  const pairs: [QueueEntry, QueueEntry][] = [];
  for (const a of waiting) {
    if (taken.has(a.userId)) continue;
    const limit = threshold(now - a.joinedAt);
    const candidates = waiting.filter(
      (b) =>
        b.userId !== a.userId &&
        !taken.has(b.userId) &&
        b.key === a.key &&
        !a.blocked.has(b.userId) &&
        !b.blocked.has(a.userId) &&
        distance(a, b) <= limit,
    );
    if (candidates.length === 0) continue;
    const b = candidates[random(candidates.length)]!;
    taken.add(a.userId).add(b.userId);
    pairs.push([a, b]);
  }
  return pairs;
}

export interface MatchmakerDeps {
  readonly scheduler: Scheduler;
  /** Creates the match of a pair; null if it must not happen after all (e.g. a new block). */
  createMatch(a: QueueEntry, b: QueueEntry): Promise<string | null>;
  /** Tells a waiting socket its match exists. */
  matched(socketId: string, matchId: string): void;
  onError(err: unknown): void;
  /** While true nobody is paired (maintenance, PLAN-M7 F-07); people keep waiting. */
  paused?: () => boolean;
  random?: (n: number) => number;
}

/**
 * In-memory queue of one server process (E-03). Work runs one step at a time, so nobody is
 * paired twice. A restart empties it; clients join again when they reconnect.
 */
export class Matchmaker {
  private readonly entries = new Map<string, QueueEntry>();
  private chain: Promise<void> = Promise.resolve();
  private timer: Cancel | null = null;
  private closed = false;

  constructor(private readonly deps: MatchmakerDeps) {}

  private run(fn: () => Promise<void> | void): Promise<void> {
    const next = this.chain.then(fn).catch((err: unknown) => this.deps.onError(err));
    this.chain = next;
    return next;
  }

  /** Adds (or replaces) the user's entry and tries to pair at once. */
  join(entry: QueueEntry): Promise<void> {
    return this.run(async () => {
      if (this.closed) return;
      this.entries.set(entry.userId, entry);
      await this.pairNow();
    });
  }

  /** Removes the user; with `socketId`, only if that socket is the one waiting. */
  leave(userId: string, socketId?: string): Promise<void> {
    return this.run(() => {
      const e = this.entries.get(userId);
      if (e && (socketId === undefined || e.socketId === socketId)) this.entries.delete(userId);
      this.schedule();
    });
  }

  has(userId: string): boolean {
    return this.entries.has(userId);
  }

  get size(): number {
    return this.entries.size;
  }

  private async pairNow(): Promise<void> {
    if (this.deps.paused?.()) {
      this.schedule();
      return;
    }
    const now = this.deps.scheduler.now();
    for (const [a, b] of pairUp([...this.entries.values()], now, this.deps.random)) {
      this.entries.delete(a.userId);
      this.entries.delete(b.userId);
      const matchId = await this.deps.createMatch(a, b);
      if (matchId === null) {
        // Blocked meanwhile: both wait on, never to be paired together.
        this.entries.set(a.userId, { ...a, blocked: new Set([...a.blocked, b.userId]) });
        this.entries.set(b.userId, { ...b, blocked: new Set([...b.blocked, a.userId]) });
        continue;
      }
      this.deps.matched(a.socketId, matchId);
      this.deps.matched(b.socketId, matchId);
    }
    this.schedule();
  }

  /** While anyone waits, look again every tick (thresholds widen with time). */
  private schedule(): void {
    this.timer?.();
    this.timer = null;
    if (this.closed || this.entries.size < 2) return;
    this.timer = this.deps.scheduler.at(this.deps.scheduler.now() + MATCHMAKING.tickMs, () => {
      this.timer = null;
      void this.run(() => this.pairNow());
    });
  }

  async close(): Promise<void> {
    this.closed = true;
    this.timer?.();
    this.timer = null;
    this.entries.clear();
    await this.chain;
  }
}
