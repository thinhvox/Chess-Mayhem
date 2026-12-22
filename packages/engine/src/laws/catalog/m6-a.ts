/** L-011 → L-030 (LAWS.md "Bộ luật M6", PLAN-M6 E-01). */
import {
  BISHOP_DIRS,
  FLAG_KEEP_HALFMOVE,
  KING,
  KING_OFFSETS,
  KNIGHT,
  KNIGHT_OFFSETS,
  PAWN,
  QUEEN,
  ROOK,
  ROOK_DIRS,
  colorOf,
  fileOf,
  onBoard,
  typeOf,
  type ColorCode,
} from '../../core/constants.js';
import type { Move } from '../../core/position.js';
import { bothSides, isCenter, quiet, squaresOf } from '../board.js';
import type { LawDefinition } from '../types.js';
import {
  VALUE,
  anyPiece,
  forbid,
  forward,
  hasType,
  isLastRank,
  leaps,
  protect,
  relRank,
} from './kit.js';

type Base = Omit<LawDefinition, 'id' | 'isEligible' | 'effects' | 'conflictsWith' | 'version'>;
const law = (
  id: string,
  base: Base,
  isEligible: LawDefinition['isEligible'],
  effects: LawDefinition['effects'],
  conflictsWith: readonly string[] = [],
): LawDefinition => ({ id, version: 1, ...base, conflictsWith, isEligible, effects });

/** Initial king squares e1 / e8: no sideways two-step from there (it would look like castling). */
const KING_HOME: Record<ColorCode, number> = { 0: 0x04, 8: 0x74 };

function strideMoves(board: Int8Array, color: ColorCode): Move[] {
  const out: Move[] = [];
  const piece = color | KING;
  for (const k of squaresOf(board, color, KING)) {
    for (const d of KING_OFFSETS) {
      if ((d === 1 || d === -1) && k === KING_HOME[color]) continue;
      const mid = k + d;
      const t = mid + d;
      if (onBoard(mid) && onBoard(t) && board[mid] === 0 && board[t] === 0)
        out.push(quiet(k, t, piece));
    }
  }
  return out;
}

export const KINGS_STRIDE = law(
  'L-011',
  { category: 'movement', rarity: 'common', power: 2, duration: 4, priority: 100 },
  (pos) => bothSides((c) => strideMoves(pos.board, c).length > 0),
  { addMoves: (pos, out) => void out.push(...strideMoves(pos.board, pos.turn)) },
);

function vaultMoves(board: Int8Array, color: ColorCode): Move[] {
  const out: Move[] = [];
  for (const sq of squaresOf(board, color, ROOK)) {
    for (const d of ROOK_DIRS) {
      const mid = sq + d;
      const t = mid + d;
      if (onBoard(mid) && onBoard(t) && board[mid] !== 0 && board[t] === 0)
        out.push(quiet(sq, t, color | ROOK));
    }
  }
  return out;
}

export const ROOK_VAULT = law(
  'L-012',
  { category: 'movement', rarity: 'common', power: 2, duration: 4, priority: 100 },
  (pos) => bothSides((c) => vaultMoves(pos.board, c).length > 0),
  { addMoves: (pos, out) => void out.push(...vaultMoves(pos.board, pos.turn)) },
  ['L-047'],
);

function sidestepMoves(board: Int8Array, color: ColorCode): Move[] {
  const out: Move[] = [];
  for (const sq of squaresOf(board, color, PAWN)) {
    for (const side of [-1, 1]) {
      const t = sq + side;
      if (onBoard(t) && board[t] === 0) out.push(quiet(sq, t, color | PAWN, FLAG_KEEP_HALFMOVE));
    }
  }
  return out;
}

export const PAWN_SIDESTEP = law(
  'L-013',
  { category: 'movement', rarity: 'common', power: 1, duration: 4, priority: 100 },
  (pos) => bothSides((c) => sidestepMoves(pos.board, c).length > 0),
  { addMoves: (pos, out) => void out.push(...sidestepMoves(pos.board, pos.turn)) },
);

export const QUEENS_LEAP = law(
  'L-014',
  { category: 'piece_ability', rarity: 'uncommon', power: 3, duration: 3, priority: 100 },
  (pos) => bothSides(hasType(pos.board, QUEEN)),
  leaps(QUEEN, KNIGHT_OFFSETS),
);

export const NIMBLE_KNIGHTS = law(
  'L-015',
  { category: 'piece_ability', rarity: 'uncommon', power: 3, duration: 4, priority: 100 },
  (pos) => bothSides(hasType(pos.board, KNIGHT)),
  // Conservative G-10: a knight that also steps like a king may be able to mate.
  { ...leaps(KNIGHT, KING_OFFSETS), material: { knightsAsMajor: true } },
);

export const ROOK_DIAGONAL_STEP = law(
  'L-016',
  { category: 'piece_ability', rarity: 'uncommon', power: 3, duration: 4, priority: 100 },
  (pos) => bothSides(hasType(pos.board, ROOK)),
  leaps(ROOK, BISHOP_DIRS),
  ['L-047'],
);

function slantMoves(board: Int8Array, color: ColorCode): Move[] {
  const out: Move[] = [];
  for (const sq of squaresOf(board, color, PAWN)) {
    for (const side of [-1, 1]) {
      const t = sq + forward(color) + side;
      if (onBoard(t) && board[t] === 0 && !isLastRank(t, color))
        out.push(quiet(sq, t, color | PAWN)); // no en passant square (G-06)
    }
  }
  return out;
}

