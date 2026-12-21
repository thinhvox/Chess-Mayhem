import {
  applyCommand,
  gameSnapshot,
  replayGame,
  type Color,
  type Game,
  type GameCommand,
  type GameOptions,
} from '@chess/engine';
import type { Ack, ErrorCode, MatchNotice, MatchState } from '@chess/shared';
import type { FastifyBaseLogger } from 'fastify';
import type { Db } from '../db/client.js';
import type { Scheduler, Cancel } from './scheduler.js';
import { appendEvent, loadEvents, type EventRow, type MatchEnd } from './store.js';

export interface PlayerInfo {
  readonly id: string;
  readonly username: string;
}

/** A player's command, already validated by the gateway. */
export type PlayerCommand =
  | { readonly type: 'move'; readonly uci: string; readonly expectedVersion: number }
  | { readonly type: 'vote'; readonly lawId: string }
  | { readonly type: 'resign' }
  | { readonly type: 'draw_offer' }
  | { readonly type: 'draw_respond'; readonly accept: boolean };

export interface ActorDeps {
  readonly db: Db;
  readonly scheduler: Scheduler;
  readonly log: FastifyBaseLogger;
  /** Sends a state to every socket in the match's room. */
  readonly broadcast: (state: MatchState) => void;
}

export interface MatchInfo {
  readonly id: string;
  readonly white: PlayerInfo;
  readonly black: PlayerInfo;
  readonly options: GameOptions;
}

type Status = MatchState['status'];
type CancelReason = NonNullable<MatchState['cancelReason']>;

const ok: Ack = { ok: true };
const fail = (code: ErrorCode): Ack => ({ ok: false, error: { code } });

/** How many command results are remembered for idempotency (a whole game is far fewer). */
const MAX_REMEMBERED_ACTIONS = 5_000;

/**
 * One match in memory (ARCHITECTURE §6). Every command, timer and connection change runs through
 * one queue, so nothing can interleave. Every accepted change is written to `match_events`
 * before any client hears about it; on a write failure the actor rebuilds itself from the log.
 */
export class MatchActor {
  private game: Game;
  private seq = 0;
  /** Accepted game commands (players' and timers'); `expectedVersion` of a move. */
  private version = 0;
  private status: Status = 'active';
  private cancelReason: CancelReason | null = null;
  private readonly actions = new Map<string, Ack>();
  private readonly sockets: Record<Color, Set<string>> = { w: new Set(), b: new Set() };
  private queue: Promise<unknown> = Promise.resolve();
  private timer: Cancel | null = null;

  constructor(
    private readonly deps: ActorDeps,
    readonly info: MatchInfo,
    events: readonly EventRow[],
  ) {
    this.game = this.restore(events);
  }

  get id(): string {
    return this.info.id;
  }

  get isActive(): boolean {
    return this.status === 'active';
  }

  colorOf(userId: string): Color | null {
    if (userId === this.info.white.id) return 'w';
    if (userId === this.info.black.id) return 'b';
    return null;
  }

  /** Match time: the server clock (M3.4 adds the outage offset of P-01). */
  private now(): number {
    return this.deps.scheduler.now();
  }

  /** Runs `fn` after everything queued before it (the actor's single command queue). */
  run<T>(fn: () => Promise<T> | T): Promise<T> {
    const next = this.queue.then(fn, fn);
    this.queue = next.catch(() => undefined);
    return next;
  }

  /** Rebuilds the game and counters from the log (PLAN-M3 P-02). */
  private restore(events: readonly EventRow[]): Game {
    const commands: GameCommand[] = [];
    this.actions.clear();
    for (const e of events) {
      if (e.type === 'cmd') commands.push((e.payload as { command: GameCommand }).command);
      if (e.clientActionId) this.actions.set(e.clientActionId, ok);
      if (e.type === 'cancelled') {
        this.status = 'cancelled';
        this.cancelReason = (e.payload as { reason: CancelReason }).reason;
      }
    }
    const game = replayGame(this.info.options, commands);
    this.seq = events.at(-1)?.seq ?? 0;
    this.version = commands.length;
    if (game.isOver) {
      this.status = game.result === '*' ? 'cancelled' : 'finished';
      if (game.result === '*') this.cancelReason = 'aborted';
    }
    return game;
  }

  /** Starts the timers of a match just created or loaded. */
  start(): void {
    void this.run(() => this.tick());
  }

  stop(): void {
    this.timer?.();
    this.timer = null;
  }

  /** The full state, for a socket that joins or asks to resynchronise. */
  fullState(): Promise<MatchState> {
    return this.run(() => this.state(0, []));
  }

  private state(movesFrom: number, notices: readonly MatchNotice[]): MatchState {
    const now = this.now();
    const snapshot = gameSnapshot(this.game, now);
    const player = (p: PlayerInfo, c: Color) => ({ ...p, connected: this.sockets[c].size > 0 });
    return {
      matchId: this.id,
      seq: this.seq,
      version: this.version,
      serverNow: now,
      players: { w: player(this.info.white, 'w'), b: player(this.info.black, 'b') },
      status: this.status,
      cancelReason: this.cancelReason,
      recovery: null,
      movesFrom,
      game: { ...snapshot, moves: snapshot.moves.slice(movesFrom) },
      notices,
    };
  }

