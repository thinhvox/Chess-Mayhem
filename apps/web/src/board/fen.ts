import type { Color } from '@chess/engine';

export type PieceType = 'k' | 'q' | 'r' | 'b' | 'n' | 'p';
export interface Piece {
  readonly color: Color;
  readonly type: PieceType;
}

export const FILES = 'abcdefgh';

/** Square name → piece, from the placement field of a FEN. */
export function piecesOf(fen: string): Map<string, Piece> {
  const out = new Map<string, Piece>();
  const rows = (fen.split(' ')[0] ?? '').split('/');
  rows.forEach((row, i) => {
    const rank = 8 - i;
    let file = 0;
    for (const ch of row) {
      if (/\d/.test(ch)) file += Number(ch);
      else {
        const lower = ch.toLowerCase() as PieceType;
        out.set(`${FILES[file]}${rank}`, { color: ch === lower ? 'b' : 'w', type: lower });
        file++;
      }
    }
  });
  return out;
}

/** The 64 squares from the top-left corner as seen by `orientation`. */
export function squaresFor(orientation: Color): string[] {
  const out: string[] = [];
  for (let row = 0; row < 8; row++) {
    for (let col = 0; col < 8; col++) {
      const file = orientation === 'w' ? col : 7 - col;
      const rank = orientation === 'w' ? 8 - row : row + 1;
      out.push(`${FILES[file]}${rank}`);
    }
  }
  return out;
}

/** a1 is dark, h1 is light. */
export const isLightSquare = (square: string): boolean =>
  (FILES.indexOf(square[0]!) + Number(square[1])) % 2 === 0;

/** Unicode chess symbols (P-04); not text to translate. */
export const GLYPHS: Record<Color, Record<PieceType, string>> = {
  w: { k: '\u2654', q: '\u2655', r: '\u2656', b: '\u2657', n: '\u2658', p: '\u2659' },
  b: { k: '\u265A', q: '\u265B', r: '\u265C', b: '\u265D', n: '\u265E', p: '\u265F' },
};
