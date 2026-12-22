/**
 * Building blocks for the M6 laws (PLAN-M6 E-01). Every helper produces only the hook kinds
 * already proven in M2: added moves (with the matching added attacks, G-03), move restrictions,
 * win conditions. A helper never creates a capture of a king.
 */
import {
  BISHOP,
  KING,
  KNIGHT,
  PAWN,
  QUEEN,
  ROOK,
  WHITE,
  colorOf,
  fileOf,
  onBoard,
  rankOf,
  typeOf,
  type ColorCode,
} from '../../core/constants.js';
import type { Move, Position } from '../../core/position.js';
import type { AllowMoveHook, ExtraAttackHook } from '../../core/ruleset.js';
import { capture, capturedSquare, countOf, quiet, squaresOf } from '../board.js';
import type { LawEffects } from '../types.js';

export const forward = (c: ColorCode): number => (c === WHITE ? 16 : -16);
/** Rank index (0..7) counted from the side's own back rank. */
export const relRank = (sq: number, c: ColorCode): number =>
  c === WHITE ? rankOf(sq) : 7 - rankOf(sq);
export const isLastRank = (sq: number, c: ColorCode): boolean => relRank(sq, c) === 7;
export const hasType =
  (board: Int8Array, type: number) =>
  (c: ColorCode): boolean =>
    countOf(board, c, type) > 0;
/** a1 is dark; light squares have an odd file + rank sum. */
export const isLight = (sq: number): boolean => ((fileOf(sq) + rankOf(sq)) & 1) === 1;

/** Standard values for comparisons (king excluded). */
export const VALUE: Readonly<Record<number, number>> = {
  [PAWN]: 1,
  [KNIGHT]: 3,
  [BISHOP]: 3,
  [ROOK]: 5,
  [QUEEN]: 9,
  [KING]: 100,
};

/** Any piece except kings, of either colour, matching `test`. */
export function anyPiece(board: Int8Array, test: (sq: number, piece: number) => boolean): boolean {
  for (let sq = 0; sq < 128; sq++) {
    if (sq & 0x88) {
      sq += 7;
      continue;
    }
    const p = board[sq]!;
    if (p !== 0 && test(sq, p)) return true;
  }
  return false;
}

/**
 * Extra one-step leaps for pieces of `type` (quiet and capture), with the matching attacks.
 * Leaps landing on a pawn's last rank are never produced (pieces only; pawns use their own code).
 */
export function leaps(type: number, offsets: readonly number[]): LawEffects {
  return {
    addMoves: (pos, out) => {
      const piece = pos.turn | type;
      for (const sq of squaresOf(pos.board, pos.turn, type)) {
        for (const o of offsets) {
          const t = sq + o;
          if (!onBoard(t)) continue;
          const target = pos.board[t]!;
          if (target === 0) out.push(quiet(sq, t, piece));
          else if (colorOf(target) !== pos.turn && typeOf(target) !== KING)
            out.push(capture(sq, t, piece, target));
        }
      }
    },
    extraAttack: (board, sq, by) => {
      const piece = by | type;
      for (const o of offsets) if (onBoard(sq - o) && board[sq - o] === piece) return true;
      return false;
    },
  };
}

/** Extra captures only (no quiet move) for pieces of `type` at the given offsets. */
export function captureLeaps(
  type: number,
  offsets: (by: ColorCode) => readonly number[],
  ok: (from: number, to: number, board: Int8Array, by: ColorCode) => boolean = () => true,
): LawEffects {
  return {
    addMoves: (pos, out) => {
      const piece = pos.turn | type;
      for (const sq of squaresOf(pos.board, pos.turn, type)) {
        for (const o of offsets(pos.turn)) {
          const t = sq + o;
          if (!onBoard(t) || !ok(sq, t, pos.board, pos.turn)) continue;
          const target = pos.board[t]!;
          if (target !== 0 && colorOf(target) !== pos.turn && typeOf(target) !== KING)
            out.push(capture(sq, t, piece, target));
        }
      }
    },
    extraAttack: (board, sq, by) => {
      const piece = by | type;
      for (const o of offsets(by)) {
        const from = sq - o;
        if (onBoard(from) && board[from] === piece && ok(from, sq, board, by)) return true;
      }
      return false;
    },
  };
}

/** Restriction: forbids moves matching `test` (G-03: attacks are unchanged). */
export const forbid =
  (test: (pos: Position, m: Move) => boolean): AllowMoveHook =>
  (pos, m) =>
    !test(pos, m);

/** Restriction: pieces matching `test` (square, piece, board) cannot be captured. */
export const protect = (
  test: (sq: number, piece: number, board: Int8Array) => boolean,
): AllowMoveHook =>
  forbid((pos, m) => m.captured !== 0 && test(capturedSquare(m), m.captured, pos.board));

export const noAttack: ExtraAttackHook = () => false;
