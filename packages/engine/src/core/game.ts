import {
  createClock,
  flagDeadline,
  flaggedSide,
  pressClock,
  remainingAt,
  startClock,
  stopClock,
  type ClockState,
  type Color,
  type TimeControl,
} from './clock.js';
import { BLACK, PIECE_CHARS, WHITE, colorOf, squareName, typeOf } from './constants.js';
import { EngineError, type EngineErrorCode } from './errors.js';
import { START_FEN, parseFen, toFen } from './fen.js';
import { generateLegalMoves } from './movegen.js';
import { moveToSan, moveToUci, parseMove } from './notation.js';
import { clonePosition, isInCheck, kingSquare, makeMove, type Position } from './position.js';
import { cannotCheckmate, positionStatus, repetitionKey } from './rules.js';

/** '*' = aborted: the match does not count as a win, loss or draw (D-018). */
export type GameResult = '1-0' | '0-1' | '1/2-1/2' | '*';

/** Default time allowed for each side's first move in timed games (D-018). */
export const DEFAULT_FIRST_MOVE_TIMEOUT_MS = 30_000;

export type EndReason =
  | 'checkmate'
  | 'stalemate'
  | 'insufficient_material'
  | 'threefold_repetition'
  | 'fifty_move_rule'
  | 'resignation'
  | 'timeout'
  | 'timeout_vs_insufficient_material'
  | 'draw_agreement'
  | 'first_move_timeout';

export interface GameOptions {
  /** Starting position; defaults to the standard initial position. */
  readonly fen?: string;
  /** Omit for an untimed game. */
  readonly timeControl?: TimeControl;
  /** Required for timed games: the time the game is created. */
  readonly now?: number;
  /**
   * Timed games only: time allowed for each side's first move, in ms (default 30 s). The clocks do
   * not run during the first move of each side (D-017); if a side does not make its first move in
   * time, the game is aborted (D-018). `null` disables the limit.
   */
  readonly firstMoveTimeoutMs?: number | null;
  /** Maximum draw offers per player per game (default 3). */
  readonly maxDrawOffersPerPlayer?: number;
}

export interface MoveRecord {
  readonly ply: number;
  readonly color: Color;
  readonly uci: string;
  readonly san: string;
  readonly fenAfter: string;
  /** Thinking time for timed games, in ms (also recorded for first moves, which are not charged). */
  readonly spentMs?: number;
}

export interface PieceOnBoard {
  readonly square: string;
  readonly color: Color;
  readonly type: 'p' | 'n' | 'b' | 'r' | 'q' | 'k';
}

export type ActionResult<T = undefined> =
  | { readonly ok: true; readonly value: T }
  | { readonly ok: false; readonly error: EngineErrorCode };

const ok = <T>(value: T): ActionResult<T> => ({ ok: true, value });
const fail = <T>(error: EngineErrorCode): ActionResult<T> => ({ ok: false, error });
const toColor = (c: number): Color => (c === WHITE ? 'w' : 'b');
const other = (c: Color): Color => (c === 'w' ? 'b' : 'w');

/**
 * A standard chess game: legal moves, results, draw rules, draw offers, resignation and clock.
 * Clocks start after each side's first move (D-017); the first moves have a time limit (D-018).
 * Time is always supplied by the caller (`now`) — the engine never reads the system clock.
 * Draws by threefold repetition, fifty-move rule and insufficient material are automatic.
 */
export class Game {
  private pos: Position;
  private readonly moves: MoveRecord[] = [];
  private readonly repetitions = new Map<string, number>();
  private clockState: ClockState | null = null;
  /** Side making its first move while the clocks are not yet running (D-017), and since when. */
  private firstMove: { readonly color: Color; readonly since: number } | null = null;
  private readonly sidesMoved = new Set<Color>();
  private readonly firstMoveTimeoutMs: number | null = null;
  private readonly maxDrawOffers: number;
  private drawOffersUsed: Record<Color, number> = { w: 0, b: 0 };
  private pendingDrawOffer: Color | null = null;
  private gameResult: GameResult | null = null;
  private gameEndReason: EndReason | null = null;
  readonly initialFen: string;

