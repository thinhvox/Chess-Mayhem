import type { Position } from '../core/position.js';
import type {
  AddMovesHook,
  AllowMoveHook,
  ExtraAttackHook,
  LawWinReason,
  MaterialRule,
  WinHook,
} from '../core/ruleset.js';

export type LawCategory =
  'movement' | 'capture' | 'piece_ability' | 'board' | 'defense' | 'offense' | 'win_draw' | 'other';

export type Rarity = 'common' | 'uncommon' | 'rare' | 'very_rare';

/** Default selection weights (LAWS.md "Độ hiếm"); Admin can override them later (M7). */
export const DEFAULT_RARITY_WEIGHTS: Readonly<Record<Rarity, number>> = {
  common: 50,
  uncommon: 30,
  rare: 15,
  very_rare: 5,
};

/** What a law changes. Every field is optional; a law uses only what it needs. */
export interface LawEffects {
  /** Priority band 100: adds moves. */
  readonly addMoves?: AddMovesHook;
  /** Priority band 200: forbids moves. Always applied after every addMoves (G-09). */
  readonly allowMove?: AllowMoveHook;
  /** Attacks added by the law (G-03). Required whenever addMoves adds captures. */
  readonly extraAttack?: ExtraAttackHook;
  /** Priority band 300: extra win condition, checked after each move. */
  readonly win?: WinHook;
  /** End reason when `win` is met (required with `win`). */
  readonly winReason?: LawWinReason;
  /** Changes to the insufficient-material rule (G-10). */
  readonly material?: Partial<MaterialRule>;
}

/**
 * A special law: data plus handler code, registered in the catalog. Adding a law never requires
 * changing the engine core (FR-104). Names and descriptions live in i18n under `laws.<id>`.
 */
export interface LawDefinition {
  /** Stable id, e.g. "L-001". */
  readonly id: string;
  /** Bumped whenever the law's behaviour changes (replays use the recorded version). */
  readonly version: number;
  readonly category: LawCategory;
  readonly rarity: Rarity;
  /** 1..5, informative (UI, AI). */
  readonly power: 1 | 2 | 3 | 4 | 5;
  /** Duration in complete rounds. */
  readonly duration: number;
  /** 100 adds moves, 200 restricts moves, 300 win/draw conditions (G-09). */
  readonly priority: number;
  /** Laws that can never be active together with this one. Must be symmetric. */
  readonly conflictsWith: readonly string[];
  /**
   * Law-specific eligibility (G-05d), checked at vote time with the side to move about to play.
   * The general checks (G-05a..c) are done by the selection code.
   */
  isEligible(pos: Position): boolean;
  readonly effects: LawEffects;
}

/** i18n keys of a law's name and description. */
export const lawNameKey = (id: string): string => `laws.${id}.name`;
export const lawDescriptionKey = (id: string): string => `laws.${id}.description`;
