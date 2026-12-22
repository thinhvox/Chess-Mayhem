import type { RuleSet } from '../core/ruleset.js';
import type { LawDefinition } from './types.js';

/**
 * Compiles the active laws (in activation order) into the rules used by move generation.
 * Hooks run sorted by priority, then activation order (stable sort), so results are
 * deterministic (FR-115). Returns undefined when no law is active: standard chess.
 */
export function compileRules(active: readonly LawDefinition[]): RuleSet | undefined {
  if (active.length === 0) return undefined;
  const ordered = [...active].sort((a, b) => a.priority - b.priority);
  const fx = ordered.map((law) => law.effects);
  return {
    key: active.map((law) => law.id).join(','),
    addMoves: fx.flatMap((e) => (e.addMoves ? [e.addMoves] : [])),
    allowMove: fx.flatMap((e) => (e.allowMove ? [e.allowMove] : [])),
    extraAttacks: fx.flatMap((e) => (e.extraAttack ? [e.extraAttack] : [])),
    wins: fx.flatMap((e) => (e.win ? [e.win] : [])),
    winReasons: fx.flatMap((e) => (e.win ? [e.winReason ?? 'king_of_the_hill'] : [])),
    material: {
      bishopsAsKnights: fx.some((e) => e.material?.bishopsAsKnights === true),
      knightsAsMajor: fx.some((e) => e.material?.knightsAsMajor === true),
      bishopsAsMajor: fx.some((e) => e.material?.bishopsAsMajor === true),
    },
  };
}
