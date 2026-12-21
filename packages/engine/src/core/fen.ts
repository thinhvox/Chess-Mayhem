import {
  BLACK,
  CASTLE_BK,
  CASTLE_BQ,
  CASTLE_WK,
  CASTLE_WQ,
  CHAR_TO_TYPE,
  KING,
  PAWN,
  PIECE_CHARS,
  ROOK,
  WHITE,
  colorOf,
  makeSquare,
  opposite,
  parseSquare,
  rankOf,
  squareName,
  typeOf,
} from './constants.js';
import { EngineError } from './errors.js';
import { emptyPosition, isInCheck, type Position } from './position.js';

export const START_FEN = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1';

/**
 * Parses and validates a FEN string. Throws EngineError with a FEN_* code if invalid.
 * Accepts 4 fields (counters default to "0 1") or the full 6 fields.
 */
export function parseFen(fen: string): Position {
  const fields = fen.trim().split(/\s+/);
  if (fields.length !== 4 && fields.length !== 6) throw new EngineError('FEN_INVALID_FORMAT');
  const [placement, turn, castling, ep, half = '0', full = '1'] = fields as [
    string,
    string,
    string,
    string,
    string?,
    string?,
  ];
  const pos = emptyPosition();

  // Placement
  const ranks = placement.split('/');
  if (ranks.length !== 8) throw new EngineError('FEN_INVALID_PLACEMENT');
  let whiteKings = 0;
  let blackKings = 0;
  ranks.forEach((row, i) => {
    const rank = 7 - i;
    let file = 0;
    for (const ch of row) {
      if (ch >= '1' && ch <= '8') {
        file += Number(ch);
      } else {
        const type = CHAR_TO_TYPE[ch.toLowerCase()];
        if (type === undefined || file > 7) throw new EngineError('FEN_INVALID_PLACEMENT');
        const color = ch === ch.toUpperCase() ? WHITE : BLACK;
        const sq = makeSquare(file, rank);
        pos.board[sq] = color | type;
        if (type === KING) {
          if (color === WHITE) whiteKings++;
          else blackKings++;
          pos.kings[color >> 3] = sq;
        }
        if (type === PAWN && (rank === 0 || rank === 7)) {
          throw new EngineError('FEN_PAWN_ON_BACK_RANK');
        }
        file++;
      }
      if (file > 8) throw new EngineError('FEN_INVALID_PLACEMENT');
    }
    if (file !== 8) throw new EngineError('FEN_INVALID_PLACEMENT');
  });
  if (whiteKings !== 1 || blackKings !== 1) throw new EngineError('FEN_INVALID_KINGS');

  // Side to move
  if (turn !== 'w' && turn !== 'b') throw new EngineError('FEN_INVALID_TURN');
  pos.turn = turn === 'w' ? WHITE : BLACK;

  // Castling
  if (castling !== '-') {
    if (!/^(K?Q?k?q?)$/.test(castling) || castling.length === 0) {
      throw new EngineError('FEN_INVALID_CASTLING');
    }
    const rights: Array<[string, number, number, number]> = [
      ['K', CASTLE_WK, 0x04, 0x07],
      ['Q', CASTLE_WQ, 0x04, 0x00],
      ['k', CASTLE_BK, 0x74, 0x77],
      ['q', CASTLE_BQ, 0x74, 0x70],
    ];
    for (const [ch, bit, kingSq, rookSq] of rights) {
      if (!castling.includes(ch)) continue;
      const color = ch === ch.toUpperCase() ? WHITE : BLACK;
      if (pos.board[kingSq] !== (color | KING) || pos.board[rookSq] !== (color | ROOK)) {
        throw new EngineError('FEN_INVALID_CASTLING');
      }
      pos.castling |= bit;
    }
  }

  // En passant
  if (ep !== '-') {
    const sq = parseSquare(ep);
    const expectedRank = pos.turn === WHITE ? 5 : 2;
    if (sq < 0 || rankOf(sq) !== expectedRank || pos.board[sq] !== 0) {
      throw new EngineError('FEN_INVALID_EN_PASSANT');
    }
    const them = opposite(pos.turn);
    const pawnSq = pos.turn === WHITE ? sq - 16 : sq + 16;
    const originSq = pos.turn === WHITE ? sq + 16 : sq - 16;
    if (pos.board[pawnSq] !== (them | PAWN) || pos.board[originSq] !== 0) {
      throw new EngineError('FEN_INVALID_EN_PASSANT');
    }
    pos.ep = sq;
  }

  // Counters
  if (!/^\d+$/.test(half) || !/^\d+$/.test(full) || Number(full) < 1) {
    throw new EngineError('FEN_INVALID_COUNTERS');
  }
  pos.halfmove = Number(half);
  pos.fullmove = Number(full);

  // The side that just moved cannot be in check.
  if (isInCheck(pos, opposite(pos.turn))) throw new EngineError('FEN_OPPONENT_IN_CHECK');

  return pos;
}

export function placementString(pos: Position): string {
  const rows: string[] = [];
  for (let rank = 7; rank >= 0; rank--) {
    let row = '';
    let empty = 0;
    for (let file = 0; file < 8; file++) {
      const p = pos.board[makeSquare(file, rank)]!;
      if (p === 0) {
        empty++;
        continue;
      }
      if (empty) {
        row += String(empty);
        empty = 0;
      }
      const ch = PIECE_CHARS[typeOf(p)]!;
      row += colorOf(p) === WHITE ? ch.toUpperCase() : ch;
    }
    if (empty) row += String(empty);
    rows.push(row);
  }
  return rows.join('/');
}

export function castlingString(castling: number): string {
  let s = '';
  if (castling & CASTLE_WK) s += 'K';
  if (castling & CASTLE_WQ) s += 'Q';
  if (castling & CASTLE_BK) s += 'k';
  if (castling & CASTLE_BQ) s += 'q';
  return s || '-';
}

export function toFen(pos: Position): string {
  return [
    placementString(pos),
    pos.turn === WHITE ? 'w' : 'b',
    castlingString(pos.castling),
    pos.ep >= 0 ? squareName(pos.ep) : '-',
    String(pos.halfmove),
    String(pos.fullmove),
  ].join(' ');
}
