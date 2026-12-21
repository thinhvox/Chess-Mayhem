import {
  BISHOP,
  BISHOP_DIRS,
  CASTLE_BK,
  CASTLE_BQ,
  CASTLE_WK,
  CASTLE_WQ,
  FLAG_CAPTURE,
  FLAG_CASTLE_KING,
  FLAG_CASTLE_QUEEN,
  FLAG_DOUBLE_PUSH,
  FLAG_EN_PASSANT,
  FLAG_PROMOTION,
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
  rankOf,
  typeOf,
} from './constants.js';
import type { RuleSet } from './ruleset.js';
import {
  isAttacked,
  isInCheck,
  makeMove,
  unmakeMove,
  type Move,
  type Position,
} from './position.js';

const PROMOTION_TYPES = [QUEEN, ROOK, BISHOP, KNIGHT] as const;
const QUEEN_DIRS = [...BISHOP_DIRS, ...ROOK_DIRS] as const;

function addPawnMove(
  out: Move[],
  from: number,
  to: number,
  piece: number,
  captured: number,
  flags: number,
): void {
  const targetRank = rankOf(to);
  if (targetRank === 7 || targetRank === 0) {
    for (const promotion of PROMOTION_TYPES) {
      out.push({ from, to, piece, captured, promotion, flags: flags | FLAG_PROMOTION });
    }
  } else {
    out.push({ from, to, piece, captured, promotion: 0, flags });
  }
}

function addStep(out: Move[], b: Int8Array, from: number, to: number, piece: number): void {
  const target = b[to]!;
  if (target === 0) {
    out.push({ from, to, piece, captured: 0, promotion: 0, flags: 0 });
  } else if (colorOf(target) !== colorOf(piece)) {
    out.push({ from, to, piece, captured: target, promotion: 0, flags: FLAG_CAPTURE });
  }
}

/**
 * Generates pseudo-legal moves for the side to move: moves that follow piece movement rules
 * but may leave the own king in check. Castling is generated only when fully legal.
 */
export function generatePseudoMoves(pos: Position, out: Move[] = [], rules?: RuleSet): Move[] {
  const b = pos.board;
  const us = pos.turn;
  const them = opposite(us);

  for (let sq = 0; sq < 128; sq++) {
    if (sq & 0x88) {
      sq += 7;
      continue;
    }
    const piece = b[sq]!;
    if (piece === 0 || colorOf(piece) !== us) continue;

    switch (typeOf(piece)) {
      case PAWN: {
        const dir = us === WHITE ? 16 : -16;
        const startRank = us === WHITE ? 1 : 6;
        const one = sq + dir;
        if (onBoard(one) && b[one] === 0) {
          addPawnMove(out, sq, one, piece, 0, 0);
          const two = one + dir;
          if (rankOf(sq) === startRank && b[two] === 0) {
            out.push({
              from: sq,
              to: two,
              piece,
              captured: 0,
              promotion: 0,
              flags: FLAG_DOUBLE_PUSH,
            });
          }
        }
        for (const side of [-1, 1]) {
          const t = sq + dir + side;
          if (!onBoard(t)) continue;
          const target = b[t]!;
          if (target !== 0 && colorOf(target) === them) {
            addPawnMove(out, sq, t, piece, target, FLAG_CAPTURE);
          } else if (t === pos.ep && target === 0) {
            out.push({
              from: sq,
              to: t,
              piece,
              captured: them | PAWN,
              promotion: 0,
              flags: FLAG_CAPTURE | FLAG_EN_PASSANT,
            });
          }
        }
        break;
      }
      case KNIGHT:
        for (const o of KNIGHT_OFFSETS) {
          const t = sq + o;
          if (onBoard(t)) addStep(out, b, sq, t, piece);
        }
        break;
      case BISHOP:
      case ROOK:
      case QUEEN: {
        const type = typeOf(piece);
        const dirs = type === BISHOP ? BISHOP_DIRS : type === ROOK ? ROOK_DIRS : QUEEN_DIRS;
        for (const d of dirs) {
          let t = sq + d;
          while (onBoard(t)) {
            const target = b[t]!;
            if (target === 0) {
              out.push({ from: sq, to: t, piece, captured: 0, promotion: 0, flags: 0 });
            } else {
              if (colorOf(target) === them) {
                out.push({
                  from: sq,
                  to: t,
                  piece,
                  captured: target,
                  promotion: 0,
                  flags: FLAG_CAPTURE,
                });
              }
              break;
            }
            t += d;
          }
        }
        break;
      }
      case KING:
        for (const o of KING_OFFSETS) {
          const t = sq + o;
          if (onBoard(t)) addStep(out, b, sq, t, piece);
        }
        generateCastling(pos, sq, piece, out, rules);
        break;
    }
  }
  return out;
}

