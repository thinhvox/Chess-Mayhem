import type { ColorCode } from './constants.js';
import type { Move, Position } from './position.js';

/** Adds pseudo-legal moves for the side to move (laws in priority band 100). */
export type AddMovesHook = (pos: Position, out: Move[]) => void;
/** Returns false to forbid a pseudo-legal move, judged on the position before it (band 200). */
export type AllowMoveHook = (pos: Position, move: Move) => boolean;
/** True if a piece of color `by` attacks `sq` in a way the law adds (G-03). */
export type ExtraAttackHook = (board: Int8Array, sq: number, by: ColorCode) => boolean;
/** End reason reported when a law's win condition is met. */
export type LawWinReason =
  'king_of_the_hill' | 'deep_pawn' | 'royal_march' | 'queen_hunt' | 'bare_king';

/** True if the side that just moved (`mover`) wins immediately (band 300). */
export type WinHook = (pos: Position, mover: ColorCode) => boolean;

/** How the insufficient-material rule counts pieces while laws are active (G-10). */
export interface MaterialRule {
  /** Bishops can change square colour: count them as knights (L-006). */
  readonly bishopsAsKnights: boolean;
  /** Knights are stronger: count them as mating material (L-005, conservative). */
  readonly knightsAsMajor: boolean;
  /** Bishops are stronger: count them as mating material (L-037, conservative). */
  readonly bishopsAsMajor: boolean;
}

/**
 * The rules in force: standard chess plus the hooks of the active special laws, compiled in
 * deterministic order (priority, then activation order). `undefined` everywhere means standard
 * chess and keeps the fast standard code path.
 */
export interface RuleSet {
  /** Active law ids in activation order, e.g. "L-002,L-007"; part of the repetition key (G-07). */
  readonly key: string;
  readonly addMoves: readonly AddMovesHook[];
  readonly allowMove: readonly AllowMoveHook[];
  readonly extraAttacks: readonly ExtraAttackHook[];
  readonly wins: readonly WinHook[];
  /** End reason of each win hook (same order as `wins`). */
  readonly winReasons: readonly LawWinReason[];
  readonly material: MaterialRule;
}