  constructor(options: GameOptions = {}) {
    this.pos = parseFen(options.fen ?? START_FEN);
    this.initialFen = toFen(this.pos);
    this.maxDrawOffers = options.maxDrawOffersPerPlayer ?? 3;
    this.countRepetition();
    if (options.timeControl) {
      const now = requireNow(options.now);
      // D-017: the clocks start only once both sides have made their first move.
      this.clockState = createClock(options.timeControl);
      this.firstMove = { color: this.turn, since: now };
      const limit = options.firstMoveTimeoutMs;
      if (limit !== null && limit !== undefined && !(Number.isSafeInteger(limit) && limit > 0)) {
        throw new EngineError('TIME_CONTROL_INVALID');
      }
      this.firstMoveTimeoutMs = limit === undefined ? DEFAULT_FIRST_MOVE_TIMEOUT_MS : limit;
    }
    // A starting position may already be terminal (e.g. a FEN that is checkmate).
    this.evaluatePosition(options.now);
  }

  get fen(): string {
    return toFen(this.pos);
  }
  get turn(): Color {
    return toColor(this.pos.turn);
  }
  get isOver(): boolean {
    return this.gameResult !== null;
  }
  get result(): GameResult | null {
    return this.gameResult;
  }
  get endReason(): EndReason | null {
    return this.gameEndReason;
  }
  get history(): readonly MoveRecord[] {
    return this.moves;
  }
  get drawOffer(): Color | null {
    return this.pendingDrawOffer;
  }
  get inCheck(): boolean {
    return isInCheck(this.pos);
  }
  get clock(): ClockState | null {
    return this.clockState;
  }

  /** A copy of the internal position (safe to mutate). */
  position(): Position {
    return clonePosition(this.pos);
  }

  /** Pieces on the board, for display. */
  pieces(): PieceOnBoard[] {
    const out: PieceOnBoard[] = [];
    for (let sq = 0; sq < 128; sq++) {
      if (sq & 0x88) {
        sq += 7;
        continue;
      }
      const p = this.pos.board[sq]!;
      if (p === 0) continue;
      out.push({
        square: squareName(sq),
        color: toColor(colorOf(p)),
        type: PIECE_CHARS[typeOf(p)] as PieceOnBoard['type'],
      });
    }
    return out;
  }

  /** Square of the king of the side to move if it is in check (for UI highlighting). */
  checkedKingSquare(): string | null {
    return this.inCheck ? squareName(kingSquare(this.pos, this.pos.turn)) : null;
  }

  /** Legal moves of the side to move (empty when the game is over). */
  legalMoves(): Array<{ uci: string; san: string; from: string; to: string }> {
    if (this.isOver) return [];
    const legal = generateLegalMoves(this.pos);
    return legal.map((m) => ({
      uci: moveToUci(m),
      san: moveToSan(this.pos, m, legal),
      from: squareName(m.from),
      to: squareName(m.to),
    }));
  }

  remainingMs(color: Color, now: number): number | null {
    return this.clockState ? Math.max(0, remainingAt(this.clockState, color, now)) : null;
  }

  /** Deadline of the current side's first move (D-018), or null when not applicable. */
  firstMoveDeadline(): number | null {
    if (this.isOver || !this.firstMove || this.firstMoveTimeoutMs === null) return null;
    return this.firstMove.since + this.firstMoveTimeoutMs;
  }

  /**
   * The next moment at which time alone can change the game (first-move limit or flag fall), so a
   * server can schedule a timer and then call `checkTime`.
   */
  nextDeadline(): number | null {
    if (this.isOver || !this.clockState) return null;
    return this.firstMove ? this.firstMoveDeadline() : flagDeadline(this.clockState);
  }