  /** A socket of a player joined the match room. Returns false for non-players. */
  connect(userId: string, socketId: string): Promise<boolean> {
    return this.run(() => {
      const color = this.colorOf(userId);
      if (!color) return false;
      this.sockets[color].add(socketId);
      return true;
    });
  }

  disconnect(socketId: string): Promise<void> {
    return this.run(() => {
      this.sockets.w.delete(socketId);
      this.sockets.b.delete(socketId);
    });
  }

  /**
   * Handles one player command. A repeated `clientActionId` returns the first answer without
   * doing anything again (idempotency).
   */
  command(userId: string, clientActionId: string, cmd: PlayerCommand): Promise<Ack> {
    return this.run(async () => {
      const color = this.colorOf(userId);
      if (!color) return fail('NOT_A_PLAYER');
      const seen = this.actions.get(clientActionId);
      if (seen) return seen;
      const ack = await this.process(color, userId, clientActionId, cmd);
      if (this.actions.size >= MAX_REMEMBERED_ACTIONS) {
        this.actions.delete(this.actions.keys().next().value!);
      }
      this.actions.set(clientActionId, ack);
      return ack;
    });
  }

  private async process(
    color: Color,
    userId: string,
    clientActionId: string,
    cmd: PlayerCommand,
  ): Promise<Ack> {
    const at = this.now();
    // Whatever time alone decided (flag, vote deadline…) is logged first, as its own command.
    await this.tick(at);
    if (this.status !== 'active') return fail('MATCH_NOT_ACTIVE');
    let command: GameCommand;
    const notices: MatchNotice[] = [];
    switch (cmd.type) {
      case 'move':
        if (this.game.turn !== color) return fail('NOT_YOUR_TURN');
        if (cmd.expectedVersion !== this.version) return fail('STALE_VERSION');
        command = { type: 'move', uci: cmd.uci, at };
        break;
      case 'vote':
        command = { type: 'vote', color, lawId: cmd.lawId, at };
        break;
      case 'resign':
        command = { type: 'resign', color, at };
        break;
      case 'draw_offer':
        command = { type: 'draw_offer', color, at };
        break;
      case 'draw_respond':
        command = { type: cmd.accept ? 'draw_accept' : 'draw_decline', color, at };
        if (!cmd.accept) notices.push({ type: 'draw_declined', by: color });
        break;
    }
    const before = this.marks();
    const result = applyCommand(this.game, command);
    if (!result.ok) return fail(result.error);
    await this.commit(command, userId, clientActionId, before, notices);
    return ok;
  }

  private marks() {
    return {
      moves: this.game.history.length,
      lawEvents: this.game.lawEvents.length,
      over: this.game.isOver,
    };
  }

  /** Applies what time alone decides, if a deadline has passed, and reschedules the timer. */
  private async tick(at = this.now()): Promise<void> {
    if (this.status === 'active' && !this.game.isOver) {
      const deadline = this.game.nextDeadline();
      if (deadline !== null && at >= deadline) {
        const before = this.marks();
        const command: GameCommand = { type: 'tick', at };
        applyCommand(this.game, command);
        if (this.game.isOver !== before.over || this.game.lawEvents.length !== before.lawEvents) {
          await this.commit(command, null, null, before, []);
        }
      }
    }
    this.schedule();
  }

  private schedule(): void {
    this.stop();
    if (this.status !== 'active') return;
    const deadline = this.game.nextDeadline();
    if (deadline === null) return;
    this.timer = this.deps.scheduler.at(deadline, () => {
      this.run(() => this.tick()).catch((err: unknown) =>
        this.deps.log.error({ err, matchId: this.id }, 'match timer failed'),
      );
    });
  }

  private endOf(): MatchEnd | undefined {
    if (!this.game.isOver) return undefined;
    const result = this.game.result!;
    return {
      status: result === '*' ? 'cancelled' : 'finished',
      result: result === '*' ? null : result,
      endReason: this.game.endReason!,
      endedAt: new Date(this.deps.scheduler.now()),
    };
  }

  /** Logs an accepted command, then updates counters and tells the players. */
  private async commit(
    command: GameCommand,
    actorId: string | null,
    clientActionId: string | null,
    before: ReturnType<MatchActor['marks']>,
    notices: MatchNotice[],
  ): Promise<void> {
    const lawEvents = this.game.lawEvents.slice(before.lawEvents);
    const end = !before.over ? this.endOf() : undefined;
    const seq = this.seq + 1;
    try {
      await appendEvent(
        this.deps.db,
        {
          matchId: this.id,
          seq,
          type: 'cmd',
          payload: {
            command,
            ...(lawEvents.length > 0 && { lawEvents }),
            ...(end && { result: end.result, endReason: end.endReason }),
          },
          actorId,
          clientActionId,
          serverTime: new Date(this.deps.scheduler.now()),
        },
        end,
      );
    } catch (err) {
      // The game already applied the command but the log does not have it: rebuild from the log.
      this.game = this.restore(await loadEvents(this.deps.db, this.id));
      throw err;
    }
    this.seq = seq;
    this.version++;
    if (end) {
      this.status = end.status;
      if (end.status === 'cancelled') this.cancelReason = 'aborted';
    }
    const all: MatchNotice[] = [
      ...lawEvents.map((event) => ({ type: 'law' as const, event })),
      ...notices,
    ];
    this.deps.broadcast(this.state(before.moves, all));
  }
}
