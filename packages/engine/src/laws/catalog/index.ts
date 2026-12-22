import type { LawDefinition } from '../types.js';
import {
  CENTER_LOCK,
  EDGE_SHIELD,
  FAIR_TRADE,
  GENTLE_KINGS,
  HEAVY_TRUCE,
  HOME_FORTRESS,
  IRON_ROOKS,
  KINGS_STRIDE,
  KNIGHT_TRUCE,
  NIMBLE_KNIGHTS,
  NO_RETREAT,
  PAWN_SIDESTEP,
  PAWN_SLANT,
  PAWN_WALL,
  QUEENS_LEAP,
  QUEENS_PEACE,
  ROOK_DIAGONAL_STEP,
  ROOK_VAULT,
  ROYAL_KNIGHT,
  UNTOUCHABLE_QUEENS,
} from './m6-a.js';
import {
  BARE_KING,
  BISHOP_LANCE,
  BORDER_LINE,
  DEEP_PAWN,
  DIAGONAL_KINGS,
  KING_LUNGE,
  KNIGHTLY_PROMOTION,
  KNIGHT_SHIELD,
  LIGHT_SQUARE_PEACE,
  LONG_PAWN_STRIKE,
  NARROW_BOARD,
  NO_CASTLING,
  PAWN_ESCORT,
  PAWN_LOCK,
  PAWN_RAM,
  QUEEN_HUNT,
  ROOK_PIERCE,
  ROYAL_MARCH,
  SHORT_REACH,
  SLEEPING_ROOKS,
} from './m6-b.js';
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
  KINGS_STRIDE,
  ROOK_VAULT,
  PAWN_SIDESTEP,
  QUEENS_LEAP,
  NIMBLE_KNIGHTS,
  ROOK_DIAGONAL_STEP,
  PAWN_SLANT,
  ROYAL_KNIGHT,
  QUEENS_PEACE,
  KNIGHT_TRUCE,
  HEAVY_TRUCE,
  HOME_FORTRESS,
  EDGE_SHIELD,
  PAWN_WALL,
  FAIR_TRADE,
  GENTLE_KINGS,
  NO_RETREAT,
  CENTER_LOCK,
  UNTOUCHABLE_QUEENS,
  IRON_ROOKS,
  PAWN_ESCORT,
  KNIGHT_SHIELD,
  LONG_PAWN_STRIKE,
  KING_LUNGE,
  ROOK_PIERCE,
  PAWN_RAM,
  BISHOP_LANCE,
  NARROW_BOARD,
  BORDER_LINE,
  LIGHT_SQUARE_PEACE,
  DEEP_PAWN,
  ROYAL_MARCH,
  QUEEN_HUNT,
  KNIGHTLY_PROMOTION,
  NO_CASTLING,
  PAWN_LOCK,
  SLEEPING_ROOKS,
  SHORT_REACH,
  DIAGONAL_KINGS,
  BARE_KING,
];

const BY_ID = new Map(LAW_CATALOG.map((law) => [law.id, law]));

export function getLaw(id: string): LawDefinition | undefined {
  return BY_ID.get(id);
}

/** The ten laws of engine 0.2.0 (M2): the catalog of matches stored without a law list (PLAN-M6 E-02). */
export const LEGACY_LAW_IDS: readonly string[] = LAW_CATALOG.slice(0, 10).map((l) => l.id);

/** The catalog pinned by a match (PLAN-M6 E-02). Throws on an unknown id. */
export function catalogOf(ids: readonly string[]): LawDefinition[] {
  return ids.map((id) => {
    const law = BY_ID.get(id);
    if (!law) throw new Error(`Unknown law ${id}`);
    return law;
  });
}
