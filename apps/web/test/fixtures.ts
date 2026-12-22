import type { MatchState } from '@chess/shared';

const START = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1';

/** A minimal valid MatchState; tests override what they need. */
export function stateOf(
  over: Partial<MatchState> = {},
  game: Partial<MatchState['game']> = {},
): MatchState {
  return {
    matchId: '0b6f3c1e-8a4d-4f7e-9c2a-1d5e6f7a8b9c',
    seq: 1,
    version: 0,
    serverNow: 1_000_000,
    players: {
      w: { id: 'u-w', username: 'alice', connected: true, bot: null },
      b: { id: 'u-b', username: 'bob', connected: true, bot: null },
    },
    status: 'active',
    cancelReason: null,
    recovery: null,
    lastOutage: null,
    movesFrom: 0,
    notices: [],
    ...over,
    game: {
      fen: START,
      turn: 'w',
      status: 'active',
      result: null,
      endReason: null,
      checkedSquare: null,
      moves: [],
      legalMoves: ['e2e4', 'e2e3', 'g1f3'],
      drawOffer: null,
      clock: { w: 300_000, b: 300_000, running: 'w', firstMoveDeadline: null },
      nextDeadline: null,
      laws: null,
      ...game,
    },
  };
}

export const move = (ply: number, uci: string) => ({
  ply,
  color: (ply % 2 === 1 ? 'w' : 'b') as 'w' | 'b',
  uci,
  san: uci,
  fenAfter: START,
});
