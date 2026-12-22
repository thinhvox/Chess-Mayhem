import { compileRules } from '../laws/compile.js';
import { LAW_CATALOG } from '../laws/catalog/index.js';
import { selectLaws } from '../laws/selection.js';
import { DEFAULT_RARITY_WEIGHTS, type LawDefinition, type Rarity } from '../laws/types.js';
import { castVote, resolveVote, voteComplete, type VoteState } from '../laws/vote.js';
import { createRng, type Rng } from '../rng.js';
import {
  createClock,
  flagDeadline,
  flaggedSide,
  pauseClock,
  pressClock,
  remainingAt,
  resumeClock,
  startClock,
  stopClock,
  type ClockState,
  type Color,
  type TimeControl,
} from './clock.js';
import { BLACK, PIECE_CHARS, WHITE, colorOf, squareName, typeOf } from './constants.js';
import { EngineError, type EngineErrorCode } from './errors.js';
import { START_FEN, parseFen, toFen } from './fen.js';
import { generateLegalMoves, hasLegalMove } from './movegen.js';
import { moveToSan, moveToUci, parseMove } from './notation.js';
import {
  clonePosition,
  isInCheck,
  kingSquare,
  makeMove,
  unmakeMove,
  type Move,
  type Position,
} from './position.js';
import type { LawWinReason, RuleSet } from './ruleset.js';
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
  | 'first_move_timeout'
  | LawWinReason
  | 'move_limit';

/** Special-law settings of a match (SPEC §11–16, LAWS.md). */
export interface LawOptions {
  /**
   * Seed of the match RNG (vote options, random votes, tie breaks). The server draws it from a
   * CSPRNG and keeps it secret until the match ends (D-014); the same seed replays the match.
   */
  readonly seed: number;
  /** Laws that can be offered (default: the full catalog). */
  readonly catalog?: readonly LawDefinition[];
  /**
   * Ids of the laws that can be offered, as stored with a match (PLAN-M6 E-02): plain data, so
   * the options can be sent to a worker. Ignored when `catalog` is given.
   */
  readonly catalogIds?: readonly string[];
  /** A vote after every N complete rounds (default 5, D-004). */
  readonly voteEveryRounds?: number;
  /** Vote duration in ms (default 15 s). */
  readonly voteTimeoutMs?: number;
  /** Maximum simultaneously active laws (default 4). */
  readonly maxActive?: number;
  /** Options per vote (default 4). */
  readonly optionsPerVote?: number;
  /** Draw after this many complete rounds (default 300, G-08); null disables. */
  readonly maxRounds?: number | null;
  readonly weights?: Readonly<Record<Rarity, number>>;
  /**
   * Rounds between winning the vote and taking effect (D-019, default 1): the law is announced,
   * both players make one move knowing it, then it takes effect. 0 = takes effect at once.
   */
  readonly announceRounds?: 0 | 1;
  /**
   * D-021 C: do not offer laws that would give the side to move (White, the first to move under
   * a new law) a new favourable capture, by static exchange. Default false (matches stored
   * before D-021 replay unchanged); new matches store true.
   */
  readonly balanceFilter?: boolean;
  /**
   * D-021 B: every second law that wins a vote takes effect after a White move instead of a
   * Black move, so Black is the first to move under it; it then also expires after a White move
   * (it lasts its full number of rounds). Default false (older matches replay unchanged).
   */
  readonly alternateFirstMover?: boolean;
  /** Laws already active at the start (tests, restoring a match), in activation order. */
  readonly initialActive?: ReadonlyArray<{ readonly id: string; readonly remaining: number }>;
}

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
  /** Enables special laws. Every move then needs a timestamp (votes have a deadline). */
  readonly laws?: LawOptions;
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

export interface ActiveLaw {
  readonly id: string;
  /** Complete rounds left, including the current one. */
  readonly remaining: number;
}

