/** Small board helpers shared by the law implementations. */
import {
  BLACK,
  FLAG_CAPTURE,
  FLAG_EN_PASSANT,
  WHITE,
  colorOf,
  fileOf,
  rankOf,
  type ColorCode,
} from '../core/constants.js';
import type { Move } from '../core/position.js';

/** The four centre squares d4, e4, d5, e5 (0x88). */
export const CENTER_SQUARES: readonly number[] = [0x33, 0x34, 0x43, 0x44];

export const isCenter = (sq: number): boolean =>
  sq === 0x33 || sq === 0x34 || sq === 0x43 || sq === 0x44;

/** Squares (0x88) holding a piece of the given colour and type. */
export function squaresOf(board: Int8Array, color: ColorCode, type: number): number[] {
  const out: number[] = [];
  const code = color | type;
  for (let sq = 0; sq < 128; sq++) {
    if (sq & 0x88) {
      sq += 7;
      continue;
    }
    if (board[sq] === code) out.push(sq);
  }
  return out;
}

export function countOf(board: Int8Array, color: ColorCode, type: number): number {
  return squaresOf(board, color, type).length;
}

/** True if both sides satisfy `test`. */
export const bothSides = (test: (color: ColorCode) => boolean): boolean =>
  test(WHITE) && test(BLACK);

/** King distance (Chebyshev) between two squares. */
export const kingDistance = (a: number, b: number): number =>
  Math.max(Math.abs(fileOf(a) - fileOf(b)), Math.abs(rankOf(a) - rankOf(b)));

/** King distance from `sq` to the nearest centre square. */
export const distanceToCenter = (sq: number): number =>
  Math.min(...CENTER_SQUARES.map((c) => kingDistance(sq, c)));

/** Square of the piece a move captures (differs from `to` for en passant). */
export function capturedSquare(move: Move): number {
  if (move.captured === 0) return -1;
  if (move.flags & FLAG_EN_PASSANT) {
    return colorOf(move.piece) === WHITE ? move.to - 16 : move.to + 16;
  }
  return move.to;
}

export const capture = (from: number, to: number, piece: number, captured: number): Move => ({
  from,
  to,
  piece,
  captured,
  promotion: 0,
  flags: FLAG_CAPTURE,
});

export const quiet = (from: number, to: number, piece: number, flags = 0): Move => ({
  from,
  to,
  piece,
  captured: 0,
  promotion: 0,
  flags,
});
