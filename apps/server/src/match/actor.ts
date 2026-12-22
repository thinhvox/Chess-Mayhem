import {
  LEVELS,
  applyCommand,
  gameSnapshot,
  replayGame,
  type AiLevel,
  type Color,
  type Game,
  type GameCommand,
  type GameOptions,
} from '@chess/engine';
import {
  ABANDON_TIMEOUT_MS,
  RECOVERY_ANSWER_MS,
  RECOVERY_ASK_AFTER_MS,
  type Ack,
  type ErrorCode,
  type MatchNotice,
  type MatchState,
} from '@chess/shared';
import type { FastifyBaseLogger } from 'fastify';
import type { AiAnswer, AiRequest, AiService } from '../ai/service.js';
import type { Db } from '../db/client.js';
import type { Cancel, Scheduler } from './scheduler.js';
import { appendEvent, loadEvents, type EventRow, type MatchEnd } from './store.js';

export interface PlayerInfo {
  readonly id: string;
  readonly username: string;
  /** Computer opponent level (PLAN-M4), null for a person. */
  readonly bot: AiLevel | null;
}

/** A player's command, already validated by the gateway. */
export type PlayerCommand =
  | { readonly type: 'move'; readonly uci: string; readonly expectedVersion: number }
  | { readonly type: 'vote'; readonly lawId: string }
  | { readonly type: 'resign' }
  | { readonly type: 'draw_offer' }
  | { readonly type: 'draw_respond'; readonly accept: boolean }
  | { readonly type: 'recovery_choice'; readonly continue: boolean };

export interface ActorDeps {
  readonly db: Db;
  readonly scheduler: Scheduler;
  readonly log: FastifyBaseLogger;
  /** Sends a state to every socket in the match's room. */
  readonly broadcast: (state: MatchState) => void;
  /** Tells one socket that another device of the same player took control (ARCHITECTURE §6). */
  readonly controlLost: (socketId: string, matchId: string) => void;
  /** Called some time after the match ended, so the manager can drop it from memory. */
  readonly evict: (matchId: string) => void;
  /** Thinks for the computer opponents (PLAN-M4 A-03); null = no AI available. */
  readonly ai: AiService | null;
  /** A match just finished (not cancelled): starts its Basic analysis (PLAN-M7 F-11). */
  readonly finished?: (matchId: string) => void;
}

export interface MatchInfo {
  readonly id: string;
  readonly white: PlayerInfo;
  readonly black: PlayerInfo;
  readonly options: GameOptions;
}

/** A socket joining a match: put it in the broadcast room and send it a state, in order. */
export interface Joiner {
  readonly socketId: string;
  join(): void;
  send(state: MatchState): void;
}

type Status = MatchState['status'];
type CancelReason = NonNullable<MatchState['cancelReason']>;

/** P-01: an outage long enough that both players are asked whether to continue. */
interface Recovery {
  readonly downMs: number;
  /** Server (wall) time the question was asked and its deadline. */
  readonly startedAt: number;
  readonly deadline: number;
  readonly choices: Partial<Record<Color, boolean>>;
}

const ok: Ack = { ok: true };
const fail = (code: ErrorCode): Ack => ({ ok: false, error: { code } });
const other = (c: Color): Color => (c === 'w' ? 'b' : 'w');

/** How many command results are remembered for idempotency (a whole game is far fewer). */
const MAX_REMEMBERED_ACTIONS = 5_000;
/** After an AI failure (worker crash), try again after this long, a few times. */
const BOT_RETRY_MS = 1_000;
const BOT_MAX_FAILURES = 3;
/** A finished match stays in memory this long (late reconnects), then is reloaded on demand. */
export const EVICT_AFTER_MS = 5 * 60_000;

/**
 * One match in memory (ARCHITECTURE §6). Every command, timer and connection change runs through
 * one queue, so nothing can interleave. Every accepted change is written to `match_events`
 * before any client hears about it; on a write failure the actor rebuilds itself from the log.
 *
 * Time: the engine runs on *match time* = server time − `offset`, where `offset` adds up every
 * server outage and every recovery pause (P-01), so those never cost a player clock time.
 */
