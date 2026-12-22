import type { Color } from '../core/clock.js';
import type { GameOptions } from '../core/game.js';
import { Game } from '../core/game.js';
import { generateLegalMoves } from '../core/movegen.js';
import { moveToSan, moveToUci } from '../core/notation.js';
import { makeMove, unmakeMove } from '../core/position.js';
import { applyCommand, type GameCommand } from '../core/replay.js';
import { bestCaptureGain } from '../laws/selection.js';
import { MATE, search, type SearchLimits } from './search.js';

/** PLAN-M7 F-11: Basic runs by itself when a match ends; Advanced and Deep on request. */
export const ANALYSIS_LEVELS = ['basic', 'advanced', 'deep'] as const;
export type AnalysisLevel = (typeof ANALYSIS_LEVELS)[number];

/** Node limits (not time) so the same game always gets the same analysis on any machine. */
const LIMITS: Readonly<Record<AnalysisLevel, Omit<SearchLimits, 'exactRoot'>>> = {
  basic: { maxDepth: 2, maxNodes: 6_000, quiescence: true, mobility: false },
  advanced: { maxDepth: 4, maxNodes: 50_000, quiescence: true, mobility: true },
  deep: { maxDepth: 6, maxNodes: 250_000, quiescence: true, mobility: true },
};

export const MOVE_LABELS = [
  'brilliant',
  'best',
  'excellent',
  'good',
  'inaccuracy',
  'mistake',
  'blunder',
] as const;
export type MoveLabel = (typeof MOVE_LABELS)[number];

/** i18n template of the short explanation (`analysis.explain.<key>`). */
export const EXPLANATIONS = [
  'brilliant',
  'best',
  'good',
  'inaccurate',
  'hangs_piece',
  'missed_win',
  'missed_mate',
  'allows_mate',
] as const;
export type Explanation = (typeof EXPLANATIONS)[number];

export interface MoveAnalysis {
  readonly ply: number;
  readonly color: Color;
  readonly uci: string;
  readonly san: string;
  readonly bestUci: string;
  readonly bestSan: string;
  /** Centipawns for the mover, best move and played move (mates capped at ±MATE). */
  readonly bestScore: number;
  readonly playedScore: number;
  /** How much worse than the best move, in centipawns (capped scores, ≥ 0). */
  readonly lossCp: number;
  readonly label: MoveLabel;
  /** 0–100: 100 = the best move. */
  readonly score: number;
  readonly explanation: Explanation;
  /** A special law was in force or announced: the search may judge less well (§53, §55). */
  readonly lowConfidence: boolean;
}

export interface GameAnalysis {
  readonly level: AnalysisLevel;
  readonly moves: readonly MoveAnalysis[];
  /** Average move score per side (0–100); null for a side without moves. */
  readonly accuracy: Readonly<Record<Color, number | null>>;
}

/** Scores beyond this are treated as equal (a won game is a won game) when measuring losses. */
const CAP = 1_500;
const MATE_ZONE = MATE - 1_000;
const cap = (s: number): number => Math.max(-CAP, Math.min(CAP, s));

/** Label from the loss (centipawns). */
export function labelOf(lossCp: number): Exclude<MoveLabel, 'brilliant'> {
  if (lossCp <= 10) return 'best';
  if (lossCp <= 30) return 'excellent';
  if (lossCp <= 80) return 'good';
  if (lossCp <= 150) return 'inaccuracy';
  if (lossCp <= 300) return 'mistake';
  return 'blunder';
}

/** 0–100 from the loss: 100 at no loss, about 61 at one pawn, 22 at three pawns. */
export const moveScore = (lossCp: number): number => Math.round(100 * Math.exp(-lossCp / 200));

/**
 * Analyses every move of a game (PLAN-M7 F-11) by replaying its commands with the game's own
 * rules, so the laws in force at each move are the right ones. `progress` is called after each
 * move; `stop` (checked between moves) ends the work early with `null`.
 */
export function analyzeGame(
  options: GameOptions,
  commands: readonly GameCommand[],
  level: AnalysisLevel,
  progress?: (done: number, total: number) => void,
  stop?: () => boolean,
): GameAnalysis | null {
  const game = new Game(options);
  const total = commands.filter((c) => c.type === 'move').length;
  const limits: SearchLimits = { ...LIMITS[level], exactRoot: true };
  const moves: MoveAnalysis[] = [];
  let done = 0;
  for (const cmd of commands) {
    if (cmd.type !== 'move') {
      applyCommand(game, cmd);
      continue;
    }
    if (stop?.()) return null;
    const pos = game.position();
    const rules = game.rules;
    const allowed = new Set(game.legalUci());
    const legal = generateLegalMoves(pos, rules);
    const root = legal.filter((m) => allowed.has(moveToUci(m)));
    const played = root.find((m) => moveToUci(m) === cmd.uci);
    const lowConfidence = game.activeLaws.length > 0 || game.pendingLaw !== null;
    const color = game.turn;
    const ply = game.history.length + 1;
    if (played && root.length > 0) {
      const res = search(pos, rules, root, limits);
      const best = res.scores[0]?.move ?? res.best;
      const bestScore = res.scores[0]?.score ?? res.score;
      const playedScore = res.scores.find((s) => moveToUci(s.move) === cmd.uci)?.score ?? bestScore;
      const lossCp = Math.max(0, cap(bestScore) - cap(playedScore));
      // After the played move: what the opponent can win at once by static exchange.
      const undo = makeMove(pos, played);
      const hangs = bestCaptureGain(pos, rules);
      unmakeMove(pos, played, undo);
      const sacrifice =
        lossCp <= 10 &&
        hangs >= 3 &&
        playedScore >= -50 &&
        playedScore < MATE_ZONE &&
        played.captured === 0;
      const label: MoveLabel = sacrifice ? 'brilliant' : labelOf(lossCp);
      let explanation: Explanation;
      if (sacrifice) explanation = 'brilliant';
      else if (lossCp <= 10) explanation = 'best';
      else if (playedScore <= -MATE_ZONE && bestScore > -MATE_ZONE) explanation = 'allows_mate';
      else if (bestScore >= MATE_ZONE && playedScore < MATE_ZONE) explanation = 'missed_mate';
      else if (lossCp > 150 && hangs >= 3) explanation = 'hangs_piece';
      else if (bestScore >= 300 && playedScore < 100) explanation = 'missed_win';
      else explanation = lossCp <= 80 ? 'good' : 'inaccurate';
      moves.push({
        ply,
        color,
        uci: cmd.uci,
        san: moveToSan(pos, played, legal, rules),
        bestUci: moveToUci(best),
        bestSan: moveToSan(pos, best, legal, rules),
        bestScore: Math.max(-MATE, Math.min(MATE, bestScore)),
        playedScore: Math.max(-MATE, Math.min(MATE, playedScore)),
        lossCp,
        label,
        score: moveScore(lossCp),
        explanation,
        lowConfidence,
      });
    }
    const r = applyCommand(game, cmd);
    if (!r.ok) throw new Error(`analyzeGame: move ${cmd.uci} rejected: ${r.error}`);
    progress?.(++done, total);
  }
  const avg = (c: Color): number | null => {
    const mine = moves.filter((m) => m.color === c);
    return mine.length ? Math.round(mine.reduce((s, m) => s + m.score, 0) / mine.length) : null;
  };
  return { level, moves, accuracy: { w: avg('w'), b: avg('b') } };
}
