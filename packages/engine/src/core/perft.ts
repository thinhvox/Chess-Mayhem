import {
  FLAG_CAPTURE,
  FLAG_CASTLE_KING,
  FLAG_CASTLE_QUEEN,
  FLAG_EN_PASSANT,
  FLAG_PROMOTION,
} from './constants.js';
import { generateLegalMoves, hasLegalMove } from './movegen.js';
import { isInCheck, makeMove, unmakeMove, type Position } from './position.js';
import { moveToUci } from './notation.js';

/** Counts leaf nodes of the legal move tree to `depth` (standard perft). */
export function perft(pos: Position, depth: number): number {
  if (depth === 0) return 1;
  const moves = generateLegalMoves(pos);
  if (depth === 1) return moves.length;
  let nodes = 0;
  for (const m of moves) {
    const undo = makeMove(pos, m);
    nodes += perft(pos, depth - 1);
    unmakeMove(pos, m, undo);
  }
  return nodes;
}

/** Perft split by root move, useful to locate move generation bugs. */
export function perftDivide(pos: Position, depth: number): Map<string, number> {
  const result = new Map<string, number>();
  for (const m of generateLegalMoves(pos)) {
    const undo = makeMove(pos, m);
    result.set(moveToUci(m), perft(pos, depth - 1));
    unmakeMove(pos, m, undo);
  }
  return result;
}

export interface PerftStats {
  nodes: number;
  captures: number;
  enPassant: number;
  castles: number;
  promotions: number;
  checks: number;
  checkmates: number;
}

/** Perft with per-leaf move statistics, comparable to the published perft tables. */
export function perftStats(pos: Position, depth: number): PerftStats {
  const stats: PerftStats = {
    nodes: 0,
    captures: 0,
    enPassant: 0,
    castles: 0,
    promotions: 0,
    checks: 0,
    checkmates: 0,
  };
  const walk = (d: number): void => {
    for (const m of generateLegalMoves(pos)) {
      const undo = makeMove(pos, m);
      if (d === 1) {
        stats.nodes++;
        if (m.flags & FLAG_CAPTURE) stats.captures++;
        if (m.flags & FLAG_EN_PASSANT) stats.enPassant++;
        if (m.flags & (FLAG_CASTLE_KING | FLAG_CASTLE_QUEEN)) stats.castles++;
        if (m.flags & FLAG_PROMOTION) stats.promotions++;
        if (isInCheck(pos)) {
          stats.checks++;
          if (!hasLegalMove(pos)) stats.checkmates++;
        }
      } else {
        walk(d - 1);
      }
      unmakeMove(pos, m, undo);
    }
  };
  if (depth > 0) walk(depth);
  else stats.nodes = 1;
  return stats;
}
