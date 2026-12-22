import { describe, expect, it } from 'vitest';
import { Game, analyzeGame, labelOf, moveScore, type GameCommand } from '../src/index.js';

// PLAN-M7 F-11: post-match analysis with the engine's own search.
const moves = (...ucis: string[]): GameCommand[] =>
  ucis.map((uci, i) => ({ type: 'move', uci, at: i * 1000 }));

describe('analyzeGame', () => {
  it('finds a hanging queen and a mate allowed; the punishing moves are best', () => {
    // 1.e4 e5 2.Nf3 Qg5?? 3.Nxg5
    const a = analyzeGame({}, moves('e2e4', 'e7e5', 'g1f3', 'd8g5', 'f3g5'), 'basic')!;
    expect(a.moves).toHaveLength(5);
    const qg5 = a.moves[3]!;
    expect(qg5).toMatchObject({ ply: 4, color: 'b', san: 'Qg5', label: 'blunder' });
    expect(qg5.explanation).toBe('hangs_piece');
    expect(qg5.lossCp).toBeGreaterThan(500);
    expect(a.moves[4]).toMatchObject({ san: 'Nxg5', label: 'best', explanation: 'best' });
    expect(a.moves[4]!.score).toBe(100);
    expect(a.accuracy.b).toBeLessThan(a.accuracy.w!);

    // Fool's mate: 1.f3 e5 2.g4?? Qh4#
    const f = analyzeGame({}, moves('f2f3', 'e7e5', 'g2g4', 'd8h4'), 'basic')!;
    expect(f.moves[2]).toMatchObject({ san: 'g4', label: 'blunder', explanation: 'allows_mate' });
    expect(f.moves[3]).toMatchObject({ san: 'Qh4#', label: 'best', bestSan: 'Qh4#' });
  });

  it('is reproducible, reports progress and can be stopped', () => {
    const cmds = moves('d2d4', 'd7d5', 'c2c4', 'e7e6', 'b1c3', 'g8f6');
    const seen: Array<[number, number]> = [];
    const a = analyzeGame({}, cmds, 'basic', (d, t) => seen.push([d, t]));
    expect(analyzeGame({}, cmds, 'basic')).toEqual(a);
    expect(seen).toEqual([1, 2, 3, 4, 5, 6].map((d) => [d, 6]));
    let calls = 0;
    expect(analyzeGame({}, cmds, 'basic', undefined, () => ++calls > 2)).toBeNull();
  });

  it('marks moves made under special laws as low confidence', () => {
    const g = new Game({ laws: { seed: 7 } });
    const cmds: GameCommand[] = [];
    let at = 0;
    while (cmds.filter((c) => c.type === 'move').length < 16 && !g.isOver) {
      at += 1000;
      const vote = g.currentVote;
      if (vote) {
        for (const color of ['w', 'b'] as const) {
          const c: GameCommand = { type: 'vote', color, lawId: vote.options[0]!, at };
          expect(g.vote(color, c.lawId, at).ok).toBe(true);
          cmds.push(c);
        }
        continue;
      }
      const uci = g.legalUci().sort()[0]!;
      expect(g.move(uci, at).ok).toBe(true);
      cmds.push({ type: 'move', uci, at });
    }
    const a = analyzeGame({ laws: { seed: 7 } }, cmds, 'basic')!;
    expect(a.moves[0]!.lowConfidence).toBe(false);
    expect(a.moves.some((m) => m.lowConfidence)).toBe(true);
    expect(a.moves.map((m) => m.uci)).toEqual(
      cmds.flatMap((c) => (c.type === 'move' ? [c.uci] : [])),
    );
  });

  it('labels and scores follow the loss', () => {
    expect([0, 20, 60, 120, 250, 400].map(labelOf)).toEqual([
      'best',
      'excellent',
      'good',
      'inaccuracy',
      'mistake',
      'blunder',
    ]);
    expect(moveScore(0)).toBe(100);
    expect(moveScore(100)).toBe(61);
    expect(moveScore(600)).toBe(5);
  });
});
