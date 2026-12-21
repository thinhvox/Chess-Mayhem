import { Chess } from 'chess.js';
import { describe, expect, it } from 'vitest';
import {
  generateLegalMoves,
  isInCheck,
  moveToSan,
  moveToUci,
  parseFen,
  positionStatus,
  toFen,
  makeMove,
} from '../src/index.js';
import { createRng } from '../src/rng.js';

/**
 * Differential test: play random games and compare every position with chess.js, an
 * independent, widely used implementation (dev dependency only, used as a test oracle).
 * The seed is fixed so any failure is reproducible.
 */
const SEED = 20261221;
const GAMES = 100;
const MAX_PLIES = 250;

const withoutEp = (fen: string): string => {
  const f = fen.split(' ');
  f[3] = '-';
  return f.join(' ');
};

describe('differential test against chess.js', () => {
  it(
    `${GAMES} random games (seed ${SEED}) agree on legal moves, SAN, FEN and status`,
    { timeout: 300_000 },
    () => {
      const rng = createRng(SEED);
      let positions = 0;
      for (let game = 0; game < GAMES; game++) {
        const pos = parseFen('rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1');
        const ref = new Chess();
        for (let ply = 0; ply < MAX_PLIES; ply++) {
          positions++;
          const context = `game ${game}, ply ${ply}, fen ${toFen(pos)}`;
          const legal = generateLegalMoves(pos);
          // SAN identifies a move uniquely in a position, so equal SAN sets mean equal legal moves.
          const ours = legal.map((m) => moveToSan(pos, m, legal)).sort();
          // Non-verbose moves(): verbose objects carry before/after FENs and are far slower.
          const refMoves = ref.moves();
          const theirs = [...refMoves].sort();
          expect(ours, context).toEqual(theirs);
          expect(withoutEp(toFen(pos)), context).toBe(withoutEp(ref.fen()));
          const refInCheck = ref.inCheck();
          expect(isInCheck(pos), context).toBe(refInCheck);

          // chess.js is slow, so mate/stalemate are derived from its move list and check flag
          // (equivalent to its isCheckmate/isStalemate) instead of calling it again.
          const status = positionStatus(pos);
          expect(status === 'checkmate', context).toBe(refMoves.length === 0 && refInCheck);
          expect(status === 'stalemate', context).toBe(refMoves.length === 0 && !refInCheck);
          if (legal.length === 0) break;

          const move = legal[rng.int(legal.length)]!;
          makeMove(pos, move);
          const uci = moveToUci(move);
          const promotion = uci.slice(4);
          ref.move({
            from: uci.slice(0, 2),
            to: uci.slice(2, 4),
            ...(promotion ? { promotion } : {}),
          });
        }
      }
      expect(positions).toBeGreaterThan(GAMES * 50);
    },
  );
});
