/**
 * Board representation: 0x88 mailbox.
 * Square index = rank * 16 + file, rank 0 = rank "1", file 0 = file "a".
 * A square is on the board iff (sq & 0x88) === 0.
 *
 * Piece code = color | type. Empty square = 0.
 */

export const WHITE = 0;
export const BLACK = 8;
export type ColorCode = typeof WHITE | typeof BLACK;

export const PAWN = 1;
export const KNIGHT = 2;
export const BISHOP = 3;
export const ROOK = 4;
export const QUEEN = 5;
export const KING = 6;
export type PieceTypeCode = 1 | 2 | 3 | 4 | 5 | 6;

export const EMPTY = 0;

/** Castling right bits. */
export const CASTLE_WK = 1;
export const CASTLE_WQ = 2;
export const CASTLE_BK = 4;
export const CASTLE_BQ = 8;

/** Move flag bits. */
export const FLAG_CAPTURE = 1;
export const FLAG_DOUBLE_PUSH = 2;
export const FLAG_EN_PASSANT = 4;
export const FLAG_CASTLE_KING = 8;
export const FLAG_CASTLE_QUEEN = 16;
export const FLAG_PROMOTION = 32;
/** A pawn move that does not reset the fifty-move counter (L-003 pawn retreat). */
export const FLAG_KEEP_HALFMOVE = 64;

export const KNIGHT_OFFSETS = [33, 31, 18, 14, -14, -18, -31, -33] as const;
export const KING_OFFSETS = [17, 16, 15, 1, -1, -15, -16, -17] as const;
export const BISHOP_DIRS = [17, 15, -15, -17] as const;
export const ROOK_DIRS = [16, 1, -1, -16] as const;

export const colorOf = (piece: number): ColorCode => (piece & 8) as ColorCode;
export const typeOf = (piece: number): number => piece & 7;
export const opposite = (color: ColorCode): ColorCode => (color ^ 8) as ColorCode;
export const onBoard = (sq: number): boolean => (sq & 0x88) === 0;
export const fileOf = (sq: number): number => sq & 7;
export const rankOf = (sq: number): number => sq >> 4;
export const makeSquare = (file: number, rank: number): number => rank * 16 + file;

const FILES = 'abcdefgh';

export function squareName(sq: number): string {
  return `${FILES[fileOf(sq)]}${rankOf(sq) + 1}`;
}

/** Returns the 0x88 index of a square name such as "e4", or -1 if invalid. */
export function parseSquare(name: string): number {
  if (name.length !== 2) return -1;
  const file = FILES.indexOf(name[0] ?? '');
  const rank = Number(name[1]) - 1;
  if (file < 0 || !Number.isInteger(rank) || rank < 0 || rank > 7) return -1;
  return makeSquare(file, rank);
}

/** Masks applied to castling rights when a move touches the given square. */
export const CASTLE_MASK: Int8Array = (() => {
  const mask = new Int8Array(128).fill(15);
  mask[0x00] = 15 & ~CASTLE_WQ; // a1
  mask[0x07] = 15 & ~CASTLE_WK; // h1
  mask[0x04] = 15 & ~(CASTLE_WK | CASTLE_WQ); // e1
  mask[0x70] = 15 & ~CASTLE_BQ; // a8
  mask[0x77] = 15 & ~CASTLE_BK; // h8
  mask[0x74] = 15 & ~(CASTLE_BK | CASTLE_BQ); // e8
  return mask;
})();

export const PIECE_CHARS: Record<number, string> = {
  [PAWN]: 'p',
  [KNIGHT]: 'n',
  [BISHOP]: 'b',
  [ROOK]: 'r',
  [QUEEN]: 'q',
  [KING]: 'k',
};

export const CHAR_TO_TYPE: Record<string, PieceTypeCode> = {
  p: PAWN,
  n: KNIGHT,
  b: BISHOP,
  r: ROOK,
  q: QUEEN,
  k: KING,
};