/** Special-law events, in order; `ply` = number of moves played when it happened. */
export type LawEvent =
  | {
      readonly type: 'vote_started';
      readonly ply: number;
      readonly round: number;
      readonly options: readonly string[];
      readonly deadline: number;
    }
  | {
      readonly type: 'vote_cast';
      readonly ply: number;
      readonly color: Color;
      readonly lawId: string;
      /** Assigned at random because the player did not vote in time. */
      readonly random: boolean;
    }
  | {
      readonly type: 'vote_resolved';
      readonly ply: number;
      readonly lawId: string;
      readonly votes: Readonly<Record<Color, string>>;
      readonly tieBreak: boolean;
    }
  | {
      readonly type: 'law_activated';
      readonly ply: number;
      readonly lawId: string;
      readonly remaining: number;
    }
  | { readonly type: 'law_expired'; readonly ply: number; readonly lawId: string }
  | {
      readonly type: 'law_announced';
      readonly ply: number;
      readonly lawId: string;
      /** Takes effect once this round is complete. */
      readonly activatesAfterRound: number;
      /** D-021 B: 'w' = takes effect after White's next move once that round is complete. */
      readonly side?: 'w';
    }
  | {
      readonly type: 'law_cancelled';
      readonly ply: number;
      readonly lawId: string;
      /** Taking effect would have left the side that just moved in check, or ended the game. */
      readonly reason: 'opponent_in_check' | 'ends_game';
    }
  | {
      readonly type: 'vote_skipped';
      readonly ply: number;
      readonly round: number;
      readonly reason: 'max_active' | 'no_candidates';
    }
  | { readonly type: 'pool_refreshed'; readonly ply: number };

export type ActionResult<T = undefined> =
  | { readonly ok: true; readonly value: T }
  | { readonly ok: false; readonly error: EngineErrorCode };

const ok = <T>(value: T): ActionResult<T> => ({ ok: true, value });
const fail = <T>(error: EngineErrorCode): ActionResult<T> => ({ ok: false, error });
const toColor = (c: number): Color => (c === WHITE ? 'w' : 'b');
const toCode = (c: Color): 0 | 8 => (c === 'w' ? WHITE : BLACK);
const other = (c: Color): Color => (c === 'w' ? 'b' : 'w');
const winFor = (c: Color): GameResult => (c === 'w' ? '1-0' : '0-1');

interface LawRuntime {
  readonly catalog: readonly LawDefinition[];
  readonly byId: ReadonlyMap<string, LawDefinition>;
  readonly rng: Rng;
  readonly voteEveryRounds: number;
  readonly voteTimeoutMs: number;
  readonly maxActive: number;
  readonly optionsPerVote: number;
  readonly maxRounds: number | null;
  readonly weights: Readonly<Record<Rarity, number>>;
  readonly announceRounds: 0 | 1;
  readonly balanceFilter: boolean;
  readonly alternateFirstMover: boolean;
  /** Laws won by vote so far (D-021 B alternates on this count). */
  wins: number;
  /** `phase` = the colour after whose moves the law counts down (D-021 B; 'b' otherwise). */
  active: Array<{ law: LawDefinition; remaining: number; phase: Color }>;
  /**
   * Law that won the vote (D-019): takes effect after the Black move completing round
   * `activatesAfterRound` (side 'b'), or after the first White move after it (side 'w').
   */
  pending: { law: LawDefinition; activatesAfterRound: number; side: Color } | null;
  used: Set<string>;
  vote: VoteState | null;
  readonly events: LawEvent[];
}