function generateCastling(
  pos: Position,
  kingSq: number,
  king: number,
  out: Move[],
  rules: RuleSet | undefined,
): void {
  const us = pos.turn;
  const them = opposite(us);
  const b = pos.board;
  const base = us === WHITE ? 0x00 : 0x70;
  const kingSide = us === WHITE ? CASTLE_WK : CASTLE_BK;
  const queenSide = us === WHITE ? CASTLE_WQ : CASTLE_BQ;
  const rook = us | ROOK;
  if (kingSq !== base + 4 || (pos.castling & (kingSide | queenSide)) === 0) return;
  if (isAttacked(b, kingSq, them, rules)) return;

  if (
    pos.castling & kingSide &&
    b[base + 7] === rook &&
    b[base + 5] === 0 &&
    b[base + 6] === 0 &&
    !isAttacked(b, base + 5, them, rules) &&
    !isAttacked(b, base + 6, them, rules)
  ) {
    out.push({
      from: kingSq,
      to: base + 6,
      piece: king,
      captured: 0,
      promotion: 0,
      flags: FLAG_CASTLE_KING,
    });
  }
  if (
    pos.castling & queenSide &&
    b[base] === rook &&
    b[base + 1] === 0 &&
    b[base + 2] === 0 &&
    b[base + 3] === 0 &&
    !isAttacked(b, base + 3, them, rules) &&
    !isAttacked(b, base + 2, them, rules)
  ) {
    out.push({
      from: kingSq,
      to: base + 2,
      piece: king,
      captured: 0,
      promotion: 0,
      flags: FLAG_CASTLE_QUEEN,
    });
  }
}

const moveKey = (m: Move): number => m.from | (m.to << 7) | (m.promotion << 14);

/**
 * Pseudo-legal moves under the rules in force. Pipeline (ARCHITECTURE §4, LAWS G-09):
 * standard moves → moves added by laws (band 100, duplicates dropped) → moves forbidden by laws
 * removed (band 200). King safety is checked afterwards by the callers.
 */
export function generateRuleMoves(pos: Position, rules?: RuleSet): Move[] {
  const moves = generatePseudoMoves(pos, [], rules);
  if (!rules) return moves;
  if (rules.addMoves.length > 0) {
    const standardCount = moves.length;
    for (const add of rules.addMoves) add(pos, moves);
    if (moves.length > standardCount) {
      const seen = new Set<number>();
      let w = 0;
      for (const m of moves) {
        const k = moveKey(m);
        if (seen.has(k)) continue;
        seen.add(k);
        moves[w++] = m;
      }
      moves.length = w;
    }
  }
  if (rules.allowMove.length === 0) return moves;
  return moves.filter((m) => rules.allowMove.every((allow) => allow(pos, m)));
}

/** Generates all legal moves for the side to move (under `rules`, standard chess if omitted). */
export function generateLegalMoves(pos: Position, rules?: RuleSet): Move[] {
  const legal: Move[] = [];
  const us = pos.turn;
  for (const move of generateRuleMoves(pos, rules)) {
    const undo = makeMove(pos, move);
    if (!isInCheck(pos, us, rules)) legal.push(move);
    unmakeMove(pos, move, undo);
  }
  return legal;
}

/** True if the side to move has at least one legal move. */
export function hasLegalMove(pos: Position, rules?: RuleSet): boolean {
  const us = pos.turn;
  for (const move of generateRuleMoves(pos, rules)) {
    const undo = makeMove(pos, move);
    const ok = !isInCheck(pos, us, rules);
    unmakeMove(pos, move, undo);
    if (ok) return true;
  }
  return false;
}
