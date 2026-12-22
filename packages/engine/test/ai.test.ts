import { describe, expect, it } from 'vitest';
import {
  Game,
  START_FEN,
  acceptsDraw,
  chooseMove,
  chooseVote,
  generateLegalMoves,
  parseFen,
  search,
  type SearchLimits,
} from '../src/index.js';

// AI (PLAN-M4 M4.1). Vitest runs the engine ~10× slower than Node: positions and node budgets are
// kept small here; long AI-vs-AI games run in scripts/ai-match.ts (M4.2).

const LIMITS: SearchLimits = {
  maxDepth: 3,
  maxNodes: 50_000,
  quiescence: true,
  mobility: false,
  exactRoot: false,
};

describe('search', () => {
  it('finds mate in one (Scholar’s mate) at every level', () => {
    const fen = 'r1bqkbnr/pppp1ppp/2n5/4p3/2B1P3/5Q2/PPPP1PPP/RNB1K1NR w KQkq - 2 4';
    for (const level of ['medium', 'hard'] as const) {
      expect(chooseMove(new Game({ fen }), level, { seed: 1 }).uci).toBe('f3f7');
    }
    // Easy too, whenever it does not "blunder" (10%): most seeds.
    const easy = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map(
      (seed) => chooseMove(new Game({ fen }), 'easy', { seed }).uci,
    );
    expect(easy.filter((u) => u === 'f3f7').length).toBeGreaterThanOrEqual(7);
  });

  it('finds a mate in two', () => {
    // Back-rank mate: 1. Rd8+ Rxd8 2. Rxd8#.
    const pos = parseFen('3r2k1/5ppp/8/8/8/8/5PPP/3RR1K1 w - - 0 1');
    const r = search(pos, undefined, generateLegalMoves(pos), { ...LIMITS, maxDepth: 4 });
    expect(r.score).toBeGreaterThan(90_000);
  });

  it('does not leave its queen to be taken by a pawn', () => {
    const fen = 'rnbqkbnr/pppp1ppp/8/4p3/3Q4/8/PPPPPPPP/RNB1KBNR w KQkq - 0 2';
    expect(chooseMove(new Game({ fen }), 'medium', { seed: 3 }).uci.startsWith('d4')).toBe(true);
    // Hard's full budget (400k nodes) is too slow under Vitest: limit its thinking time.
    const hard = chooseMove(new Game({ fen }), 'hard', {
      seed: 3,
      now: () => performance.now(),
      thinkMs: 2_000,
    });
    expect(hard.depth).toBeGreaterThanOrEqual(2);
    expect(hard.uci.startsWith('d4')).toBe(true);
  });

  it('takes a free piece', () => {
    const g = new Game({ fen: '4k3/8/8/3r4/8/8/6B1/4K3 w - - 0 1' });
    expect(chooseMove(g, 'medium', { seed: 1 }).uci).toBe('g2d5');
  });

  it('understands a law win condition (L-010 King of the Hill)', () => {
    const g = new Game({
      fen: '4k3/pppp4/8/8/8/4K3/PPPP4/8 w - - 0 1',
      now: 0,
      laws: { seed: 1, initialActive: [{ id: 'L-010', remaining: 3 }] },
    });
    for (const level of ['medium', 'hard'] as const) {
      const uci = chooseMove(g, level, { seed: 1 }).uci;
      expect(['e3e4', 'e3d4']).toContain(uci);
    }
    // Without the law the same king move is nothing special.
    const plain = new Game({ fen: '4k3/pppp4/8/8/8/4K3/PPPP4/8 w - - 0 1' });
    expect(chooseMove(plain, 'hard', { seed: 1 }).score).toBeLessThan(1_000);
  });

  it('respects the node limit and the time limit', () => {
    const pos = parseFen(START_FEN);
    const moves = generateLegalMoves(pos);
    const r = search(pos, undefined, moves, { ...LIMITS, maxDepth: 20, maxNodes: 3_000 });
    expect(r.nodes).toBeLessThanOrEqual(3_001);
    expect(r.depth).toBeGreaterThanOrEqual(1);
    let t = 0;
    const timed = search(pos, undefined, moves, {
      ...LIMITS,
      maxDepth: 20,
      maxNodes: 10_000_000,
      now: () => t++,
      deadline: 5,
    });
    expect(timed.depth).toBeGreaterThanOrEqual(1);
    expect(timed.nodes).toBeLessThan(10_000);
  });

  it('is reproducible: same game and seed ⇒ same move', () => {
    const g = new Game();
    g.move('e4');
    g.move('c5');
    const a = chooseMove(g, 'medium', { seed: 42 });
    const b = chooseMove(g, 'medium', { seed: 42 });
    expect(a).toEqual(b);
  });

  it('only plays moves the game accepts, with special laws in force', () => {
    const g = new Game({ now: 0, laws: { seed: 7, voteEveryRounds: 1, voteTimeoutMs: 1_000 } });
    let t = 0;
    for (let i = 0; i < 40 && !g.isOver; i++) {
      t += 10;
      const vote = g.currentVote;
      if (vote) {
        for (const c of ['w', 'b'] as const) {
          if (!vote.votes[c]) {
            const id = chooseVote(g, c, 'easy', { seed: i });
            expect(vote.options).toContain(id);
            expect(g.vote(c, id, t).ok).toBe(true);
          }
        }
        continue;
      }
      const m = chooseMove(g, 'easy', { seed: i });
      expect(g.legalUci()).toContain(m.uci);
      expect(g.move(m.uci, t).ok).toBe(true);
    }
    expect(g.lawEvents.some((e) => e.type === 'law_activated')).toBe(true);
  });
});

describe('votes and draws', () => {
  // A game-like stub: the vote functions read only these members.
  const stub = (fen: string, options: string[]) =>
    ({
      currentVote: { round: 5, options, deadline: 0, votes: {} },
      activeLaws: [],
      pendingLaw: null,
      position: () => parseFen(fen),
    }) as unknown as Game;
  // White to move, its king one step from the centre: King of the Hill wins for White at once.
  const fen = '4k3/pppp4/8/8/8/4K3/PPPP4/8 w - - 0 1';

  it('Medium and Hard vote for the law that helps them and against the one that helps the opponent', () => {
    // Same options in the same order for both colours, several seeds: a random vote cannot pass.
    for (const level of ['medium', 'hard'] as const) {
      for (const seed of [1, 2, 3]) {
        expect(chooseVote(stub(fen, ['L-002', 'L-010']), 'w', level, { seed })).toBe('L-010');
        expect(chooseVote(stub(fen, ['L-002', 'L-010']), 'b', level, { seed })).toBe('L-002');
      }
    }
  });

  it('Easy votes at random among the options (weighted as allowed by FR-124)', () => {
    const seen = new Set<string>();
    for (let seed = 0; seed < 20; seed++) {
      seen.add(chooseVote(stub(fen, ['L-001', 'L-002', 'L-003', 'L-004']), 'w', 'easy', { seed }));
    }
    expect(seen.size).toBeGreaterThan(1);
  });

  it('accepts a draw only when clearly worse', () => {
    const lost = new Game({ fen: '3qk3/8/8/8/8/8/PPP5/4K3 w - - 0 1' });
    expect(acceptsDraw(lost, 'w', 'medium', { seed: 1 })).toBe(true);
    expect(acceptsDraw(new Game(), 'w', 'medium', { seed: 1 })).toBe(false);
  });
});
