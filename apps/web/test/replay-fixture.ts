import { Game, START_FEN } from '@chess/engine';
import type { ReplayView } from '@chess/shared';

/** A small law match built with the real engine: 4 moves, a vote, a law, a resignation. */
export function replayFixture(): ReplayView {
  const g = new Game();
  for (const m of ['e2e4', 'd7d5', 'e4d5', 'd8d5']) g.move(m);
  const law = { id: 'L-001', remaining: 3 };
  const moves = g.history.map((m, i) => ({
    ply: m.ply,
    color: m.color,
    uci: m.uci,
    san: m.san,
    fenAfter: m.fenAfter,
    spentMs: 2_000 + i * 1_000,
    atMs: (i + 1) * 3_000,
    activeLaws: i === 3 ? [law] : [],
    pendingLaw: i === 2 ? { id: 'L-001', activatesAfterRound: 2 } : null,
  }));
  return {
    id: 'r1',
    mode: 'friend',
    white: { username: 'alice', bot: null },
    black: { username: 'cpu_easy', bot: 'easy' },
    status: 'finished',
    result: '1-0',
    endReason: 'resignation',
    timeControl: { initialMs: 300_000, incrementMs: 0 },
    laws: true,
    startFen: START_FEN,
    moves,
    lawEvents: [
      { type: 'vote_started', ply: 2, round: 1, options: ['L-001', 'L-002'], deadline: 0 },
      { type: 'vote_cast', ply: 2, color: 'w', lawId: 'L-001', random: false },
      { type: 'vote_cast', ply: 2, color: 'b', lawId: 'L-002', random: true },
      {
        type: 'vote_resolved',
        ply: 2,
        lawId: 'L-001',
        votes: { w: 'L-001', b: 'L-002' },
        tieBreak: true,
      },
      { type: 'law_announced', ply: 2, lawId: 'L-001', activatesAfterRound: 2 },
      { type: 'law_activated', ply: 4, lawId: 'L-001', remaining: 3 },
    ],
    events: [
      { type: 'draw_offer', ply: 1, color: 'w' },
      { type: 'resign', ply: 4, color: 'b' },
    ],
    stats: {
      totalMoves: 4,
      durationMs: 75_000,
      thinkMs: { w: 6_000, b: 8_000 },
      captured: { w: ['p'], b: ['p'] },
      lawsUsed: ['L-001'],
    },
  };
}
