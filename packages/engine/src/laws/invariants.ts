import { BLACK, KING, PAWN, WHITE, rankOf, typeOf, colorOf } from '../core/constants.js';
import { isInCheck, type Position } from '../core/position.js';
import type { RuleSet } from '../core/ruleset.js';

/**
 * Board invariants that must hold after every move under any combination of laws
 * (ARCHITECTURE §5): exactly one king per side (and the king index agrees), no pawn on the first
 * or last rank, and the side that just moved is not in check. Returns the violations found.
 */
export function invariantViolations(pos: Position, rules?: RuleSet): string[] {
  const problems: string[] = [];
  const kings = { [WHITE]: [] as number[], [BLACK]: [] as number[] };
  for (let sq = 0; sq < 128; sq++) {
    if (sq & 0x88) {
      sq += 7;
      continue;
    }
    const p = pos.board[sq]!;
    if (p === 0) continue;
    if (typeOf(p) === KING) kings[colorOf(p)].push(sq);
    if (typeOf(p) === PAWN && (rankOf(sq) === 0 || rankOf(sq) === 7)) {
      problems.push(`pawn on back rank at ${sq}`);
    }
  }
  if (kings[WHITE].length !== 1 || kings[BLACK].length !== 1) problems.push('king count');
  else if (kings[WHITE][0] !== pos.kings[0] || kings[BLACK][0] !== pos.kings[1]) {
    problems.push('king index');
  }
  if (problems.length === 0 && isInCheck(pos, (pos.turn ^ 8) as 0 | 8, rules)) {
    problems.push('side that just moved is in check');
  }
  return problems;
}
