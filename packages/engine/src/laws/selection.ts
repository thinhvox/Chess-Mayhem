import { moveToUci } from '../core/notation.js';
import { generateLegalMoves, hasLegalMove } from '../core/movegen.js';
import { isInCheck, makeMove, unmakeMove, type Position } from '../core/position.js';
import type { RuleSet } from '../core/ruleset.js';
import { positionStatus } from '../core/rules.js';
import type { Rng } from '../rng.js';
import { compileRules } from './compile.js';
import { DEFAULT_RARITY_WEIGHTS, type LawDefinition, type Rarity } from './types.js';

/** Why a law cannot be offered right now (LAWS.md G-05). */
export type IneligibleReason =
  | 'active' // already active
  | 'conflict' // G-05a: conflicts with an active law
  | 'opponent_in_check' // G-05b: the side that just moved would be in check
  | 'ends_game' // activation would end the game at once (no legal move, insufficient material)
  | 'instant_win' // G-05c: gives the side to move a new immediate win
  | 'condition'; // G-05d: the law's own condition

/** Moves (UCI) that win at once for the side to move: checkmate or a law's win condition. */
export function winningMoves(pos: Position, rules: RuleSet | undefined): Set<string> {
  const wins = new Set<string>();
  const mover = pos.turn;
  for (const m of generateLegalMoves(pos, rules)) {
    const undo = makeMove(pos, m);
    const won =
      (rules?.wins.some((w) => w(pos, mover)) ?? false) ||
      (isInCheck(pos, pos.turn, rules) && !hasLegalMove(pos, rules));
    unmakeMove(pos, m, undo);
    if (won) wins.add(moveToUci(m));
  }
  return wins;
}

/**
 * Checks whether `law` may be offered in a vote, with the side to move about to play.
 * `currentWins` (winning moves under the current rules) may be passed to avoid recomputing it.
 */
export function ineligibleReason(
  law: LawDefinition,
  pos: Position,
  active: readonly LawDefinition[],
  currentWins?: ReadonlySet<string>,
): IneligibleReason | null {
  if (active.some((a) => a.id === law.id)) return 'active';
  if (active.some((a) => a.conflictsWith.includes(law.id) || law.conflictsWith.includes(a.id))) {
    return 'conflict';
  }
  if (!law.isEligible(pos)) return 'condition';
  const next = compileRules([...active, law]);
  if (isInCheck(pos, (pos.turn ^ 8) as 0 | 8, next)) return 'opponent_in_check';
  if (positionStatus(pos, next) !== 'ongoing') return 'ends_game';
  const before = currentWins ?? winningMoves(pos, compileRules(active));
  for (const uci of winningMoves(pos, next)) if (!before.has(uci)) return 'instant_win';
  return null;
}

export interface SelectionInput {
  readonly catalog: readonly LawDefinition[];
  readonly pos: Position;
  /** Active laws in activation order. */
  readonly active: readonly LawDefinition[];
  /** Ids of laws already activated in the current pool cycle. */
  readonly used: ReadonlySet<string>;
  readonly rng: Rng;
  readonly count?: number;
  readonly weights?: Readonly<Record<Rarity, number>>;
}

export interface SelectionResult {
  /** Up to `count` distinct laws, in the order they were drawn. Empty: skip the vote. */
  readonly options: readonly LawDefinition[];
  /** True if the pool was refreshed: every law except the active ones is unused again. */
  readonly refreshed: boolean;
}

/**
 * Picks the vote options (SPEC §12–13, ARCHITECTURE §5):
 * 1. Pool = laws not active and not yet used. If fewer than `count` remain, refresh the pool:
 *    every law except the active ones becomes available again.
 * 2. Keep the eligible laws (G-05).
 * 3. Weighted sampling without replacement by rarity (Efraimidis–Spirakis): each law draws
 *    key = u^(1/weight) and the largest keys win. One pass, so it can never loop forever.
 * Fewer than `count` eligible laws: offer those. None: the vote is skipped.
 */
export function selectLaws(input: SelectionInput): SelectionResult {
  const count = input.count ?? 4;
  const weights = input.weights ?? DEFAULT_RARITY_WEIGHTS;
  const activeIds = new Set(input.active.map((l) => l.id));
  const notActive = input.catalog.filter((l) => !activeIds.has(l.id));
  let pool = notActive.filter((l) => !input.used.has(l.id));
  const refreshed = pool.length < count;
  if (refreshed) pool = notActive;

  const currentWins = winningMoves(input.pos, compileRules(input.active));
  const eligible = pool.filter(
    (l) =>
      weights[l.rarity] > 0 && ineligibleReason(l, input.pos, input.active, currentWins) === null,
  );
  const options = weightedSample(eligible, (l) => weights[l.rarity], count, input.rng);
  return { options, refreshed };
}

/**
 * Weighted sampling without replacement (Efraimidis–Spirakis): every item draws
 * key = u^(1/weight), u uniform in [0, 1), and the `count` largest keys win. Items with weight
 * <= 0 are never drawn. One RNG draw per item, in input order, so results are reproducible.
 */
export function weightedSample<T>(
  items: readonly T[],
  weightOf: (item: T) => number,
  count: number,
  rng: Rng,
): T[] {
  const keyed: Array<{ item: T; index: number; key: number }> = [];
  items.forEach((item, index) => {
    const w = weightOf(item);
    if (w > 0) keyed.push({ item, index, key: Math.pow(rng.next(), 1 / w) });
  });
  keyed.sort((x, y) => y.key - x.key || x.index - y.index);
  return keyed.slice(0, count).map((k) => k.item);
}
