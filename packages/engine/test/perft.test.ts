import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { START_FEN, parseFen, perft, perftDivide, perftStats } from '../src/index.js';

/**
 * Reference values: the standard perft test positions published on the Chess Programming Wiki
 * ("Perft Results"), independently confirmed by many engines.
 */
const CASES: Array<{ name: string; fen: string; counts: number[] }> = [
  { name: 'initial position', fen: START_FEN, counts: [20, 400, 8902, 197281, 4865609] },
  {
    name: 'position 2 (Kiwipete)',
    fen: 'r3k2r/p1ppqpb1/bn2pnp1/3PN3/1p2P3/2N2Q1p/PPPBBPPP/R3K2R w KQkq - 0 1',
    counts: [48, 2039, 97862, 4085603],
  },
  {
    name: 'position 3',
    fen: '8/2p5/3p4/KP5r/1R3p1k/8/4P1P1/8 w - - 0 1',
    counts: [14, 191, 2812, 43238, 674624],
  },
  {
    name: 'position 4',
    fen: 'r3k2r/Pppp1ppp/1b3nbN/nP6/BBP1P3/q4N2/Pp1P2PP/R2Q1RK1 w kq - 0 1',
    counts: [6, 264, 9467, 422333],
  },
  {
    name: 'position 4 (mirrored)',
    fen: 'r2q1rk1/pP1p2pp/Q4n2/bbp1p3/Np6/1B3NBn/pPPP1PPP/R3K2R b KQ - 0 1',
    counts: [6, 264, 9467, 422333],
  },
  {
    name: 'position 5',
    fen: 'rnbq1k1r/pp1Pbppp/2p5/8/2B5/8/PPP1NnPP/RNBQK2R w KQ - 1 8',
    counts: [44, 1486, 62379, 2103487],
  },
  {
    name: 'position 6',
    fen: 'r4rk1/1pp1qppp/p1np1n2/2b1p1B1/2B1P1b1/P1NP1N2/1PP1QPPP/R4RK1 w - - 0 10',
    counts: [46, 2079, 89890, 3894594],
  },
];

/** Depths up to this run in-process; deeper ones run in a plain Node child process (see script). */
const IN_PROCESS_MAX_DEPTH = 3;

function perftInChildProcess(cases: Array<{ fen: string; depth: number }>): number[] {
  const script = fileURLToPath(new URL('../scripts/perft-batch.ts', import.meta.url));
  const out = execFileSync(process.execPath, ['--import', 'tsx', script], {
    cwd: fileURLToPath(new URL('..', import.meta.url)),
    input: JSON.stringify(cases),
    encoding: 'utf8',
    timeout: 300_000,
  });
  return JSON.parse(out) as number[];
}

describe('perft (move generation correctness)', () => {
  for (const { name, fen, counts } of CASES) {
    counts.forEach((expected, i) => {
      const depth = i + 1;
      if (depth > IN_PROCESS_MAX_DEPTH) return;
      it(`${name}, depth ${depth} = ${expected}`, () => {
        expect(perft(parseFen(fen), depth)).toBe(expected);
      });
    });
  }

  const deep = CASES.flatMap(({ name, fen, counts }) =>
    counts
      .map((expected, i) => ({ name, fen, depth: i + 1, expected }))
      .filter((c) => c.depth > IN_PROCESS_MAX_DEPTH),
  );
  it(
    `deep perft in a child process (${deep.length} cases, up to depth 5)`,
    { timeout: 300_000 },
    () => {
      const results = perftInChildProcess(deep.map(({ fen, depth }) => ({ fen, depth })));
      deep.forEach((c, i) => {
        expect(results[i], `${c.name}, depth ${c.depth}`).toBe(c.expected);
      });
    },
  );
});

describe('perft detailed statistics', () => {
  it('initial position depth 4', () => {
    expect(perftStats(parseFen(START_FEN), 4)).toEqual({
      nodes: 197281,
      captures: 1576,
      enPassant: 0,
      castles: 0,
      promotions: 0,
      checks: 469,
      checkmates: 8,
    });
  });

  it('Kiwipete depth 3', () => {
    const fen = 'r3k2r/p1ppqpb1/bn2pnp1/3PN3/1p2P3/2N2Q1p/PPPBBPPP/R3K2R w KQkq - 0 1';
    expect(perftStats(parseFen(fen), 3)).toEqual({
      nodes: 97862,
      captures: 17102,
      enPassant: 45,
      castles: 3162,
      promotions: 0,
      checks: 993,
      checkmates: 1,
    });
  });

  it('perftDivide sums to perft and leaves the position unchanged', () => {
    const pos = parseFen(START_FEN);
    const before = pos.board.slice();
    const divide = perftDivide(pos, 3);
    expect(divide.size).toBe(20);
    expect([...divide.values()].reduce((a, b) => a + b, 0)).toBe(8902);
    expect(divide.get('e2e4')).toBe(600);
    expect(pos.board).toEqual(before);
  });
});
