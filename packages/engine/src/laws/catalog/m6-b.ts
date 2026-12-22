/** L-031 → L-050 (LAWS.md "Bộ luật M6", PLAN-M6 E-01). */
import {
  BISHOP,
  FLAG_CASTLE_KING,
  FLAG_CASTLE_QUEEN,
  KING,
  KING_OFFSETS,
  KNIGHT,
  PAWN,
  QUEEN,
  ROOK,
  ROOK_DIRS,
  colorOf,
  fileOf,
  onBoard,
  rankOf,
  typeOf,
  type ColorCode,
} from '../../core/constants.js';
import { kingSquare } from '../../core/position.js';
import { bothSides, capture, capturedSquare, countOf, kingDistance, squaresOf } from '../board.js';
import type { LawDefinition } from '../types.js';
import {
  anyPiece,
  captureLeaps,
  forbid,
  forward,
  hasType,
  isLastRank,
  isLight,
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

const isType = (piece: number, ...types: number[]): boolean => types.includes(typeOf(piece));
const nonKingCount = (board: Int8Array, c: ColorCode): number =>
  [PAWN, KNIGHT, BISHOP, ROOK, QUEEN].reduce((n, t) => n + countOf(board, c, t), 0);
const CASTLE = FLAG_CASTLE_KING | FLAG_CASTLE_QUEEN;

/** A piece of its own colour's pawn stands diagonally behind it (the pawn defends it). */
function pawnDefended(board: Int8Array, sq: number, c: ColorCode): boolean {
  for (const side of [-1, 1]) {
    const s = sq - forward(c) + side;
    if (onBoard(s) && board[s] === (c | PAWN)) return true;
  }
  return false;
}

export const PAWN_ESCORT = law(
  'L-031',
  { category: 'defense', rarity: 'rare', power: 3, duration: 4, priority: 200 },
  (pos) =>
    bothSides((c) =>
      anyPiece(
        pos.board,
        (sq, p) => colorOf(p) === c && !isType(p, KING) && pawnDefended(pos.board, sq, c),
      ),
    ),
  { allowMove: protect((sq, piece, board) => pawnDefended(board, sq, colorOf(piece))) },
);

export const KNIGHT_SHIELD = law(
  'L-032',
  { category: 'defense', rarity: 'common', power: 1, duration: 5, priority: 200 },
  (pos) => bothSides(hasType(pos.board, KNIGHT)),
  {
    allowMove: forbid(
      (_p, m) => m.captured !== 0 && isType(m.captured, KNIGHT) && isType(m.piece, PAWN),
    ),
  },
);

export const LONG_PAWN_STRIKE = law(
  'L-033',
  { category: 'offense', rarity: 'uncommon', power: 3, duration: 3, priority: 100 },
  (pos) => bothSides(hasType(pos.board, PAWN)),
  captureLeaps(
    PAWN,
    (by) => [2 * (forward(by) + 1), 2 * (forward(by) - 1)],
    (from, to, board, by) => board[(from + to) / 2] === 0 && !isLastRank(to, by),
  ),
);

export const KING_LUNGE = law(
  'L-034',
  { category: 'offense', rarity: 'rare', power: 3, duration: 3, priority: 100 },
  () => true,
  captureLeaps(
    KING,
    () => KING_OFFSETS.map((d) => 2 * d),
    (from, to, board) => onBoard((from + to) / 2) && board[(from + to) / 2] === 0,
  ),
);

/** L-035: rook captures that pass through exactly one piece of the rook's own colour. */
export const ROOK_PIERCE = law(
  'L-035',
  { category: 'offense', rarity: 'rare', power: 4, duration: 3, priority: 100 },
  (pos) => bothSides(hasType(pos.board, ROOK)),
  {
    addMoves: (pos, out) => {
      const us = pos.turn;
      for (const sq of squaresOf(pos.board, us, ROOK)) {
        for (const d of ROOK_DIRS) {
          let passed = false;
          for (let t = sq + d; onBoard(t); t += d) {
            const p = pos.board[t]!;
            if (p === 0) continue;
            if (colorOf(p) === us && !passed) {
              passed = true;
              continue;
            }
            if (passed && colorOf(p) !== us && typeOf(p) !== KING)
              out.push(capture(sq, t, us | ROOK, p));
            break;
          }
        }
      }
    },
    extraAttack: (board, sq, by) => {
      for (const d of ROOK_DIRS) {
        let ownBetween = 0;
        for (let s = sq + d; onBoard(s); s += d) {
          const p = board[s]!;
          if (p === 0) continue;
          if (p === (by | ROOK) && ownBetween === 1) return true;
          if (colorOf(p) === by && ownBetween === 0) {
            ownBetween = 1;
            continue;
          }
          break;
        }
      }
      return false;
    },
  },
  ['L-047'],
);

export const PAWN_RAM = law(
  'L-036',
  { category: 'offense', rarity: 'common', power: 2, duration: 3, priority: 100 },
  (pos) => bothSides(hasType(pos.board, PAWN)),
  captureLeaps(
    PAWN,
    (by) => [forward(by)],
    (_from, to, _board, by) => !isLastRank(to, by),
  ),
);

export const BISHOP_LANCE = law(
  'L-037',
  { category: 'offense', rarity: 'uncommon', power: 3, duration: 4, priority: 100 },
  (pos) => bothSides(hasType(pos.board, BISHOP)),
  // Conservative G-10: a bishop that also captures orthogonally reaches both square colours.
  { ...captureLeaps(BISHOP, () => ROOK_DIRS), material: { bishopsAsMajor: true } },
);

const onEdgeFile = (sq: number): boolean => fileOf(sq) === 0 || fileOf(sq) === 7;

export const NARROW_BOARD = law(
  'L-038',
  { category: 'board', rarity: 'rare', power: 3, duration: 3, priority: 200 },
  () => true,
  { allowMove: forbid((_p, m) => onEdgeFile(m.to)) },
);

export const BORDER_LINE = law(
  'L-039',
  { category: 'board', rarity: 'rare', power: 3, duration: 3, priority: 200 },
  () => true,
  {
    allowMove: forbid((_p, m) => {
      if (isType(m.piece, KING)) return false;
      const c = colorOf(m.piece);
      return relRank(m.from, c) <= 3 && relRank(m.to, c) >= 4;
    }),
  },
);

export const LIGHT_SQUARE_PEACE = law(
  'L-040',
  { category: 'board', rarity: 'uncommon', power: 3, duration: 4, priority: 200 },
  () => true,
  { allowMove: forbid((_p, m) => m.captured !== 0 && isLight(capturedSquare(m))) },
);

const pawnsAtMost = (board: Int8Array, c: ColorCode, rel: number): boolean =>
  squaresOf(board, c, PAWN).every((sq) => relRank(sq, c) <= rel);

export const DEEP_PAWN = law(
  'L-041',
  { category: 'win_draw', rarity: 'very_rare', power: 5, duration: 4, priority: 300 },
  (pos) => bothSides((c) => hasType(pos.board, PAWN)(c) && pawnsAtMost(pos.board, c, 3)),
  { winReason: 'deep_pawn', win: (pos, mover) => !pawnsAtMost(pos.board, mover, 5) },
);

export const ROYAL_MARCH = law(
  'L-042',
  { category: 'win_draw', rarity: 'very_rare', power: 5, duration: 4, priority: 300 },
  (pos) => bothSides((c) => relRank(kingSquare(pos, c), c) <= 1),
  { winReason: 'royal_march', win: (pos, mover) => relRank(kingSquare(pos, mover), mover) >= 4 },
);

export const QUEEN_HUNT = law(
  'L-043',
  { category: 'win_draw', rarity: 'very_rare', power: 5, duration: 3, priority: 300 },
  (pos) => bothSides(hasType(pos.board, QUEEN)),
  {
    winReason: 'queen_hunt',
    win: (pos, mover) => countOf(pos.board, (mover ^ 8) as ColorCode, QUEEN) === 0,
  },
);

export const KNIGHTLY_PROMOTION = law(
  'L-044',
  { category: 'other', rarity: 'uncommon', power: 2, duration: 5, priority: 200 },
  (pos) => bothSides(hasType(pos.board, PAWN)),
  { allowMove: forbid((_p, m) => m.promotion !== 0 && m.promotion !== KNIGHT) },
);

export const NO_CASTLING = law(
  'L-045',
  { category: 'other', rarity: 'common', power: 1, duration: 5, priority: 200 },
  (pos) => pos.castling !== 0,
  { allowMove: forbid((_p, m) => (m.flags & CASTLE) !== 0) },
);

export const PAWN_LOCK = law(
  'L-046',
  { category: 'movement', rarity: 'common', power: 1, duration: 5, priority: 200 },
  (pos) => bothSides((c) => squaresOf(pos.board, c, PAWN).some((sq) => relRank(sq, c) === 1)),
  {
    allowMove: forbid(
      (_p, m) => isType(m.piece, PAWN) && Math.abs(rankOf(m.to) - rankOf(m.from)) === 2,
    ),
  },
  ['L-001'],
);

export const SLEEPING_ROOKS = law(
  'L-047',
  { category: 'other', rarity: 'common', power: 2, duration: 3, priority: 200 },
  (pos) => bothSides(hasType(pos.board, ROOK)),
  // Castling moves a rook too, so it is not allowed either. Rooks still attack (G-03).
  { allowMove: forbid((_p, m) => isType(m.piece, ROOK) || (m.flags & CASTLE) !== 0) },
  ['L-009', 'L-012', 'L-016', 'L-035'],
);

export const SHORT_REACH = law(
  'L-048',
  { category: 'movement', rarity: 'uncommon', power: 3, duration: 3, priority: 200 },
  (pos) => bothSides((c) => [BISHOP, ROOK, QUEEN].some((t) => countOf(pos.board, c, t) > 0)),
  {
    allowMove: forbid(
      (_p, m) => isType(m.piece, BISHOP, ROOK, QUEEN) && kingDistance(m.from, m.to) > 2,
    ),
  },
);

export const DIAGONAL_KINGS = law(
  'L-049',
  { category: 'movement', rarity: 'common', power: 1, duration: 4, priority: 200 },
  () => true,
  {
    allowMove: forbid(
      (_p, m) =>
        isType(m.piece, KING) &&
        (m.flags & CASTLE) === 0 &&
        (fileOf(m.from) === fileOf(m.to) || rankOf(m.from) === rankOf(m.to)),
    ),
  },
);

export const BARE_KING = law(
  'L-050',
  { category: 'win_draw', rarity: 'very_rare', power: 4, duration: 5, priority: 300 },
  (pos) => {
    const w = nonKingCount(pos.board, 0);
    const b = nonKingCount(pos.board, 8);
    return w > 0 && b > 0 && Math.min(w, b) <= 3;
  },
  {
    winReason: 'bare_king',
    win: (pos, mover) => nonKingCount(pos.board, (mover ^ 8) as ColorCode) === 0,
  },
);
