import type { LawDefinition } from '../types.js';
import { BISHOP_SHIFT, CAMEL_KNIGHTS, WRAPAROUND } from './piece-abilities.js';
import { PAWN_CHARGE, PAWN_RETREAT, PAWN_SIDESTRIKE, PAWN_TRUCE } from './pawn-moves.js';
import { KING_OF_THE_HILL, ROYAL_GUARD, SANCTUARY } from './zones.js';

/** All special laws, in id order. The order is part of deterministic selection. */
export const LAW_CATALOG: readonly LawDefinition[] = [
  PAWN_CHARGE,
  PAWN_TRUCE,
  PAWN_RETREAT,
  SANCTUARY,
  CAMEL_KNIGHTS,
  BISHOP_SHIFT,
  PAWN_SIDESTRIKE,
  ROYAL_GUARD,
  WRAPAROUND,
  KING_OF_THE_HILL,
];

const BY_ID = new Map(LAW_CATALOG.map((law) => [law.id, law]));

export function getLaw(id: string): LawDefinition | undefined {
  return BY_ID.get(id);
}
