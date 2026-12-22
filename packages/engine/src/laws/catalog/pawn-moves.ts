/** L-001 Pawn Charge, L-002 Pawn Truce, L-003 Pawn Retreat, L-007 Pawn Sidestrike (LAWS.md). */
import {
  FLAG_KEEP_HALFMOVE,
  KING,
  PAWN,
  WHITE,
  colorOf,
  onBoard,
  rankOf,
  typeOf,
  type ColorCode,
} from '../../core/constants.js';
import type { Move } from '../../core/position.js';
import { bothSides, capture, countOf, quiet, squaresOf } from '../board.js';
import type { LawDefinition } from '../types.js';

const forward = (c: ColorCode): number => (c === WHITE ? 16 : -16);
const startRank = (c: ColorCode): number => (c === WHITE ? 1 : 6);
const lastRank = (c: ColorCode): number => (c === WHITE ? 7 : 0);
const firstRank = (c: ColorCode): number => (c === WHITE ? 0 : 7);
const hasPawns = (board: Int8Array) => (c: ColorCode) => countOf(board, c, PAWN) > 0;

/** L-001: two squares forward from any rank (not from the start rank: that is standard). */
function chargeMoves(board: Int8Array, color: ColorCode): Move[] {
  const out: Move[] = [];
  const dir = forward(color);
  for (const sq of squaresOf(board, color, PAWN)) {
    if (rankOf(sq) === startRank(color)) continue;
    const one = sq + dir;
    const two = one + dir;
    if (!onBoard(two) || board[one] !== 0 || board[two] !== 0) continue;
    if (rankOf(two) === lastRank(color)) continue; // no promotion by a double step
    out.push(quiet(sq, two, color | PAWN)); // no en passant square (G-06)
  }
  return out;
}

export const PAWN_CHARGE: LawDefinition = {
  id: 'L-001',
  version: 1,
  category: 'movement',
  rarity: 'common',
  power: 2,
  duration: 4,
  priority: 100,
  conflictsWith: ['L-046'],
  isEligible: (pos) => bothSides((c) => chargeMoves(pos.board, c).length > 0),
  effects: {
    addMoves: (pos, out) => {
      out.push(...chargeMoves(pos.board, pos.turn));
    },
  },
};

export const PAWN_TRUCE: LawDefinition = {
  id: 'L-002',
  version: 1,
  category: 'capture',
  rarity: 'common',
  power: 2,
  duration: 3,
  priority: 200,
  conflictsWith: ['L-007'],
  isEligible: (pos) => bothSides(hasPawns(pos.board)),
  effects: {
    // Pawns keep their attacks (G-03): only the capture moves are removed.
    allowMove: (_pos, m) => !(typeOf(m.piece) === PAWN && m.captured !== 0),
  },
};

/** L-003: one square straight back, never onto the side's own first rank. */
function retreatMoves(board: Int8Array, color: ColorCode): Move[] {
  const out: Move[] = [];
  const dir = forward(color);
  for (const sq of squaresOf(board, color, PAWN)) {
    const back = sq - dir;
    if (!onBoard(back) || board[back] !== 0 || rankOf(back) === firstRank(color)) continue;
    out.push(quiet(sq, back, color | PAWN, FLAG_KEEP_HALFMOVE));
  }
  return out;
}

export const PAWN_RETREAT: LawDefinition = {
  id: 'L-003',
  version: 1,
  category: 'movement',
  rarity: 'common',
  power: 2,
  duration: 5,
  priority: 100,
  conflictsWith: ['L-027'],
  isEligible: (pos) => bothSides((c) => retreatMoves(pos.board, c).length > 0),
  effects: {
    addMoves: (pos, out) => {
      out.push(...retreatMoves(pos.board, pos.turn));
    },
  },
};

export const PAWN_SIDESTRIKE: LawDefinition = {
  id: 'L-007',
  version: 1,
  category: 'offense',
  rarity: 'uncommon',
  power: 3,
  duration: 3,
  priority: 100,
  conflictsWith: ['L-002'],
  isEligible: (pos) => bothSides(hasPawns(pos.board)),
  effects: {
    addMoves: (pos, out) => {
      const b = pos.board;
      for (const sq of squaresOf(b, pos.turn, PAWN)) {
        for (const side of [-1, 1]) {
          const t = sq + side;
          if (!onBoard(t)) continue;
          const target = b[t]!;
          if (target === 0 || colorOf(target) === pos.turn || typeOf(target) === KING) continue;
          out.push(capture(sq, t, pos.turn | PAWN, target));
        }
      }
    },
    extraAttack: (board, sq, by) =>
      (onBoard(sq - 1) && board[sq - 1] === (by | PAWN)) ||
      (onBoard(sq + 1) && board[sq + 1] === (by | PAWN)),
  },
};
