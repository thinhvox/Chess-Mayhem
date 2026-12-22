import { isInCheck, makeMove, unmakeMove, type Move, type Position } from '../core/position.js';
import { generateLegalMoves } from '../core/movegen.js';
import { repetitionKey } from '../core/rules.js';
import type { RuleSet } from '../core/ruleset.js';
import { captureOrder, evaluate } from './evaluate.js';

/** Score of a mate (or a law win) found now; shorter mates score higher. */
export const MATE = 100_000;
const INF = 1_000_000;
const MAX_QUIESCENCE = 6;

export interface SearchLimits {
  readonly maxDepth: number;
  /** Hard cap on visited nodes: makes the result reproducible whatever the machine. */
  readonly maxNodes: number;
  readonly quiescence: boolean;
  readonly mobility: boolean;
  /** Score every root move exactly (needed to pick among near-best moves); slower. */
  readonly exactRoot: boolean;
  /** Optional wall-clock limit (same unit as `now`). Depth 1 always completes. */
  readonly deadline?: number;
  readonly now?: () => number;
}

export interface RootScore {
  readonly move: Move;
  readonly score: number;
}

export interface SearchResult {
  readonly best: Move;
  /** From the point of view of the side to move. */
  readonly score: number;
  /** Deepest fully completed iteration. */
  readonly depth: number;
  readonly nodes: number;
  /** Root moves of the last completed iteration, best first (exact only with `exactRoot`). */
  readonly scores: readonly RootScore[];
}

class Abort extends Error {}

/**
 * Alpha-beta (negamax) with iterative deepening, check extension and quiescence, on the same
 * move generator and rules as the game: special laws change the moves and add win conditions
 * (FR-234). `rootMoves` are the moves the game allows now (they may be fewer than the generator's,
 * e.g. Black's safety filter before a pending law, D-019). `drawKeys` are positions already seen
 * twice in the game: reaching one again is a threefold-repetition draw.
 */
export function search(
  pos: Position,
  rules: RuleSet | undefined,
  rootMoves: readonly Move[],
  limits: SearchLimits,
  drawKeys: ReadonlySet<string> = new Set(),
): SearchResult {
  if (rootMoves.length === 0) throw new Error('search: no legal move');
  let nodes = 0;
  let depthLimit = 1;
  const killers: Array<[number, number]> = [];
  const wins = rules?.wins ?? [];
  const evalOpts = { mobility: limits.mobility };

  const tick = (): void => {
    nodes++;
    if (depthLimit === 1) return;
    if (nodes > limits.maxNodes) throw new Abort();
    if (limits.deadline !== undefined && limits.now && (nodes & 1023) === 0) {
      if (limits.now() >= limits.deadline) throw new Abort();
    }
  };

  const key = (m: Move): number => (m.from << 16) | (m.to << 8) | m.promotion;

  const order = (moves: Move[], ply: number): Move[] => {
    const k = killers[ply];
    const value = (m: Move): number => {
      const c = captureOrder(m.captured, m.piece, m.promotion);
      if (c > 0) return 1_000_000 + c;
      if (k && (key(m) === k[0] || key(m) === k[1])) return 500_000;
      return 0;
    };
    return moves
      .map((m) => ({ m, v: value(m) }))
      .sort((a, b) => b.v - a.v)
      .map((x) => x.m);
  };

  /** Score of `move` for the side that plays it, or null to search on. */
  const terminalAfter = (mover: number, ply: number): number | null => {
    if (wins.length > 0 && wins.some((w) => w(pos, mover as 0 | 8))) return MATE - (ply + 1);
    if (ply <= 2 && drawKeys.size > 0 && drawKeys.has(repetitionKey(pos, rules))) return 0;
    return null;
  };

  const quiesce = (alpha: number, beta: number, ply: number, q: number): number => {
    tick();
    if (!limits.quiescence) return evaluate(pos, rules, evalOpts);
    const inCheck = isInCheck(pos, pos.turn, rules);
    const legal = generateLegalMoves(pos, rules);
    if (legal.length === 0) return inCheck ? -(MATE - ply) : 0;
    let best = -INF;
    let moves: Move[];
    if (inCheck) {
      if (q >= MAX_QUIESCENCE) return evaluate(pos, rules, evalOpts);
      moves = order(legal, ply);
    } else {
      const stand = evaluate(pos, rules, evalOpts);
      if (stand >= beta || q >= MAX_QUIESCENCE) return stand;
      if (stand > alpha) alpha = stand;
      best = stand;
      moves = order(
        legal.filter((m) => m.captured !== 0 || m.promotion !== 0),
        ply,
      );
    }
    const mover = pos.turn;
    for (const m of moves) {
      const undo = makeMove(pos, m);
      let s: number;
      try {
        s = terminalAfter(mover, ply) ?? -quiesce(-beta, -alpha, ply + 1, q + 1);
      } finally {
        unmakeMove(pos, m, undo);
      }
      if (s > best) best = s;
      if (s >= beta) return s;
      if (s > alpha) alpha = s;
    }
    return best;
  };

  const negamax = (depth: number, alpha: number, beta: number, ply: number): number => {
    tick();
    if (pos.halfmove >= 100) return 0;
    const legal = generateLegalMoves(pos, rules);
    const inCheck = isInCheck(pos, pos.turn, rules);
    if (legal.length === 0) return inCheck ? -(MATE - ply) : 0;
    if (inCheck && ply < depthLimit * 2) depth++;
    if (depth <= 0) return quiesce(alpha, beta, ply, 0);
    const mover = pos.turn;
    let best = -INF;
    for (const m of order(legal, ply)) {
      const undo = makeMove(pos, m);
      let s: number;
      try {
        s = terminalAfter(mover, ply) ?? -negamax(depth - 1, -beta, -alpha, ply + 1);
      } finally {
        unmakeMove(pos, m, undo);
      }
      if (s > best) best = s;
      if (s >= beta) {
        if (m.captured === 0) {
          const k = killers[ply] ?? [0, 0];
          if (k[0] !== key(m)) killers[ply] = [key(m), k[0]];
        }
        return s;
      }
      if (s > alpha) alpha = s;
    }
    return best;
  };

  let ordered = order([...rootMoves], 0);
  let result: SearchResult | null = null;
  for (depthLimit = 1; depthLimit <= limits.maxDepth; depthLimit++) {
    const scores: RootScore[] = [];
    let alpha = -INF;
    try {
      const mover = pos.turn;
      for (const m of ordered) {
        const undo = makeMove(pos, m);
        let s: number;
        try {
          const lower = limits.exactRoot ? -INF : alpha;
          s = terminalAfter(mover, 0) ?? -negamax(depthLimit - 1, -INF, -lower, 1);
        } finally {
          unmakeMove(pos, m, undo);
        }
        scores.push({ move: m, score: s });
        if (s > alpha) alpha = s;
      }
    } catch (e) {
      if (e instanceof Abort) break;
      throw e;
    }
    // Stable sort: among equal scores the earlier (better ordered) move stays first.
    scores.sort((a, b) => b.score - a.score);
    result = { best: scores[0]!.move, score: scores[0]!.score, depth: depthLimit, nodes, scores };
    ordered = scores.map((x) => x.move);
    if (Math.abs(result.score) >= MATE - 1_000) break; // a forced mate/win was found
  }
  return { ...result!, nodes };
}
