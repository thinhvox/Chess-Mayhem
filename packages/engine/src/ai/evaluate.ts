import {
  BLACK,
  KING,
  PAWN,
  WHITE,
  colorOf,
  fileOf,
  rankOf,
  typeOf,
  type ColorCode,
} from '../core/constants.js';
import { generateRuleMoves } from '../core/movegen.js';
import type { Position } from '../core/position.js';
import type { RuleSet } from '../core/ruleset.js';

/** Centipawn values indexed by piece type (1 = pawn … 6 = king). */
export const PIECE_VALUE = [0, 100, 320, 330, 500, 900, 0] as const;

/** Non-pawn material above which the king should hide (middlegame). */
const ENDGAME_MATERIAL = 1_300;

// Square tables built from simple formulas (from White's point of view; mirrored for Black).
const centre = (sq: number): number => {
  const f = fileOf(sq);
  const r = rankOf(sq);
  // 0 at the edge … 3 in the centre, for each axis.
  return Math.min(f, 7 - f) + Math.min(r, 7 - r);
};
const table = (fn: (sq: number) => number): Int16Array => {
  const t = new Int16Array(128);
  for (let sq = 0; sq < 128; sq++) if ((sq & 0x88) === 0) t[sq] = Math.round(fn(sq));
  return t;
};
const PAWN_T = table((sq) => {
  const r = rankOf(sq);
  const f = fileOf(sq);
  const central = f >= 2 && f <= 5 ? 1 : 0;
  return (r - 1) * 6 + (r >= 3 && central ? 10 : 0) + (r === 6 ? 30 : 0);
});
const KNIGHT_T = table((sq) => centre(sq) * 8 - 24);
const BISHOP_T = table((sq) => centre(sq) * 4 - 10);
const ROOK_T = table(
  (sq) => (rankOf(sq) === 6 ? 20 : 0) + (fileOf(sq) === 3 || fileOf(sq) === 4 ? 5 : 0),
);
const QUEEN_T = table((sq) => centre(sq) * 2 - 5);
const KING_MID_T = table((sq) => {
  const r = rankOf(sq);
  const f = fileOf(sq);
  return (r === 0 ? 10 : -15 * r) + (f <= 2 || f >= 6 ? 15 : -10);
});
const KING_END_T = table((sq) => centre(sq) * 10 - 30);
const TABLES = [null, PAWN_T, KNIGHT_T, BISHOP_T, ROOK_T, QUEEN_T] as const;

/** Mirrors a square vertically (Black's tables are White's, flipped). */
const mirror = (sq: number): number => (7 - rankOf(sq)) * 16 + fileOf(sq);

export interface EvalOptions {
  /** Adds a mobility term counted under the rules in force (Hard): sees what laws give. */
  readonly mobility: boolean;
}

/** Static evaluation in centipawns from the point of view of the side to move. */
export function evaluate(pos: Position, rules: RuleSet | undefined, opts: EvalOptions): number {
  const b = pos.board;
  let score = 0; // White's point of view
  let nonPawn = 0;
  for (let sq = 0; sq < 128; sq++) {
    if (sq & 0x88) {
      sq += 7;
      continue;
    }
    const p = b[sq]!;
    if (p === 0) continue;
    const t = typeOf(p);
    if (t !== PAWN && t !== KING) nonPawn += PIECE_VALUE[t]!;
  }
  const endgame = nonPawn <= ENDGAME_MATERIAL;
  for (let sq = 0; sq < 128; sq++) {
    if (sq & 0x88) {
      sq += 7;
      continue;
    }
    const p = b[sq]!;
    if (p === 0) continue;
    const t = typeOf(p);
    const white = colorOf(p) === WHITE;
    const s = white ? sq : mirror(sq);
    let v = PIECE_VALUE[t]!;
    if (t === KING) v += (endgame ? KING_END_T : KING_MID_T)[s]!;
    else v += TABLES[t as 1 | 2 | 3 | 4 | 5]![s]!;
    score += white ? v : -v;
  }
  if (opts.mobility) score += 3 * (mobility(pos, rules, WHITE) - mobility(pos, rules, BLACK));
  return pos.turn === WHITE ? score : -score;
}

/** Number of pseudo-legal moves of `color` under the rules in force. */
function mobility(pos: Position, rules: RuleSet | undefined, color: ColorCode): number {
  const turn = pos.turn;
  const ep = pos.ep;
  pos.turn = color;
  if (color !== turn) pos.ep = -1;
  const n = generateRuleMoves(pos, rules).length;
  pos.turn = turn;
  pos.ep = ep;
  return n;
}

/** Ordering value of a capture: most valuable victim, least valuable attacker (MVV-LVA). */
export function captureOrder(captured: number, piece: number, promotion: number): number {
  return (
    (captured ? PIECE_VALUE[typeOf(captured)]! * 10 - PIECE_VALUE[typeOf(piece)]! / 10 : 0) +
    (promotion ? PIECE_VALUE[promotion]! * 10 : 0)
  );
}
