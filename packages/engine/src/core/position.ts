import {
  BISHOP,
  BISHOP_DIRS,
  BLACK,
  CASTLE_MASK,
  FLAG_CASTLE_KING,
  FLAG_CASTLE_QUEEN,
  FLAG_DOUBLE_PUSH,
  FLAG_EN_PASSANT,
  FLAG_KEEP_HALFMOVE,
  KING,
  KING_OFFSETS,
  KNIGHT,
  KNIGHT_OFFSETS,
  PAWN,
  QUEEN,
  ROOK,
  ROOK_DIRS,
  WHITE,
  colorOf,
  onBoard,
  opposite,
  typeOf,
  type ColorCode,
} from './constants.js';
import type { RuleSet } from './ruleset.js';

/** A move in internal (0x88) form. */
export interface Move {
  readonly from: number;
  readonly to: number;
  /** Piece code that moves (color | type). */
  readonly piece: number;
  /** Piece code captured (0 if none). For en passant this is the captured pawn. */
  readonly captured: number;
  /** Promotion piece type (0 if none). */
  readonly promotion: number;
  readonly flags: number;
}

/** Mutable position used by the engine internals. Use clonePosition before sharing. */
export interface Position {
  board: Int8Array;
  turn: ColorCode;
  castling: number;
  /** En passant target square, or -1. */
  ep: number;
  halfmove: number;
  fullmove: number;
  /** King squares indexed by color >> 3 (0 = white, 1 = black). */
  kings: [number, number];
}

export interface Undo {
  readonly castling: number;
  readonly ep: number;
  readonly halfmove: number;
}

export function emptyPosition(): Position {
  return {
    board: new Int8Array(128),
    turn: WHITE,
    castling: 0,
    ep: -1,
    halfmove: 0,
    fullmove: 1,
    kings: [-1, -1],
  };
}

export function clonePosition(pos: Position): Position {
  return {
    board: pos.board.slice(),
    turn: pos.turn,
    castling: pos.castling,
    ep: pos.ep,
    halfmove: pos.halfmove,
    fullmove: pos.fullmove,
    kings: [pos.kings[0], pos.kings[1]],
  };
}

/** True if `sq` is attacked by any piece of color `by`. */
export function isSquareAttacked(board: Int8Array, sq: number, by: ColorCode): boolean {
  // Pawns
  if (by === WHITE) {
    if (onBoard(sq - 15) && board[sq - 15] === (WHITE | PAWN)) return true;
    if (onBoard(sq - 17) && board[sq - 17] === (WHITE | PAWN)) return true;
  } else {
    if (onBoard(sq + 15) && board[sq + 15] === (BLACK | PAWN)) return true;
    if (onBoard(sq + 17) && board[sq + 17] === (BLACK | PAWN)) return true;
  }
  const knight = by | KNIGHT;
  for (const o of KNIGHT_OFFSETS) {
    const t = sq + o;
    if (onBoard(t) && board[t] === knight) return true;
  }
  const king = by | KING;
  for (const o of KING_OFFSETS) {
    const t = sq + o;
    if (onBoard(t) && board[t] === king) return true;
  }
  const bishop = by | BISHOP;
  const rook = by | ROOK;
  const queen = by | QUEEN;
  for (const d of BISHOP_DIRS) {
    let t = sq + d;
    while (onBoard(t)) {
      const p = board[t]!;
      if (p !== 0) {
        if (p === bishop || p === queen) return true;
        break;
      }
      t += d;
    }
  }
  for (const d of ROOK_DIRS) {
    let t = sq + d;
    while (onBoard(t)) {
      const p = board[t]!;
      if (p !== 0) {
        if (p === rook || p === queen) return true;
        break;
      }
      t += d;
    }
  }
  return false;
}

/**
 * True if `sq` is attacked by `by` under the rules in force: standard attacks plus the attacks
 * added by active laws (G-03). Laws that only restrict moves never remove attacks.
 */
export function isAttacked(
  board: Int8Array,
  sq: number,
  by: ColorCode,
  rules: RuleSet | undefined,
): boolean {
  if (isSquareAttacked(board, sq, by)) return true;
  if (rules) for (const extra of rules.extraAttacks) if (extra(board, sq, by)) return true;
  return false;
}

/** Square of the king of `color`. */
export function kingSquare(pos: Position, color: ColorCode): number {
  return color === WHITE ? pos.kings[0] : pos.kings[1];
}

export function isInCheck(pos: Position, color: ColorCode = pos.turn, rules?: RuleSet): boolean {
  return isAttacked(pos.board, kingSquare(pos, color), opposite(color), rules);
}

function castleRookSquares(move: Move): [number, number] {
  // King-side: rook h-file -> f-file. Queen-side: rook a-file -> d-file.
  return move.flags & FLAG_CASTLE_KING ? [move.to + 1, move.to - 1] : [move.to - 2, move.to + 1];
}

/** Applies a pseudo-legal move in place and returns the information needed to undo it. */
export function makeMove(pos: Position, move: Move): Undo {
  const undo: Undo = { castling: pos.castling, ep: pos.ep, halfmove: pos.halfmove };
  const b = pos.board;
  const us = pos.turn;

  b[move.from] = 0;
  if (move.flags & FLAG_EN_PASSANT) {
    b[us === WHITE ? move.to - 16 : move.to + 16] = 0;
  }
  b[move.to] = move.promotion ? us | move.promotion : move.piece;
  if (move.flags & (FLAG_CASTLE_KING | FLAG_CASTLE_QUEEN)) {
    const [rookFrom, rookTo] = castleRookSquares(move);
    b[rookTo] = b[rookFrom]!;
    b[rookFrom] = 0;
  }
  if (typeOf(move.piece) === KING) pos.kings[us >> 3] = move.to;

  pos.castling &= CASTLE_MASK[move.from]! & CASTLE_MASK[move.to]!;
  pos.ep = move.flags & FLAG_DOUBLE_PUSH ? (move.from + move.to) >> 1 : -1;
  const resets =
    (typeOf(move.piece) === PAWN && (move.flags & FLAG_KEEP_HALFMOVE) === 0) || move.captured !== 0;
  pos.halfmove = resets ? 0 : pos.halfmove + 1;
  if (us === BLACK) pos.fullmove++;
  pos.turn = opposite(us);
  return undo;
}

export function unmakeMove(pos: Position, move: Move, undo: Undo): void {
  const b = pos.board;
  const us = colorOf(move.piece);
  pos.turn = us;
  if (us === BLACK) pos.fullmove--;

  b[move.from] = move.piece;
  if (move.flags & FLAG_EN_PASSANT) {
    b[move.to] = 0;
    b[us === WHITE ? move.to - 16 : move.to + 16] = move.captured;
  } else {
    b[move.to] = move.captured;
  }
  if (move.flags & (FLAG_CASTLE_KING | FLAG_CASTLE_QUEEN)) {
    const [rookFrom, rookTo] = castleRookSquares(move);
    b[rookFrom] = b[rookTo]!;
    b[rookTo] = 0;
  }
  if (typeOf(move.piece) === KING) pos.kings[us >> 3] = move.from;

  pos.castling = undo.castling;
  pos.ep = undo.ep;
  pos.halfmove = undo.halfmove;
}
