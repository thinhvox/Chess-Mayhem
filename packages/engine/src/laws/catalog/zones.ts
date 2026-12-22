/** L-004 Sanctuary, L-008 Royal Guard, L-010 King of the Hill (LAWS.md). */
import { KING, PAWN, colorOf, typeOf } from '../../core/constants.js';
import { kingSquare } from '../../core/position.js';
import {
  CENTER_SQUARES,
  capturedSquare,
  distanceToCenter,
  isCenter,
  kingDistance,
} from '../board.js';
import type { LawDefinition } from '../types.js';

export const SANCTUARY: LawDefinition = {
  id: 'L-004',
  version: 1,
  category: 'board',
  rarity: 'common',
  power: 2,
  duration: 6,
  priority: 200,
  conflictsWith: [],
  isEligible: (pos) =>
    CENTER_SQUARES.some((sq) => pos.board[sq] !== 0 && typeOf(pos.board[sq]!) !== KING),
  effects: {
    allowMove: (_pos, m) => m.captured === 0 || !isCenter(capturedSquare(m)),
  },
};

/** A knight, bishop, rook or queen standing next to its own king. */
function isGuard(board: Int8Array, sq: number, kingSq: number): boolean {
  const t = typeOf(board[sq]!);
  return t !== 0 && t !== PAWN && t !== KING && kingDistance(sq, kingSq) === 1;
}

export const ROYAL_GUARD: LawDefinition = {
  id: 'L-008',
  version: 1,
  category: 'defense',
  rarity: 'rare',
  power: 3,
  duration: 5,
  priority: 200,
  conflictsWith: [],
  isEligible: (pos) =>
    [0, 1].every((i) => {
      const k = pos.kings[i as 0 | 1];
      for (let sq = 0; sq < 128; sq++) {
        if (sq & 0x88) {
          sq += 7;
          continue;
        }
        const p = pos.board[sq]!;
        if (p !== 0 && colorOf(p) >> 3 === i && isGuard(pos.board, sq, k)) return true;
      }
      return false;
    }),
  effects: {
    allowMove: (pos, m) => {
      if (m.captured === 0) return true;
      const sq = capturedSquare(m);
      return !isGuard(pos.board, sq, kingSquare(pos, colorOf(m.captured)));
    },
  },
};

export const KING_OF_THE_HILL: LawDefinition = {
  id: 'L-010',
  version: 1,
  category: 'win_draw',
  rarity: 'very_rare',
  power: 5,
  duration: 4,
  priority: 300,
  conflictsWith: ['L-028'],
  isEligible: (pos) => {
    const dw = distanceToCenter(pos.kings[0]);
    const db = distanceToCenter(pos.kings[1]);
    return dw >= 3 && db >= 3 && Math.abs(dw - db) <= 1;
  },
  effects: {
    win: (pos, mover) => isCenter(kingSquare(pos, mover)),
    winReason: 'king_of_the_hill',
  },
};
