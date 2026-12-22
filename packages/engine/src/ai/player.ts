import { BLACK, WHITE } from '../core/constants.js';
import type { Color } from '../core/clock.js';
import { parseFen } from '../core/fen.js';
import type { Game } from '../core/game.js';
import { generateLegalMoves } from '../core/movegen.js';
import { moveToUci } from '../core/notation.js';
import { isInCheck, type Position } from '../core/position.js';
import { repetitionKey } from '../core/rules.js';
import type { RuleSet } from '../core/ruleset.js';
import { getLaw } from '../laws/catalog/index.js';
import { compileRules } from '../laws/compile.js';
import type { LawDefinition } from '../laws/types.js';
import { createRng } from '../rng.js';
import { MATE, search, type SearchLimits } from './search.js';

export const AI_LEVELS = ['easy', 'medium', 'hard'] as const;
export type AiLevel = (typeof AI_LEVELS)[number];

export interface LevelConfig {
  readonly maxDepth: number;
  readonly maxNodes: number;
  readonly quiescence: boolean;
  readonly mobility: boolean;
  /** Picks at random among moves at most this many centipawns worse than the best. */
  readonly noiseCp: number;
  /** Probability of playing a random legal move instead. */
  readonly blunder: number;
  /** Longest thinking time per move (PLAN-M4 A-05). */
  readonly thinkMs: number;
  /** Vote: search depth per law option (0 = random vote). */
  readonly voteDepth: number;
}

/** PLAN-M4 A-02. */
export const LEVELS: Readonly<Record<AiLevel, LevelConfig>> = {
  easy: {
    maxDepth: 2,
    maxNodes: 20_000,
    quiescence: false,
    mobility: false,
    noiseCp: 150,
    blunder: 0.1,
    thinkMs: 300,
    voteDepth: 0,
  },
  medium: {
    maxDepth: 3,
    maxNodes: 80_000,
    quiescence: true,
    mobility: false,
    noiseCp: 30,
    blunder: 0,
    thinkMs: 1_000,
    voteDepth: 2,
  },
  hard: {
    maxDepth: 6,
    maxNodes: 400_000,
    quiescence: true,
    mobility: true,
    noiseCp: 0,
    blunder: 0,
    thinkMs: 3_000,
    voteDepth: 3,
  },
};

export interface AiOptions {
  /** Same seed and same game ⇒ same choice (when no time limit cuts the search). */
  readonly seed: number;
  /** Clock for the thinking-time limit; without it only the node limit applies (reproducible). */
  readonly now?: () => number;
  /** Shorter thinking time than the level's (e.g. little time left on the clock). */
  readonly thinkMs?: number;
}

export interface AiMove {
  readonly uci: string;
  /** Centipawns from the AI's point of view (±100000 = mate). */
  readonly score: number;
  readonly depth: number;
  readonly nodes: number;
}

const code = (c: Color) => (c === 'w' ? WHITE : BLACK);

function limitsFor(cfg: LevelConfig, opts: AiOptions, exactRoot: boolean): SearchLimits {
  const think = Math.min(cfg.thinkMs, opts.thinkMs ?? Infinity);
  return {
    maxDepth: cfg.maxDepth,
    maxNodes: cfg.maxNodes,
    quiescence: cfg.quiescence,
    mobility: cfg.mobility,
    exactRoot,
    ...(opts.now ? { now: opts.now, deadline: opts.now() + think } : {}),
  };
}

/** Positions already seen twice in the game (one more time = threefold repetition). */
function seenTwice(game: Game, rules: RuleSet | undefined): Set<string> {
  const counts = new Map<string, number>();
  const fens = [game.initialFen, ...game.history.map((m) => m.fenAfter)];
  for (const fen of fens) {
    const k = repetitionKey(parseFen(fen), rules);
    counts.set(k, (counts.get(k) ?? 0) + 1);
  }
  return new Set([...counts].filter(([, n]) => n >= 2).map(([k]) => k));
}

/**
 * The AI's move for the side to move. Only moves the game accepts now are considered; the move is
 * then played through the server like a player's (FR-235).
 */
export function chooseMove(game: Game, level: AiLevel, opts: AiOptions): AiMove {
  const cfg = LEVELS[level];
  const rng = createRng(opts.seed);
  const pos = game.position();
  const rules = game.rules;
  const allowed = new Set(game.legalUci());
  const root = generateLegalMoves(pos, rules).filter((m) => allowed.has(moveToUci(m)));
  if (root.length === 0) throw new Error('chooseMove: no legal move');
  if (cfg.blunder > 0 && rng.next() < cfg.blunder) {
    return { uci: moveToUci(root[rng.int(root.length)]!), score: 0, depth: 0, nodes: 0 };
  }
  const res = search(
    pos,
    rules,
    root,
    limitsFor(cfg, opts, cfg.noiseCp > 0),
    seenTwice(game, rules),
  );
  let pick = res.best;
  let score = res.score;
  if (cfg.noiseCp > 0 && res.score < MATE - 1_000) {
    const near = res.scores.filter((s) => s.score >= res.score - cfg.noiseCp);
    const chosen = near[rng.int(near.length)]!;
    pick = chosen.move;
    score = chosen.score;
  }
  return { uci: moveToUci(pick), score, depth: res.depth, nodes: res.nodes };
}

/** Evaluation of `pos` for `color` under `rules`, by a short search. */
function judge(
  pos: Position,
  rules: RuleSet | undefined,
  color: Color,
  depth: number,
  cfg: LevelConfig,
  opts: AiOptions,
): number {
  const moves = generateLegalMoves(pos, rules);
  let score: number;
  if (moves.length === 0) score = isInCheck(pos, pos.turn, rules) ? -MATE : 0;
  else {
    const limits = { ...limitsFor(cfg, opts, false), maxDepth: depth, maxNodes: cfg.maxNodes / 4 };
    score = search(pos, rules, moves, limits).score;
  }
  return pos.turn === code(color) ? score : -score;
}

/**
 * The AI's vote (SPEC §12, FR-124): Easy votes at random; Medium and Hard try each offered law on
 * the current position (with the laws in force and the announced one) and pick the one that is
 * best for them; Hard looks deeper and counts how laws change mobility.
 */
export function chooseVote(game: Game, color: Color, level: AiLevel, opts: AiOptions): string {
  const vote = game.currentVote;
  if (!vote) throw new Error('chooseVote: no vote in progress');
  const cfg = LEVELS[level];
  const rng = createRng(opts.seed);
  const options = vote.options;
  if (cfg.voteDepth === 0) return options[rng.int(options.length)]!;
  const base: LawDefinition[] = [];
  for (const a of game.activeLaws) base.push(getLaw(a.id)!);
  const pending = game.pendingLaw;
  if (pending) base.push(getLaw(pending.id)!);
  let best = options[0]!;
  let bestScore = -Infinity;
  for (const id of options) {
    const law = getLaw(id);
    if (!law) continue;
    const score = judge(
      game.position(),
      compileRules([...base, law]),
      color,
      cfg.voteDepth,
      cfg,
      opts,
    );
    if (score > bestScore) {
      bestScore = score;
      best = id;
    }
  }
  return best;
}

/** PLAN-M4 A-07: accepts a draw offer when clearly worse (≤ −2 pawns). */
export function acceptsDraw(game: Game, color: Color, level: AiLevel, opts: AiOptions): boolean {
  const cfg = LEVELS[level];
  return judge(game.position(), game.rules, color, Math.min(2, cfg.maxDepth), cfg, opts) <= -200;
}
