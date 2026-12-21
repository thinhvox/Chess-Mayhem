import {
  FLAG_CAPTURE,
  FLAG_CASTLE_KING,
  FLAG_CASTLE_QUEEN,
  PAWN,
  PIECE_CHARS,
  fileOf,
  parseSquare,
  rankOf,
  squareName,
  typeOf,
} from './constants.js';
import { generateLegalMoves, hasLegalMove } from './movegen.js';
import { isInCheck, makeMove, unmakeMove, type Move, type Position } from './position.js';
import type { RuleSet } from './ruleset.js';

/** UCI long algebraic notation, e.g. "e2e4", "e7e8q". */
export function moveToUci(move: Move): string {
  const promo = move.promotion ? PIECE_CHARS[move.promotion]! : '';
  return `${squareName(move.from)}${squareName(move.to)}${promo}`;
}

/**
 * Standard Algebraic Notation for a legal move in `pos`.
 * `legal` may be passed to avoid regenerating the legal move list.
 * With special laws two pawns can reach the same square (L-001, L-003, L-007); such pawn moves
 * are disambiguated by the full origin square, e.g. "e4e3" or "e4xd4".
 */
export function moveToSan(
  pos: Position,
  move: Move,
  legal?: readonly Move[],
  rules?: RuleSet,
): string {
  let san: string;
  if (move.flags & FLAG_CASTLE_KING) {
    san = 'O-O';
  } else if (move.flags & FLAG_CASTLE_QUEEN) {
    san = 'O-O-O';
  } else {
    const type = typeOf(move.piece);
    const capture = (move.flags & FLAG_CAPTURE) !== 0;
    if (type === PAWN) {
      const from = squareName(move.from);
      const twins = rules
        ? (legal ?? generateLegalMoves(pos, rules)).filter(
            (m) =>
              m.piece === move.piece &&
              m.to === move.to &&
              m.from !== move.from &&
              m.promotion === move.promotion &&
              (m.flags & FLAG_CAPTURE) === (move.flags & FLAG_CAPTURE) &&
              (!capture || fileOf(m.from) === fileOf(move.from)),
          )
        : [];
      if (twins.length > 0) san = capture ? `${from}x` : from;
      else san = capture ? `${from[0]}x` : '';
      san += squareName(move.to);
      if (move.promotion) san += `=${PIECE_CHARS[move.promotion]!.toUpperCase()}`;
    } else {
      san = PIECE_CHARS[type]!.toUpperCase();
      const others = (legal ?? generateLegalMoves(pos, rules)).filter(
        (m) => m.piece === move.piece && m.to === move.to && m.from !== move.from,
      );
      if (others.length > 0) {
        const sameFile = others.some((m) => fileOf(m.from) === fileOf(move.from));
        const sameRank = others.some((m) => rankOf(m.from) === rankOf(move.from));
        const from = squareName(move.from);
        if (!sameFile) san += from[0];
        else if (!sameRank) san += from[1];
        else san += from;
      }
      if (capture) san += 'x';
      san += squareName(move.to);
    }
  }
  const undo = makeMove(pos, move);
  if (isInCheck(pos, pos.turn, rules)) san += hasLegalMove(pos, rules) ? '+' : '#';
  unmakeMove(pos, move, undo);
  return san;
}

function normalizeSan(san: string): string {
  return san
    .trim()
    .replace(/[+#!?]+$/, '')
    .replace(/0/g, 'O')
    .replace(/=/g, '')
    .replace(/(?<=[a-h][18])([qrbn])$/, (m) => m.toUpperCase());
}

/**
 * Finds the legal move matching a UCI ("e2e4", "e7e8q") or SAN ("Nf3", "exd5", "O-O", "e8=Q+")
 * string. Returns null if the text is not a legal move in this position.
 */
export function parseMove(
  pos: Position,
  text: string,
  rules?: RuleSet,
  legalMoves?: readonly Move[],
): Move | null {
  const input = text.trim();
  const legal = legalMoves ?? generateLegalMoves(pos, rules);
  const uci = /^([a-h][1-8])([a-h][1-8])([qrbn])?$/i.exec(input);
  if (uci) {
    const from = parseSquare(uci[1]!.toLowerCase());
    const to = parseSquare(uci[2]!.toLowerCase());
    const promo = uci[3]?.toLowerCase() ?? '';
    const found = legal.find(
      (m) =>
        m.from === from && m.to === to && (m.promotion ? PIECE_CHARS[m.promotion] : '') === promo,
    );
    if (found) return found;
  }
  const wanted = normalizeSan(input);
  if (wanted === '') return null;
  for (const m of legal) {
    if (normalizeSan(moveToSan(pos, m, legal, rules)) === wanted) return m;
  }
  return null;
}