export class MatchActor {
  private game!: Game;
  private seq = 0;
  /** Accepted game commands (players' and timers'); `expectedVersion` of a move. */
  private version = 0;
  private status: Status = 'active';
  private cancelReason: CancelReason | null = null;
  private offset = 0;
  private recovery: Recovery | null = null;
  private lastOutage: { downMs: number; at: number } | null = null;
  /** Wall time an unanswered recovery question was asked (set by restore, for P-01 pauses). */
  private openAskStartedAt: number | null = null;
  private readonly actions = new Map<string, Ack>();
  private readonly sockets: Record<Color, Set<string>> = { w: new Set(), b: new Set() };
  /** The socket allowed to command for each side: the device that joined last. */
  private readonly controller: Record<Color, string | null> = { w: null, b: null };
  private queue: Promise<unknown> = Promise.resolve();
  private gameTimer: Cancel | null = null;
  private abandonTimer: Cancel | null = null;
  private recoveryTimer: Cancel | null = null;
  private evictTimer: Cancel | null = null;
  /** Game commands in order (the AI worker rebuilds the game from them). */
  private commands: GameCommand[] = [];
  private botThinking = false;
  private botFailures = 0;
  private botRetryTimer: Cancel | null = null;

  constructor(
    private readonly deps: ActorDeps,
    readonly info: MatchInfo,
    events: readonly EventRow[],
  ) {
    this.restore(events);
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

  private wall(): number {
    return this.deps.scheduler.now();
  }

  /** Match time (see the class comment). */
  private now(): number {
    return this.wall() - this.offset;
  }

  /** Runs `fn` after everything queued before it (the actor's single command queue). */
  run<T>(fn: () => Promise<T> | T): Promise<T> {
    const next = this.queue.then(fn, fn);
    this.queue = next.catch(() => undefined);
    return next;
  }

  /** Rebuilds the game, counters and pauses from the log (PLAN-M3 P-02). */
  private restore(events: readonly EventRow[]): void {
    const commands: GameCommand[] = [];
    this.actions.clear();
    this.offset = 0;
    this.status = 'active';
    this.cancelReason = null;
    this.openAskStartedAt = null;
    for (const e of events) {
      const p = e.payload as Record<string, unknown>;
      if (e.clientActionId) this.actions.set(e.clientActionId, ok);
      switch (e.type) {
        case 'cmd':
          commands.push(p.command as GameCommand);
          break;
        case 'recovered':
          this.offset += (p.downMs as number) + ((p.interruptedPauseMs as number) ?? 0);
          this.lastOutage = {
            downMs: p.downMs as number,
            at: e.serverTime.getTime() - this.offset,
          };
          this.openAskStartedAt = p.ask ? e.serverTime.getTime() : null;
          break;
        case 'recovery_resolved':
          this.offset += p.pausedMs as number;
          this.openAskStartedAt = null;
          break;
        case 'cancelled':
          this.status = 'cancelled';
          this.cancelReason = p.reason as CancelReason;
          this.openAskStartedAt = null;
          break;
      }
    }
    this.game = replayGame(this.info.options, commands);
    this.commands = commands;
    this.seq = events.at(-1)?.seq ?? 0;
    this.version = commands.length;
    if (this.game.isOver) {
      this.status = this.game.result === '*' ? 'cancelled' : 'finished';
      if (this.game.result === '*') this.cancelReason = 'aborted';
    }
  }

  /** Starts the timers of a match just created or loaded. */
  start(): Promise<void> {
    return this.run(async () => {
      await this.tick();
      if (this.status !== 'active') this.scheduleEviction();
      this.requestBot();
    });
  }

  /**
   * Called once when the server starts again after an outage of `downMs` (P-01): the outage is
   * not charged to anyone; a long one asks both players whether to continue. `heartbeatAt` is
   * the last moment the old server was known alive.
   */
  recover(downMs: number, heartbeatAt: number): Promise<void> {
    return this.run(async () => {
      if (this.status !== 'active') return;
      const interruptedPauseMs =
        this.openAskStartedAt !== null ? Math.max(0, heartbeatAt - this.openAskStartedAt) : 0;
      const ask = downMs > RECOVERY_ASK_AFTER_MS || this.openAskStartedAt !== null;
      await this.log('recovered', { downMs, ask, interruptedPauseMs }, null, null);
      this.offset += downMs + interruptedPauseMs;
      this.lastOutage = { downMs, at: this.now() };
      if (ask) {
        const at = this.wall();
        this.recovery = { downMs, startedAt: at, deadline: at + RECOVERY_ANSWER_MS, choices: {} };
        this.recoveryTimer = this.deps.scheduler.at(at + RECOVERY_ANSWER_MS, () => {
          void this.run(() => (this.recovery ? this.cancel('recovery_declined') : undefined));
        });
      }
      this.broadcast(this.game.history.length, [{ type: 'recovered', downMs }]);
      this.watchAbandonment();
      this.requestBot();
    });
  }

  stop(): void {
    for (const cancel of [
      this.gameTimer,
      this.abandonTimer,
      this.recoveryTimer,
      this.evictTimer,
      this.botRetryTimer,
    ]) {
      cancel?.();
    }
    this.gameTimer = this.abandonTimer = this.recoveryTimer = this.evictTimer = null;
    this.botRetryTimer = null;
  }

  private state(movesFrom: number, notices: readonly MatchNotice[]): MatchState {
    const now = this.now();
    const snapshot = gameSnapshot(this.game, now);
    // A computer opponent is always there (PLAN-M4 A-06).
    const player = (p: PlayerInfo, c: Color) => ({
      ...p,
      connected: p.bot !== null || this.sockets[c].size > 0,
    });
    return {
      matchId: this.id,
      seq: this.seq,
      version: this.version,
      serverNow: now,
      players: { w: player(this.info.white, 'w'), b: player(this.info.black, 'b') },
      status: this.status,
      cancelReason: this.cancelReason,
      recovery: this.recovery && {
        downMs: this.recovery.downMs,
        deadline: this.recovery.deadline - this.offset,
        choices: { ...this.recovery.choices },
      },
      lastOutage: this.lastOutage,
      movesFrom,
      game: { ...snapshot, moves: snapshot.moves.slice(movesFrom) },
      notices,
    };
  }

  private broadcast(movesFrom: number, notices: readonly MatchNotice[]): void {
    this.deps.broadcast(this.state(movesFrom, notices));
  }

  /**
   * A socket of a player joins: it becomes that side's controlling device (the previous one is
   * told it lost control), joins the room and receives the full state. False for non-players.
   */
  connect(userId: string, joiner: Joiner): Promise<boolean> {
    return this.run(async () => {
      const color = this.colorOf(userId);
      if (!color) return false;
      const previous = this.controller[color];
      const wasAway = this.sockets[color].size === 0;
      this.sockets[color].add(joiner.socketId);
      this.controller[color] = joiner.socketId;
      if (previous && previous !== joiner.socketId) this.deps.controlLost(previous, this.id);
      this.abandonTimer?.();
      this.abandonTimer = null;
      if (wasAway && this.status === 'active') {
        await this.log('presence', { color, connected: true }, userId, null);
        this.broadcast(this.game.history.length, [{ type: 'presence', color, connected: true }]);
      }
      joiner.join();
      joiner.send(this.state(0, []));
      return true;
    });
  }

  /** Sends the full state to one socket (resynchronisation). */
  sync(send: (state: MatchState) => void): Promise<void> {
    return this.run(() => send(this.state(0, [])));
  }

  disconnect(socketId: string): Promise<void> {
    return this.run(async () => {
      for (const color of ['w', 'b'] as const) {
        if (!this.sockets[color].delete(socketId)) continue;
        if (this.controller[color] === socketId) {
          this.controller[color] = [...this.sockets[color]].at(-1) ?? null;
        }
        if (this.sockets[color].size === 0 && this.status === 'active' && !this.player(color).bot) {
          const userId = color === 'w' ? this.info.white.id : this.info.black.id;
          await this.log('presence', { color, connected: false }, userId, null);
          this.broadcast(this.game.history.length, [{ type: 'presence', color, connected: false }]);
        }
      }
      this.watchAbandonment();
    });
  }

  private player(color: Color): PlayerInfo {
    return color === 'w' ? this.info.white : this.info.black;
  }

  /** Q-08: both players away for ABANDON_TIMEOUT_MS → the match is cancelled. */
  private watchAbandonment(): void {
    const awayOf = (c: Color) => !this.player(c).bot && this.sockets[c].size === 0;
    const away = awayOf('w') && awayOf('b');
    if (!away || this.status !== 'active' || this.recovery || this.abandonTimer) return;
    this.abandonTimer = this.deps.scheduler.at(this.wall() + ABANDON_TIMEOUT_MS, () => {
      this.abandonTimer = null;
      void this.run(async () => {
        if (awayOf('w') && awayOf('b') && this.status === 'active') {
          await this.cancel('abandoned');
        }
      });
    });
  }

  /**
   * Handles one player command from one socket. A repeated `clientActionId` returns the first
   * answer without doing anything again (idempotency).
   */
  command(
    userId: string,
    socketId: string,
    clientActionId: string,
    cmd: PlayerCommand,
  ): Promise<Ack> {
    return this.run(async () => {
      const color = this.colorOf(userId);
      if (!color) return fail('NOT_A_PLAYER');
      const seen = this.actions.get(clientActionId);
      if (seen) return seen;
      if (this.controller[color] !== socketId) return fail('CONTROL_LOST');
      const ack =
        cmd.type === 'recovery_choice'
          ? await this.recoveryChoice(color, userId, clientActionId, cmd.continue)
          : await this.process(color, userId, clientActionId, cmd);
      if (this.actions.size >= MAX_REMEMBERED_ACTIONS) {
        this.actions.delete(this.actions.keys().next().value!);
      }
      this.actions.set(clientActionId, ack);
      return ack;
    });
  }

  private async recoveryChoice(
    color: Color,
    userId: string,
    clientActionId: string,
    choice: boolean,
  ): Promise<Ack> {
    const recovery = this.recovery;
    if (!recovery || this.status !== 'active') return fail('RECOVERY_NOT_PENDING');
    if (recovery.choices[color] !== undefined) return fail('RECOVERY_NOT_PENDING');
    recovery.choices[color] = choice;
    await this.log('recovery_choice', { color, continue: choice }, userId, clientActionId);
    if (!choice) {
      await this.cancel('recovery_declined');
    } else if (recovery.choices[other(color)] === true) {
      const pausedMs = this.wall() - recovery.startedAt;
      await this.log('recovery_resolved', { pausedMs }, null, null);
      this.offset += pausedMs;
      this.recovery = null;
      this.recoveryTimer?.();
      this.recoveryTimer = null;
      this.broadcast(this.game.history.length, []);
      await this.tick();
      this.watchAbandonment();
    } else {
      this.broadcast(this.game.history.length, []);
    }
    this.requestBot();
    return ok;
  }

  private async process(
    color: Color,
    userId: string,
    clientActionId: string,
    cmd: Exclude<PlayerCommand, { type: 'recovery_choice' }>,
  ): Promise<Ack> {
    if (this.status === 'active' && this.recovery) return fail('RECOVERY_PENDING');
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
    if (this.status === 'active' && !this.recovery && !this.game.isOver) {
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
    this.scheduleGameTimer();
  }

  private scheduleGameTimer(): void {
    this.gameTimer?.();
    this.gameTimer = null;
    if (this.status !== 'active' || this.recovery) return;
    const deadline = this.game.nextDeadline();
    if (deadline === null) return;
    this.gameTimer = this.deps.scheduler.at(deadline + this.offset, () => {
      this.run(() => this.tick()).catch((err: unknown) =>
        this.deps.log.error({ err, matchId: this.id }, 'match timer failed'),
      );
    });
  }

  private scheduleEviction(): void {
    this.evictTimer?.();
    this.evictTimer = this.deps.scheduler.at(this.wall() + EVICT_AFTER_MS, () =>
      this.deps.evict(this.id),
    );
  }

  /** The match ends without a result (no statistics). */
  private async cancel(reason: CancelReason): Promise<void> {
    if (this.status !== 'active') return;
    await this.log('cancelled', { reason }, null, null, {
      status: 'cancelled',
      result: null,
      endReason: reason,
      endedAt: new Date(this.wall()),
    });
    this.status = 'cancelled';
    this.cancelReason = reason;
    this.recovery = null;
    this.stop();
    this.broadcast(this.game.history.length, []);
    this.scheduleEviction();
  }

  /** Appends a non-game event (presence, recovery, cancellation) to the log. */
  private async log(
    type: string,
    payload: Record<string, unknown>,
    actorId: string | null,
    clientActionId: string | null,
    end?: MatchEnd,
  ): Promise<void> {
    const seq = this.seq + 1;
    await appendEvent(
      this.deps.db,
      {
        matchId: this.id,
        seq,
        type,
        payload,
        actorId,
        clientActionId,
        serverTime: new Date(this.wall()),
      },
      end,
    );
    this.seq = seq;
    if (end?.status === 'finished') this.deps.finished?.(this.id);
  }

  private endOf(): MatchEnd | undefined {
    if (!this.game.isOver) return undefined;
    const result = this.game.result!;
    return {
      status: result === '*' ? 'cancelled' : 'finished',
      result: result === '*' ? null : result,
      endReason: this.game.endReason!,
      endedAt: new Date(this.wall()),
    };
  }

  /** Logs an accepted game command, then updates counters and tells the players. */
  private async commit(
    command: GameCommand,
    actorId: string | null,
    clientActionId: string | null,
    before: ReturnType<MatchActor['marks']>,
    notices: MatchNotice[],
  ): Promise<void> {
    const lawEvents = this.game.lawEvents.slice(before.lawEvents);
    const end = !before.over ? this.endOf() : undefined;
    try {
      await this.log(
        'cmd',
        {
          command,
          ...(lawEvents.length > 0 && { lawEvents }),
          ...(end && { result: end.result, endReason: end.endReason }),
        },
        actorId,
        clientActionId,
        end,
      );
    } catch (err) {
      // The game already applied the command but the log does not have it: rebuild from the log.
      this.restore(await loadEvents(this.deps.db, this.id));
      throw err;
    }
    this.version++;
    this.commands.push(command);
    if (end) {
      this.status = end.status;
      if (end.status === 'cancelled') this.cancelReason = 'aborted';
      this.stop();
      this.scheduleEviction();
    }
    const law = lawEvents.map((event) => ({ type: 'law' as const, event }));
    this.broadcast(before.moves, [...law, ...notices]);
    this.requestBot();
  }

  // ---- Computer opponent (PLAN-M4) ----

  private botSide(): Color | null {
    if (this.info.white.bot) return 'w';
    if (this.info.black.bot) return 'b';
    return null;
  }

  /**
   * If the computer has something to decide (its move, its vote, a draw offer, the P-01
   * question), asks the AI worker. The answer comes back through the queue and is checked like a
   * player's command (FR-235); an answer for an outdated position is dropped and asked again.
   */
  private requestBot(): void {
    const ai = this.deps.ai;
    const color = this.botSide();
    if (!ai || !color || this.botThinking || this.status !== 'active' || this.game.isOver) return;
    const bot = this.player(color);
    if (this.recovery) {
      if (this.recovery.choices[color] === undefined) {
        const id = `ai-recovery-${this.seq}`;
        void this.run(() =>
          this.recovery && this.recovery.choices[color] === undefined
            ? this.recoveryChoice(color, bot.id, id, true)
            : ok,
        );
      }
      return;
    }
    const vote = this.game.currentVote;
    let kind: AiRequest['kind'] | null = null;
    if (vote) kind = vote.votes[color] ? null : 'vote';
    else if (this.game.drawOffer !== null && this.game.drawOffer !== color) kind = 'draw';
    else if (this.game.turn === color) kind = 'move';
    if (!kind) return;
    const ticket = this.version;
    const remaining = this.game.remainingMs(color, this.now());
    const thinkMs = Math.max(
      50,
      Math.min(LEVELS[bot.bot!].thinkMs, remaining === null ? Infinity : remaining / 30),
    );
    const seed =
      (Number.parseInt(this.id.slice(0, 8), 16) ^ Math.imul(ticket + 1, 2654435761)) >>> 0;
    this.botThinking = true;
    ai.think({
      kind,
      level: bot.bot!,
      color,
      seed,
      thinkMs,
      options: this.info.options,
      commands: [...this.commands],
    })
      .then((answer) => this.run(() => this.applyBot(ticket, color, answer)))
      .then(
        () => {
          this.botFailures = 0;
          this.botThinking = false;
          void this.run(() => this.requestBot());
        },
        (err: unknown) => {
          this.botThinking = false;
          this.botFailures++;
          this.deps.log.error({ err, matchId: this.id }, 'AI failed');
          if (this.botFailures > BOT_MAX_FAILURES || this.status !== 'active') return;
          this.botRetryTimer = this.deps.scheduler.at(this.wall() + BOT_RETRY_MS, () => {
            this.botRetryTimer = null;
            void this.run(() => this.requestBot());
          });
        },
      );
  }

  private async applyBot(ticket: number, color: Color, answer: AiAnswer): Promise<void> {
    if (ticket !== this.version || this.status !== 'active') return; // the position changed
    const bot = this.player(color);
    const id = `ai-${ticket}-${answer.kind}`;
    if (this.actions.has(id)) return;
    const cmd: Exclude<PlayerCommand, { type: 'recovery_choice' }> =
      answer.kind === 'move'
        ? { type: 'move', uci: answer.uci, expectedVersion: ticket }
        : answer.kind === 'vote'
          ? { type: 'vote', lawId: answer.lawId }
          : { type: 'draw_respond', accept: answer.accept };
    const ack = await this.process(color, bot.id, id, cmd);
    if (!ack.ok) {
      // Checked like a player's command (FR-235): a refused answer counts as an AI failure.
      this.deps.log.warn({ matchId: this.id, ack, cmd }, 'AI command refused');
      throw new Error(`AI command refused: ${JSON.stringify(ack)}`);
    }
    this.actions.set(id, ack);
  }
}