  /**
   * Plays a move for the side to move. Accepts UCI ("e2e4", "e7e8q") or SAN ("Nf3", "O-O").
   * In timed games a move arriving after the flag has fallen ends the game on time instead.
   */
  move(input: string, now?: number): ActionResult<MoveRecord> {
    if (this.checkTime(now)) return fail('GAME_OVER');
    if (this.isOver) return fail('GAME_OVER');
    if (!/^[\w=+#!?-]{2,10}$/.test(input.trim())) return fail('MOVE_INVALID_FORMAT');
    const move = parseMove(this.pos, input);
    if (!move) return fail('MOVE_ILLEGAL');

    const mover = this.turn;
    const san = moveToSan(this.pos, move);
    makeMove(this.pos, move);

    let spentMs: number | undefined;
    if (this.clockState) {
      const t = requireNow(now);
      if (this.firstMove) {
        // First move of this side: recorded but not charged, no increment (D-017).
        spentMs = Math.max(0, t - this.firstMove.since);
        this.sidesMoved.add(mover);
        const next = other(mover);
        if (this.sidesMoved.has(next)) {
          this.firstMove = null;
          this.clockState = startClock(this.clockState, next, t);
        } else {
          this.firstMove = { color: next, since: t };
        }
      } else {
        const pressed = pressClock(this.clockState, t);
        this.clockState = pressed.clock;
        spentMs = pressed.spentMs;
      }
    }
    // Moving implicitly declines a draw offer made by the opponent.
    if (this.pendingDrawOffer !== null && this.pendingDrawOffer !== mover) {
      this.pendingDrawOffer = null;
    }

    const record: MoveRecord = {
      ply: this.moves.length + 1,
      color: mover,
      uci: moveToUci(move),
      san,
      fenAfter: toFen(this.pos),
      ...(spentMs !== undefined ? { spentMs } : {}),
    };
    this.moves.push(record);
    this.countRepetition();
    this.evaluatePosition(now);
    return ok(record);
  }

  /** The given side resigns and loses immediately. */
  resign(color: Color, now?: number): ActionResult {
    if (this.checkTime(now) || this.isOver) return fail('GAME_OVER');
    this.finish(color === 'w' ? '0-1' : '1-0', 'resignation', now);
    return ok(undefined);
  }

  offerDraw(color: Color, now?: number): ActionResult {
    if (this.checkTime(now) || this.isOver) return fail('GAME_OVER');
    if (this.pendingDrawOffer !== null) return fail('DRAW_OFFER_PENDING');
    if (this.drawOffersUsed[color] >= this.maxDrawOffers) return fail('DRAW_OFFER_LIMIT');
    this.drawOffersUsed = { ...this.drawOffersUsed, [color]: this.drawOffersUsed[color] + 1 };
    this.pendingDrawOffer = color;
    return ok(undefined);
  }

  /** `color` accepts the opponent's pending draw offer. */
  acceptDraw(color: Color, now?: number): ActionResult {
    if (this.checkTime(now) || this.isOver) return fail('GAME_OVER');
    if (this.pendingDrawOffer !== other(color)) return fail('DRAW_OFFER_NONE');
    this.pendingDrawOffer = null;
    this.finish('1/2-1/2', 'draw_agreement', now);
    return ok(undefined);
  }

  /** `color` declines the opponent's pending draw offer. */
  declineDraw(color: Color, now?: number): ActionResult {
    if (this.checkTime(now) || this.isOver) return fail('GAME_OVER');
    if (this.pendingDrawOffer !== other(color)) return fail('DRAW_OFFER_NONE');
    this.pendingDrawOffer = null;
    return ok(undefined);
  }

  /**
   * Ends the game if time has run out. Returns true if this call ended it.
   * - A side that does not make its first move in time: the game is aborted (D-018).
   * - A side whose clock runs out loses; it is a draw instead if the opponent cannot checkmate by
   *   any legal sequence.
   */
  checkTime(now?: number): boolean {
    if (this.isOver || !this.clockState) return false;
    const t = requireNow(now);
    const firstDeadline = this.firstMoveDeadline();
    if (firstDeadline !== null && t >= firstDeadline) {
      this.finish('*', 'first_move_timeout', t);
      return true;
    }
    const flagged = flaggedSide(this.clockState, t);
    if (flagged === null) return false;
    const winner = other(flagged);
    const winnerCode = winner === 'w' ? WHITE : BLACK;
    if (cannotCheckmate(this.pos, winnerCode)) {
      this.finish('1/2-1/2', 'timeout_vs_insufficient_material', t);
    } else {
      this.finish(winner === 'w' ? '1-0' : '0-1', 'timeout', t);
    }
    return true;
  }

  private countRepetition(): void {
    const key = repetitionKey(this.pos);
    this.repetitions.set(key, (this.repetitions.get(key) ?? 0) + 1);
  }

  private evaluatePosition(now: number | undefined): void {
    if (this.isOver) return;
    const status = positionStatus(this.pos);
    if (status === 'checkmate') {
      // The side to move is mated.
      this.finish(this.turn === 'w' ? '0-1' : '1-0', 'checkmate', now);
    } else if (status !== 'ongoing') {
      this.finish('1/2-1/2', status, now);
    } else if ((this.repetitions.get(repetitionKey(this.pos)) ?? 0) >= 3) {
      this.finish('1/2-1/2', 'threefold_repetition', now);
    }
  }

  private finish(result: GameResult, reason: EndReason, now: number | undefined): void {
    this.gameResult = result;
    this.gameEndReason = reason;
    this.pendingDrawOffer = null;
    if (this.clockState && now !== undefined) this.clockState = stopClock(this.clockState, now);
  }
}

function requireNow(now: number | undefined): number {
  if (now === undefined || !Number.isFinite(now)) {
    throw new TypeError('A timestamp (now) is required for timed games');
  }
  return now;
}