export const PAWN_SLANT = law(
  'L-017',
  { category: 'movement', rarity: 'common', power: 2, duration: 4, priority: 100 },
  (pos) => bothSides((c) => slantMoves(pos.board, c).length > 0),
  { addMoves: (pos, out) => void out.push(...slantMoves(pos.board, pos.turn)) },
);

export const ROYAL_KNIGHT = law(
  'L-018',
  { category: 'piece_ability', rarity: 'rare', power: 3, duration: 3, priority: 100 },
  () => true,
  leaps(KING, KNIGHT_OFFSETS),
);

const isType = (piece: number, ...types: number[]): boolean => types.includes(typeOf(piece));

export const QUEENS_PEACE = law(
  'L-019',
  { category: 'capture', rarity: 'common', power: 2, duration: 3, priority: 200 },
  (pos) => bothSides(hasType(pos.board, QUEEN)),
  { allowMove: forbid((_p, m) => m.captured !== 0 && isType(m.piece, QUEEN)) },
);

export const KNIGHT_TRUCE = law(
  'L-020',
  { category: 'capture', rarity: 'common', power: 2, duration: 4, priority: 200 },
  (pos) => bothSides(hasType(pos.board, KNIGHT)),
  { allowMove: forbid((_p, m) => m.captured !== 0 && isType(m.piece, KNIGHT)) },
);

export const HEAVY_TRUCE = law(
  'L-021',
  { category: 'capture', rarity: 'uncommon', power: 3, duration: 3, priority: 200 },
  (pos) => bothSides((c) => hasType(pos.board, ROOK)(c) || hasType(pos.board, QUEEN)(c)),
  { allowMove: forbid((_p, m) => m.captured !== 0 && isType(m.piece, ROOK, QUEEN)) },
);

const nonKingOf =
  (board: Int8Array, test: (sq: number) => boolean) =>
  (c: ColorCode): boolean =>
    anyPiece(board, (sq, p) => colorOf(p) === c && typeOf(p) !== KING && test(sq));

export const HOME_FORTRESS = law(
  'L-022',
  { category: 'defense', rarity: 'uncommon', power: 3, duration: 4, priority: 200 },
  (pos) =>
    bothSides((c) =>
      anyPiece(pos.board, (sq, p) => colorOf(p) === c && typeOf(p) !== KING && relRank(sq, c) <= 1),
    ),
  { allowMove: protect((sq, piece) => relRank(sq, colorOf(piece)) <= 1) },
);

const onEdgeFile = (sq: number): boolean => fileOf(sq) === 0 || fileOf(sq) === 7;

export const EDGE_SHIELD = law(
  'L-023',
  { category: 'defense', rarity: 'common', power: 2, duration: 5, priority: 200 },
  (pos) => bothSides(nonKingOf(pos.board, onEdgeFile)),
  { allowMove: protect((sq) => onEdgeFile(sq)) },
);

export const PAWN_WALL = law(
  'L-024',
  { category: 'defense', rarity: 'uncommon', power: 3, duration: 4, priority: 200 },
  (pos) => bothSides(hasType(pos.board, PAWN)),
  {
    allowMove: forbid(
      (_p, m) => m.captured !== 0 && isType(m.captured, PAWN) && !isType(m.piece, PAWN),
    ),
  },
);

export const FAIR_TRADE = law(
  'L-025',
  { category: 'capture', rarity: 'uncommon', power: 3, duration: 4, priority: 200 },
  (pos) =>
    bothSides((c) => anyPiece(pos.board, (_sq, p) => colorOf(p) === c && !isType(p, KING, PAWN))),
  {
    allowMove: forbid(
      (_p, m) =>
        m.captured !== 0 &&
        !isType(m.piece, KING) &&
        VALUE[typeOf(m.piece)]! > VALUE[typeOf(m.captured)]!,
    ),
  },
);

export const GENTLE_KINGS = law(
  'L-026',
  { category: 'capture', rarity: 'common', power: 2, duration: 4, priority: 200 },
  () => true,
  { allowMove: forbid((_p, m) => m.captured !== 0 && isType(m.piece, KING)) },
);

export const NO_RETREAT = law(
  'L-027',
  { category: 'movement', rarity: 'uncommon', power: 3, duration: 3, priority: 200 },
  () => true,
  {
    allowMove: forbid((_p, m) => {
      if (isType(m.piece, KING)) return false;
      const c = colorOf(m.piece);
      return relRank(m.to, c) < relRank(m.from, c);
    }),
  },
  ['L-003'],
);

export const CENTER_LOCK = law(
  'L-028',
  { category: 'board', rarity: 'common', power: 2, duration: 4, priority: 200 },
  () => true,
  { allowMove: forbid((_p, m) => isCenter(m.to)) },
  ['L-010'],
);

export const UNTOUCHABLE_QUEENS = law(
  'L-029',
  { category: 'defense', rarity: 'uncommon', power: 3, duration: 3, priority: 200 },
  (pos) => bothSides(hasType(pos.board, QUEEN)),
  { allowMove: protect((_sq, piece) => isType(piece, QUEEN)) },
);

export const IRON_ROOKS = law(
  'L-030',
  { category: 'defense', rarity: 'common', power: 2, duration: 3, priority: 200 },
  (pos) => bothSides(hasType(pos.board, ROOK)),
  { allowMove: protect((_sq, piece) => isType(piece, ROOK)) },
);
