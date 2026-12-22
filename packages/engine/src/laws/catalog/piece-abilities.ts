/** L-005 Camel Knights, L-006 Bishop Shift, L-009 Wraparound (LAWS.md). */
import {
  BISHOP,
  KING,
  KNIGHT,
  QUEEN,
  ROOK,
  ROOK_DIRS,
  colorOf,
  fileOf,
  makeSquare,
  onBoard,
  rankOf,
  typeOf,
} from '../../core/constants.js';
import type { Move, Position } from '../../core/position.js';
import { bothSides, capture, countOf, quiet, squaresOf } from '../board.js';
import type { LawDefinition } from '../types.js';

/** (±3, ±1) and (±1, ±3) leaps in 0x88. */
const CAMEL_OFFSETS = [19, 13, -13, -19, 49, 47, -47, -49] as const;

/** A step or leap to `t`: quiet if empty, capture if an enemy piece (never a king). */
function stepTo(pos: Position, out: Move[], from: number, t: number, piece: number): boolean {
  const target = pos.board[t]!;
  if (target === 0) {
    out.push(quiet(from, t, piece));
    return true;
  }
  if (colorOf(target) !== pos.turn && typeOf(target) !== KING)
    out.push(capture(from, t, piece, target));
  return false;
}

export const CAMEL_KNIGHTS: LawDefinition = {
  id: 'L-005',
  version: 1,
  category: 'piece_ability',
  rarity: 'uncommon',
  power: 3,
  duration: 4,
  priority: 100,
  conflictsWith: [],
  isEligible: (pos) => bothSides((c) => countOf(pos.board, c, KNIGHT) > 0),
  effects: {
    addMoves: (pos, out) => {
      const piece = pos.turn | KNIGHT;
      for (const sq of squaresOf(pos.board, pos.turn, KNIGHT)) {
        for (const o of CAMEL_OFFSETS) if (onBoard(sq + o)) stepTo(pos, out, sq, sq + o, piece);
      }
    },
    extraAttack: (board, sq, by) => {
      const knight = by | KNIGHT;
      for (const o of CAMEL_OFFSETS) if (onBoard(sq + o) && board[sq + o] === knight) return true;
      return false;
    },
    // Conservative: a knight with camel leaps may be able to mate (LAWS.md G-10).
    material: { knightsAsMajor: true },
  },
};

export const BISHOP_SHIFT: LawDefinition = {
  id: 'L-006',
  version: 1,
  category: 'piece_ability',
  rarity: 'uncommon',
  power: 2,
  duration: 6,
  priority: 100,
  conflictsWith: [],
  isEligible: (pos) => bothSides((c) => countOf(pos.board, c, BISHOP) > 0),
  effects: {
    addMoves: (pos, out) => {
      const piece = pos.turn | BISHOP;
      for (const sq of squaresOf(pos.board, pos.turn, BISHOP)) {
        for (const d of ROOK_DIRS) {
          const t = sq + d;
          if (onBoard(t) && pos.board[t] === 0) out.push(quiet(sq, t, piece)); // never captures
        }
      }
    },
    material: { bishopsAsKnights: true },
  },
};

/** Square `k` steps from `sq` along its rank in direction `d` (±1), wrapping between h and a. */
const wrapStep = (sq: number, d: number, k: number): number =>
  makeSquare((((fileOf(sq) + d * k) % 8) + 8) % 8, rankOf(sq));

export const WRAPAROUND: LawDefinition = {
  id: 'L-009',
  version: 1,
  category: 'board',
  rarity: 'rare',
  power: 4,
  duration: 4,
  priority: 100,
  conflictsWith: ['L-047'],
  isEligible: (pos) =>
    bothSides((c) => countOf(pos.board, c, ROOK) + countOf(pos.board, c, QUEEN) > 0),
  effects: {
    // Walks the rank cyclically; squares also reachable normally are dropped as duplicates.
    addMoves: (pos, out) => {
      for (const type of [ROOK, QUEEN]) {
        const piece = pos.turn | type;
        for (const sq of squaresOf(pos.board, pos.turn, type)) {
          for (const d of [1, -1]) {
            for (let k = 1; k < 8; k++) if (!stepTo(pos, out, sq, wrapStep(sq, d, k), piece)) break;
          }
        }
      }
    },
    extraAttack: (board, sq, by) => {
      for (const d of [1, -1]) {
        for (let k = 1; k < 8; k++) {
          const p = board[wrapStep(sq, d, k)]!;
          if (p === 0) continue;
          if (p === (by | ROOK) || p === (by | QUEEN)) return true;
          break;
        }
      }
      return false;
    },
  },
};
