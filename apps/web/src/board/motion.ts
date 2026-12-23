import { FILES, piecesOf, type Piece } from './fen.js';

export interface Slide {
  readonly from: string;
  readonly to: string;
}
export interface Motion {
  readonly slides: readonly Slide[];
  /** Pieces that left the board: captured, or removed by a law. */
  readonly gone: readonly { readonly square: string; readonly piece: Piece }[];
}

/** More pieces than this changing at once is a jump in the game, not a move: nothing is animated. */
const MAX_CHANGES = 6;

const distance = (a: string, b: string): number =>
  Math.hypot(FILES.indexOf(a[0]!) - FILES.indexOf(b[0]!), Number(a[1]) - Number(b[1]));

/**
 * What moved between two positions. Comparing the positions, instead of reading the move, also
 * covers castling, en passant and whatever a special law does to other pieces.
 */
export function motionBetween(before: string, after: string, lastMove: string | null): Motion {
  const none: Motion = { slides: [], gone: [] };
  if (before.split(' ')[0] === after.split(' ')[0]) return none;
  const [a, b] = [piecesOf(before), piecesOf(after)];
  const same = (x?: Piece, y?: Piece) => x?.color === y?.color && x?.type === y?.type;
  const left = [...a].filter(([sq, p]) => !same(p, b.get(sq)));
  const arrived = [...b].filter(([sq, p]) => !same(p, a.get(sq)));
  if (left.length > MAX_CHANGES || arrived.length > MAX_CHANGES) return none;

  const slides: Slide[] = [];
  const take = (from: string, to: string) => {
    slides.push({ from, to });
    left.splice(
      left.findIndex(([sq]) => sq === from),
      1,
    );
    arrived.splice(
      arrived.findIndex(([sq]) => sq === to),
      1,
    );
  };
  // The move itself first: a promotion changes the type of the piece on its way.
  const [from, to] = [lastMove?.slice(0, 2) ?? '', lastMove?.slice(2, 4) ?? ''];
  const mover = left.find(([sq]) => sq === from)?.[1];
  const landed = arrived.find(([sq]) => sq === to)?.[1];
  if (mover && landed && mover.color === landed.color) take(from, to);
  for (const [sq, piece] of [...arrived]) {
    const origin = left
      .filter(([, p]) => same(p, piece))
      .sort(([x], [y]) => distance(x, sq) - distance(y, sq))[0];
    if (origin) take(origin[0], sq);
  }
  return { slides, gone: left.map(([square, piece]) => ({ square, piece })) };
}
