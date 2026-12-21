import {
  BISHOP,
  KING,
  KNIGHT,
  PAWN,
  WHITE,
  colorOf,
  fileOf,
  rankOf,
  squareName,
  typeOf,
  type ColorCode,
} from './constants.js';
import { castlingString, placementString } from './fen.js';
import { generateLegalMoves, hasLegalMove } from './movegen.js';
import { isInCheck, type Position } from './position.js';

export type PositionStatus =
  'ongoing' | 'checkmate' | 'stalemate' | 'insufficient_material' | 'fifty_move_rule';

/**
 * Status determined by the position alone (repetition needs the game history; see Game).
 * Order of precedence: checkmate, stalemate, insufficient material, fifty-move rule.
 * Checkmate on the move that reaches the 50-move limit therefore still counts as checkmate.
 */
export function positionStatus(pos: Position): PositionStatus {
  if (!hasLegalMove(pos)) return isInCheck(pos) ? 'checkmate' : 'stalemate';
  if (isInsufficientMaterial(pos)) return 'insufficient_material';
  if (pos.halfmove >= 100) return 'fifty_move_rule';
  return 'ongoing';
}

interface Material {
  kings: number;
  knights: number;
  bishops: number;
  others: number; // pawns, rooks, queens
  bishopSquareColors: Set<number>;
}

function material(pos: Position, color: ColorCode): Material {
  const m: Material = {
    kings: 0,
    knights: 0,
    bishops: 0,
    others: 0,
    bishopSquareColors: new Set(),
  };
  for (let sq = 0; sq < 128; sq++) {
    if (sq & 0x88) {
      sq += 7;
      continue;
    }
    const p = pos.board[sq]!;
    if (p === 0 || colorOf(p) !== color) continue;
    const t = typeOf(p);
    if (t === KING) m.kings++;
    else if (t === KNIGHT) m.knights++;
    else if (t === BISHOP) {
      m.bishops++;
      m.bishopSquareColors.add((fileOf(sq) + rankOf(sq)) & 1);
    } else m.others++;
  }
  return m;
}

/**
 * True if `color` cannot possibly checkmate the opponent by any sequence of legal moves
 * (used for the timeout exception, FIDE 6.9, and for automatic insufficient-material draws).
 *
 * Rules (conservative — when in doubt, mate is considered possible):
 * - Only a king: cannot mate.
 * - King + exactly one knight: cannot mate only if the opponent has a bare king.
 * - King + bishops all on one square color (no knights/pawns/rooks/queens): cannot mate only if
 *   the opponent has nothing but a king and bishops on that same square color.
 */
export function cannotCheckmate(pos: Position, color: ColorCode): boolean {
  const us = material(pos, color);
  const them = material(pos, (color ^ 8) as ColorCode);
  if (us.others > 0) return false;
  if (us.knights === 0 && us.bishops === 0) return true;
  const themBare = them.others === 0 && them.knights === 0 && them.bishops === 0;
  if (us.knights === 1 && us.bishops === 0) return themBare;
  if (us.knights === 0 && us.bishopSquareColors.size === 1) {
    if (them.others > 0 || them.knights > 0) return false;
    if (them.bishops === 0) return true;
    const [shade] = us.bishopSquareColors;
    return them.bishopSquareColors.size === 1 && them.bishopSquareColors.has(shade!);
  }
  return false;
}

/** Neither side can checkmate: automatic draw. */
export function isInsufficientMaterial(pos: Position): boolean {
  return cannotCheckmate(pos, WHITE) && cannotCheckmate(pos, (WHITE ^ 8) as ColorCode);
}

/**
 * Key identifying a position for repetition (FIDE 9.2): piece placement, side to move,
 * castling rights and en passant square — the latter only if an en passant capture is legal.
 */
export function repetitionKey(pos: Position): string {
  let ep = '-';
  if (pos.ep >= 0) {
    const canCapture = generateLegalMoves(pos).some(
      (m) => m.to === pos.ep && typeOf(m.piece) === PAWN && m.captured !== 0,
    );
    if (canCapture) ep = squareName(pos.ep);
  }
  return `${placementString(pos)} ${pos.turn === WHITE ? 'w' : 'b'} ${castlingString(pos.castling)} ${ep}`;
}