/**
 * A chess game: legal moves, results, draw rules, draw offers, resignation, clock and, when
 * enabled, special laws with their votes (SPEC §11–16).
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
  private rounds = 0;
  private readonly laws: LawRuntime | null = null;
  private ruleSet: RuleSet | undefined;
  readonly initialFen: string;

  constructor(options: GameOptions = {}) {
    this.pos = parseFen(options.fen ?? START_FEN);
    this.initialFen = toFen(this.pos);
    this.maxDrawOffers = options.maxDrawOffersPerPlayer ?? 3;
    if (options.laws) this.laws = createLawRuntime(options.laws);
    this.ruleSet = this.laws ? compileRules(this.laws.active.map((a) => a.law)) : undefined;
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
    return isInCheck(this.pos, this.pos.turn, this.ruleSet);
  }
  get clock(): ClockState | null {
    return this.clockState;
  }
  /** Complete rounds played (one White move + one Black move). */
  get roundsCompleted(): number {
    return this.rounds;
  }
  get lawsEnabled(): boolean {
    return this.laws !== null;
  }
  /** Active laws in activation order, with the rounds they have left. */
  get activeLaws(): readonly ActiveLaw[] {
    return this.laws?.active.map((a) => ({ id: a.law.id, remaining: a.remaining })) ?? [];
  }
  /** Law announced by the last vote that has not taken effect yet (D-019), or null. */
  get pendingLaw(): {
    readonly id: string;
    readonly activatesAfterRound: number;
    readonly side?: 'w';
  } | null {
    const p = this.laws?.pending;
    if (!p) return null;
    return {
      id: p.law.id,
      activatesAfterRound: p.activatesAfterRound,
      ...(p.side === 'w' ? { side: 'w' as const } : {}),
    };
  }
  /** The vote in progress (options, deadline, public votes), or null. */
  get currentVote(): VoteState | null {
    return this.laws?.vote ?? null;
  }
  get lawEvents(): readonly LawEvent[] {
    return this.laws?.events ?? [];
  }
  /** The rules in force (undefined = standard chess), for analysis and AI. */
  get rules(): RuleSet | undefined {
    return this.ruleSet;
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

  /**
   * Legal moves of the side to move as internal moves. While a law is announced (D-019), the move
   * that completes the announcement round (Black's) must also keep the own king safe under the
   * rules that will apply once the law takes effect; if no move can, the normal moves stay legal
   * (and the law is cancelled when it would take effect).
   */
  private currentLegal(): Move[] {
    const legal = generateLegalMoves(this.pos, this.ruleSet);
    const laws = this.laws;
    const pending = laws?.pending;
    if (!laws || !pending || !this.takesEffectAfterThisMove(pending)) {
      return legal;
    }
    const mover = this.pos.turn;
    const next = compileRules(this.rulesAfterMove(pending.side, pending.law));
    const safe = legal.filter((m) => {
      const undo = makeMove(this.pos, m);
      const ok = !isInCheck(this.pos, mover, next);
      unmakeMove(this.pos, m, undo);
      return ok;
    });
    return safe.length > 0 ? safe : legal;
  }

  /** Whether the pending law takes effect right after the move the side to move makes now. */
  private takesEffectAfterThisMove(pending: NonNullable<LawRuntime['pending']>): boolean {
    const mover = this.pos.turn === BLACK ? 'b' : 'w';
    if (mover !== pending.side) return false;
    // A Black move completes a round (rounds + 1); a White move starts the next one.
    return mover === 'b'
      ? this.rounds + 1 >= pending.activatesAfterRound
      : this.rounds >= pending.activatesAfterRound;
  }

  /** Laws in force after a move of `side`: active ones that do not expire then, plus `extra`. */
  private rulesAfterMove(side: Color, extra: LawDefinition): LawDefinition[] {
    const staying = this.laws!.active.filter((a) => a.phase !== side || a.remaining > 1).map(
      (a) => a.law,
    );
    return [...staying, extra];
  }

  /** Legal moves of the side to move in UCI (cheaper than `legalMoves`: no SAN). */
  legalUci(): string[] {
    if (this.isOver || this.currentVote) return [];
    return this.currentLegal().map(moveToUci);
  }

  /** Legal moves of the side to move (empty when the game is over or a vote is in progress). */
  legalMoves(): Array<{ uci: string; san: string; from: string; to: string }> {
    if (this.isOver || this.currentVote) return [];
    const legal = this.currentLegal();
    return legal.map((m) => ({
      uci: moveToUci(m),
      san: moveToSan(this.pos, m, legal, this.ruleSet),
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
   * The next moment at which time alone can change the game (vote deadline, first-move limit or
   * flag fall), so a server can schedule a timer and then call `checkTime`.
   */
  nextDeadline(): number | null {
    if (this.isOver) return null;
    if (this.laws?.vote) return this.laws.vote.deadline;
    if (!this.clockState) return null;
    return this.firstMove ? this.firstMoveDeadline() : flagDeadline(this.clockState);
  }

  /**
   * Plays a move for the side to move. Accepts UCI ("e2e4", "e7e8q") or SAN ("Nf3", "O-O").
   * In timed games a move arriving after the flag has fallen ends the game on time instead.
   */
  move(input: string, now?: number): ActionResult<MoveRecord> {
    if (this.laws) requireNow(now);
    if (this.checkTime(now)) return fail('GAME_OVER');
    if (this.isOver) return fail('GAME_OVER');
    if (this.laws?.vote) return fail('VOTE_IN_PROGRESS');
    if (!/^[\w=+#!?-]{2,10}$/.test(input.trim())) return fail('MOVE_INVALID_FORMAT');
    const rules = this.ruleSet;
    const legal = this.currentLegal();
    const move = parseMove(this.pos, input, rules, legal);
    if (!move) return fail('MOVE_ILLEGAL');

    const mover = this.turn;
    const sanBody = moveToSan(this.pos, move, legal, rules).replace(/[+#]$/, '');
    makeMove(this.pos, move);

    let spentMs: number | undefined;
    if (this.clockState) {
      const t = requireNow(now);
      if (this.firstMove) {
        // First move of this side: recorded but not charged, no increment (D-017).
        spentMs = Math.max(0, t - this.firstMove.since);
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
    // A round is complete after a Black move that follows a White move.
    const roundEnds = mover === 'b' && this.sidesMoved.has('w');
    this.sidesMoved.add(mover);
    // Moving implicitly declines a draw offer made by the opponent.
    if (this.pendingDrawOffer !== null && this.pendingDrawOffer !== mover) {
      this.pendingDrawOffer = null;
    }

    // Band 300: a law's win condition, judged with the laws in force when the move was made.
    const winIndex = rules ? rules.wins.findIndex((w) => w(this.pos, toCode(mover))) : -1;
    if (roundEnds) {
      this.rounds++;
      this.expireLaws(this.moves.length + 1, 'b');
      this.activatePending(this.moves.length + 1, 'b');
    } else if (mover === 'w' && this.laws?.alternateFirstMover) {
      // D-021 B: laws taking effect after White's moves count down and start here.
      this.expireLaws(this.moves.length + 1, 'w');
      this.activatePending(this.moves.length + 1, 'w');
    }
    // Check / mate are shown for the rules the opponent will move under (after expiries).
    const checked = isInCheck(this.pos, this.pos.turn, this.ruleSet);
    const suffix = checked ? (hasLegalMove(this.pos, this.ruleSet) ? '+' : '#') : '';
    const record: MoveRecord = {
      ply: this.moves.length + 1,
      color: mover,
      uci: moveToUci(move),
      san: sanBody + suffix,
      fenAfter: toFen(this.pos),
      ...(spentMs !== undefined ? { spentMs } : {}),
    };
    this.moves.push(record);
    this.countRepetition();

    if (winIndex >= 0) {
      const reason = suffix === '#' ? 'checkmate' : rules!.winReasons[winIndex]!;
      this.finish(winFor(mover), reason, now);
      return ok(record);
    }
    this.evaluatePosition(now);
    if (!this.isOver && roundEnds && this.laws) this.afterRound(requireNow(now));
    return ok(record);
  }

  /**
   * Casts `color`'s vote for one of the offered laws. Votes are public and final (Q-15). When both
   * players have voted the vote resolves at once; otherwise it resolves at the deadline
   * (`checkTime`), with missing votes chosen at random.
   */
  vote(color: Color, lawId: string, now?: number): ActionResult {
    const t = requireNow(now);
    if (this.checkTime(t) || this.isOver) return fail('GAME_OVER');
    const laws = this.laws;
    if (!laws?.vote) return fail('VOTE_NOT_ACTIVE');
    const next = castVote(laws.vote, color, lawId);
    if (typeof next === 'string') return fail(next);
    laws.vote = next;
    laws.events.push({ type: 'vote_cast', ply: this.moves.length, color, lawId, random: false });
    if (voteComplete(next)) this.resolveCurrentVote(t);
    return ok(undefined);
  }

  /** The given side resigns and loses immediately (allowed during a vote). */
  resign(color: Color, now?: number): ActionResult {
    if (this.checkTime(now) || this.isOver) return fail('GAME_OVER');
    this.finish(color === 'w' ? '0-1' : '1-0', 'resignation', now);
    return ok(undefined);
  }

  offerDraw(color: Color, now?: number): ActionResult {
    if (this.checkTime(now) || this.isOver) return fail('GAME_OVER');
    if (this.laws?.vote) return fail('VOTE_IN_PROGRESS');
    if (this.pendingDrawOffer !== null) return fail('DRAW_OFFER_PENDING');
    if (this.drawOffersUsed[color] >= this.maxDrawOffers) return fail('DRAW_OFFER_LIMIT');
    this.drawOffersUsed = { ...this.drawOffersUsed, [color]: this.drawOffersUsed[color] + 1 };
    this.pendingDrawOffer = color;
    return ok(undefined);
  }

  /** `color` accepts the opponent's pending draw offer. */
  acceptDraw(color: Color, now?: number): ActionResult {
    if (this.checkTime(now) || this.isOver) return fail('GAME_OVER');
    if (this.laws?.vote) return fail('VOTE_IN_PROGRESS');
    if (this.pendingDrawOffer !== other(color)) return fail('DRAW_OFFER_NONE');
    this.pendingDrawOffer = null;
    this.finish('1/2-1/2', 'draw_agreement', now);
    return ok(undefined);
  }

  /** `color` declines the opponent's pending draw offer. */
  declineDraw(color: Color, now?: number): ActionResult {
    if (this.checkTime(now) || this.isOver) return fail('GAME_OVER');
    if (this.laws?.vote) return fail('VOTE_IN_PROGRESS');
    if (this.pendingDrawOffer !== other(color)) return fail('DRAW_OFFER_NONE');
    this.pendingDrawOffer = null;
    return ok(undefined);
  }

  /**
   * Applies everything that time alone decides. Returns true if this call ended the game.
   * - A vote past its deadline is resolved (missing votes at random); the clock resumes from the
   *   deadline, so a late server timer never costs a player time.
   * - A side that does not make its first move in time: the game is aborted (D-018).
   * - A side whose clock runs out loses; it is a draw instead if the opponent cannot checkmate by
   *   any legal sequence.
   */
  checkTime(now?: number): boolean {
    if (this.isOver) return false;
    if (this.laws?.vote) {
      const t = requireNow(now);
      if (t < this.laws.vote.deadline) return false;
      this.resolveCurrentVote(this.laws.vote.deadline);
      if (this.isOver) return true;
    }
    if (!this.clockState) return false;
    const t = requireNow(now);
    const firstDeadline = this.firstMoveDeadline();
    if (firstDeadline !== null && t >= firstDeadline) {
      this.finish('*', 'first_move_timeout', t);
      return true;
    }
    const flagged = flaggedSide(this.clockState, t);
    if (flagged === null) return false;
    const winner = other(flagged);
    if (cannotCheckmate(this.pos, toCode(winner), this.ruleSet)) {
      this.finish('1/2-1/2', 'timeout_vs_insufficient_material', t);
    } else {
      this.finish(winFor(winner), 'timeout', t);
    }
    return true;
  }

  /**
   * Round end: every active law loses one round; laws reaching 0 expire (SPEC §14). Laws of
   * phase 'w' (D-021 B) count their rounds from White's moves instead.
   */
  private expireLaws(ply: number, phase: Color): void {
    const laws = this.laws;
    if (!laws || laws.active.length === 0) return;
    const kept: LawRuntime['active'] = [];
    for (const a of laws.active) {
      if (a.phase !== phase) kept.push(a);
      else if (a.remaining - 1 > 0) kept.push({ ...a, remaining: a.remaining - 1 });
      else laws.events.push({ type: 'law_expired', ply, lawId: a.law.id });
    }
    if (kept.length !== laws.active.length) {
      laws.active = kept;
      this.ruleSet = compileRules(kept.map((a) => a.law));
    } else {
      laws.active = kept;
    }
  }

  /**
   * End of the announcement round (D-019): the announced law takes effect with its full duration.
   * It is cancelled instead (and may be offered again) if taking effect would leave the side that
   * just moved in check or end the game at once (LAWS.md G-05 b/b2).
   */
  private activatePending(ply: number, side: Color): void {
    const laws = this.laws;
    const pending = laws?.pending;
    if (!laws || !pending || pending.side !== side || this.rounds < pending.activatesAfterRound) {
      return;
    }
    laws.pending = null;
    const law = pending.law;
    const next = compileRules([...laws.active.map((a) => a.law), law]);
    const reason = isInCheck(this.pos, (this.pos.turn ^ 8) as 0 | 8, next)
      ? 'opponent_in_check'
      : positionStatus(this.pos, next) !== 'ongoing'
        ? 'ends_game'
        : null;
    if (reason) {
      laws.used.delete(law.id);
      laws.events.push({ type: 'law_cancelled', ply, lawId: law.id, reason });
      return;
    }
    laws.active.push({ law, remaining: law.duration, phase: side });
    laws.events.push({ type: 'law_activated', ply, lawId: law.id, remaining: law.duration });
    this.ruleSet = next;
  }

  /** After a complete round: move limit (G-08), then the vote every N rounds (SPEC §12, §15). */
  private afterRound(now: number): void {
    const laws = this.laws!;
    if (laws.maxRounds !== null && this.rounds >= laws.maxRounds) {
      this.finish('1/2-1/2', 'move_limit', now);
      return;
    }
    if (this.rounds % laws.voteEveryRounds !== 0) return;
    const ply = this.moves.length;
    if (laws.active.length + (laws.pending ? 1 : 0) >= laws.maxActive) {
      laws.events.push({ type: 'vote_skipped', ply, round: this.rounds, reason: 'max_active' });
      return;
    }
    const selection = selectLaws({
      catalog: laws.catalog,
      pos: this.pos,
      active: laws.active.map((a) => a.law),
      used: laws.used,
      rng: laws.rng,
      count: laws.optionsPerVote,
      weights: laws.weights,
      balanceFilter: laws.balanceFilter,
    });
    if (selection.refreshed) {
      laws.used = new Set(laws.active.map((a) => a.law.id));
      laws.events.push({ type: 'pool_refreshed', ply });
    }
    if (selection.options.length === 0) {
      laws.events.push({ type: 'vote_skipped', ply, round: this.rounds, reason: 'no_candidates' });
      return;
    }
    const options = selection.options.map((l) => l.id);
    const deadline = now + laws.voteTimeoutMs;
    laws.vote = { round: this.rounds, options, deadline, votes: {} };
    laws.events.push({ type: 'vote_started', ply, round: this.rounds, options, deadline });
    if (this.clockState) this.clockState = pauseClock(this.clockState, now);
  }

  private resolveCurrentVote(at: number): void {
    const laws = this.laws!;
    const vote = laws.vote!;
    const ply = this.moves.length;
    const outcome = resolveVote(vote, laws.rng);
    for (const color of outcome.randomFor) {
      laws.events.push({
        type: 'vote_cast',
        ply,
        color,
        lawId: outcome.votes[color],
        random: true,
      });
    }
    laws.events.push({
      type: 'vote_resolved',
      ply,
      lawId: outcome.winner,
      votes: outcome.votes,
      tieBreak: outcome.tieBreak,
    });
    const law = laws.byId.get(outcome.winner)!;
    laws.used.add(law.id);
    laws.vote = null;
    laws.wins++;
    if (laws.announceRounds === 1) {
      // D-019: announced now, takes effect after one more complete round. D-021 B: every second
      // law waits for White's next move after that, so Black moves first under it.
      const activatesAfterRound = this.rounds + 1;
      const side: Color = laws.alternateFirstMover && laws.wins % 2 === 0 ? 'w' : 'b';
      laws.pending = { law, activatesAfterRound, side };
      laws.events.push({
        type: 'law_announced',
        ply,
        lawId: law.id,
        activatesAfterRound,
        ...(side === 'w' ? { side: 'w' as const } : {}),
      });
    } else {
      // The round that ended before the vote does not count (SPEC §14): full duration from now.
      laws.active.push({ law, remaining: law.duration, phase: 'b' });
      laws.events.push({ type: 'law_activated', ply, lawId: law.id, remaining: law.duration });
      this.ruleSet = compileRules(laws.active.map((a) => a.law));
    }
    if (this.clockState) this.clockState = resumeClock(this.clockState, at);
    this.countRepetition();
    this.evaluatePosition(at);
  }

  /** Repetition key (G-07), including a law that has been announced but is not in force yet. */
  private positionKey(): string {
    const key = repetitionKey(this.pos, this.ruleSet);
    const pending = this.laws?.pending;
    return pending ? `${key} +${pending.law.id}` : key;
  }

  private countRepetition(): void {
    const key = this.positionKey();
    this.repetitions.set(key, (this.repetitions.get(key) ?? 0) + 1);
  }

  private evaluatePosition(now: number | undefined): void {
    if (this.isOver) return;
    const status = positionStatus(this.pos, this.ruleSet);
    if (status === 'checkmate') {
      // The side to move is mated.
      this.finish(this.turn === 'w' ? '0-1' : '1-0', 'checkmate', now);
    } else if (status !== 'ongoing') {
      this.finish('1/2-1/2', status, now);
    } else if ((this.repetitions.get(this.positionKey()) ?? 0) >= 3) {
      this.finish('1/2-1/2', 'threefold_repetition', now);
    }
  }

  private finish(result: GameResult, reason: EndReason, now: number | undefined): void {
    this.gameResult = result;
    this.gameEndReason = reason;
    this.pendingDrawOffer = null;
    if (this.laws) this.laws.vote = null;
    if (this.clockState && now !== undefined) this.clockState = stopClock(this.clockState, now);
  }
}

function pinnedCatalog(ids: readonly string[]): LawDefinition[] {
  const all = new Map(LAW_CATALOG.map((l) => [l.id, l]));
  return ids.map((id) => {
    const law = all.get(id);
    if (!law) throw new EngineError('LAW_OPTIONS_INVALID');
    return law;
  });
}

function createLawRuntime(options: LawOptions): LawRuntime {
  const catalog =
    options.catalog ?? (options.catalogIds ? pinnedCatalog(options.catalogIds) : LAW_CATALOG);
  const byId = new Map(catalog.map((l) => [l.id, l]));
  const positiveInt = (v: number): boolean => Number.isSafeInteger(v) && v > 0;
  const voteEveryRounds = options.voteEveryRounds ?? 5;
  const voteTimeoutMs = options.voteTimeoutMs ?? 15_000;
  const maxActive = options.maxActive ?? 4;
  const optionsPerVote = options.optionsPerVote ?? 4;
  const maxRounds = options.maxRounds === undefined ? 300 : options.maxRounds;
  const announceRounds = options.announceRounds ?? 1;
  const valid =
    Number.isSafeInteger(options.seed) &&
    [voteEveryRounds, voteTimeoutMs, maxActive, optionsPerVote].every(positiveInt) &&
    (maxRounds === null || positiveInt(maxRounds)) &&
    (announceRounds === 0 || announceRounds === 1);
  if (!valid) throw new EngineError('LAW_OPTIONS_INVALID');
  const active = (options.initialActive ?? []).map(({ id, remaining }) => {
    const law = byId.get(id);
    if (!law || !positiveInt(remaining)) throw new EngineError('LAW_OPTIONS_INVALID');
    return { law, remaining, phase: 'b' as Color };
  });
  return {
    catalog,
    byId,
    rng: createRng(options.seed),
    voteEveryRounds,
    voteTimeoutMs,
    maxActive,
    optionsPerVote,
    maxRounds,
    weights: options.weights ?? DEFAULT_RARITY_WEIGHTS,
    announceRounds,
    balanceFilter: options.balanceFilter === true,
    alternateFirstMover: options.alternateFirstMover === true,
    wins: 0,
    pending: null,
    active,
    used: new Set(active.map((a) => a.law.id)),
    vote: null,
    events: [],
  };
}

function requireNow(now: number | undefined): number {
  if (now === undefined || !Number.isFinite(now)) {
    throw new TypeError('A timestamp (now) is required for timed games and games with laws');
  }
  return now;
}
