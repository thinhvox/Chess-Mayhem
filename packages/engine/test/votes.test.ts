/** Vote schedule, vote rules, duration, expiry, maximum active laws, pool refresh, G-08. */
import { describe, expect, it } from 'vitest';
import {
  Game,
  LAW_CATALOG,
  createRng,
  generateLegalMoves,
  getLaw,
  ineligibleReason,
  moveToUci,
  parseFen,
  resolveVote,
  selectLaws,
  weightedSample,
  type GameOptions,
  type LawOptions,
} from '../src/index.js';

/** Five quiet rounds: no piece in the centre, kings on their start squares. */
const FIVE_ROUNDS = ['Nf3', 'Nf6', 'Nc3', 'Nc6', 'e3', 'e6', 'Be2', 'Be7', 'a3', 'a6'];

function newGame(laws: Partial<LawOptions> = {}, extra: Partial<GameOptions> = {}): Game {
  return new Game({ ...extra, laws: { seed: 42, ...laws } });
}
function play(g: Game, moves: string[], now: number): void {
  for (const m of moves) {
    const r = g.move(m, now);
    if (!r.ok) throw new Error(`${m}: ${r.error}`);
  }
}
/** Plays one deterministic pseudo-random legal move. */
function randomMove(g: Game, rng: ReturnType<typeof createRng>, now: number): void {
  const legal = generateLegalMoves(g.position(), g.rules);
  const r = g.move(moveToUci(legal[rng.int(legal.length)]!), now);
  if (!r.ok) throw new Error(r.error);
}

describe('vote schedule', () => {
  it('a vote starts after every 5th complete round, not before', () => {
    const g = newGame();
    play(g, FIVE_ROUNDS.slice(0, 9), 1_000);
    expect(g.currentVote).toBeNull();
    play(g, FIVE_ROUNDS.slice(9), 2_000);
    const vote = g.currentVote!;
    expect(vote.round).toBe(5);
    expect(vote.deadline).toBe(17_000);
    expect(vote.options).toHaveLength(4);
    expect(new Set(vote.options).size).toBe(4);
    for (const id of vote.options) {
      expect(ineligibleReason(getLaw(id)!, g.position(), [])).toBeNull();
    }
    expect(g.lawEvents.at(-1)).toMatchObject({ type: 'vote_started', ply: 10, round: 5 });
    expect(g.nextDeadline()).toBe(17_000);
  });

  it('during a vote: no moves, no draw offers, no legal moves listed; resignation is allowed', () => {
    const g = newGame();
    play(g, FIVE_ROUNDS, 0);
    expect(g.move('e4', 1)).toEqual({ ok: false, error: 'VOTE_IN_PROGRESS' });
    expect(g.offerDraw('w', 1)).toEqual({ ok: false, error: 'VOTE_IN_PROGRESS' });
    expect(g.legalMoves()).toEqual([]);
    expect(g.resign('b', 2).ok).toBe(true);
    expect(g.result).toBe('1-0');
    expect(g.currentVote).toBeNull();
  });

  it('the clocks are paused during the vote and resume when it resolves', () => {
    const tc = { initialMs: 60_000, incrementMs: 0 };
    const g = newGame({}, { timeControl: tc, now: 0 });
    FIVE_ROUNDS.forEach((m, i) => play(g, [m], (i + 1) * 1_000)); // last move at t = 10 000
    expect(g.clock?.running).toBeNull();
    const before = { w: g.remainingMs('w', 10_000), b: g.remainingMs('b', 10_000) };
    expect({ w: g.remainingMs('w', 24_000), b: g.remainingMs('b', 24_000) }).toEqual(before);
    const [first] = g.currentVote!.options;
    g.vote('w', first!, 12_000);
    g.vote('b', first!, 14_000);
    expect(g.clock?.running).toBe('w');
    expect(g.remainingMs('w', 15_000)).toBe(before.w! - 1_000);
  });

  it('both votes for the same law: it wins with its full duration', () => {
    const g = newGame();
    play(g, FIVE_ROUNDS, 0);
    const id = g.currentVote!.options[2]!;
    expect(g.vote('w', id, 1).ok).toBe(true);
    expect(g.currentVote?.votes).toEqual({ w: id });
    expect(g.vote('b', id, 2).ok).toBe(true);
    expect(g.currentVote).toBeNull();
    expect(g.activeLaws).toEqual([{ id, remaining: getLaw(id)!.duration }]);
    expect(g.lawEvents.slice(-4).map((e) => e.type)).toEqual([
      'vote_cast',
      'vote_cast',
      'vote_resolved',
      'law_activated',
    ]);
  });

  it('rejects invalid, repeated and out-of-vote ballots', () => {
    const g = newGame();
    expect(g.vote('w', 'L-001', 0)).toEqual({ ok: false, error: 'VOTE_NOT_ACTIVE' });
    play(g, FIVE_ROUNDS, 0);
    const [a, b] = g.currentVote!.options;
    const notOffered = LAW_CATALOG.find((l) => !g.currentVote!.options.includes(l.id))!.id;
    expect(g.vote('w', notOffered, 1)).toEqual({ ok: false, error: 'VOTE_INVALID_OPTION' });
    expect(g.vote('w', a!, 1).ok).toBe(true);
    expect(g.vote('w', b!, 1)).toEqual({ ok: false, error: 'VOTE_ALREADY_CAST' });
    expect(new Game().vote('w', 'L-001', 0)).toEqual({ ok: false, error: 'VOTE_NOT_ACTIVE' });
  });

  it('a tie is broken at random among the two laws voted for', () => {
    const winners = new Set<string>();
    for (let seed = 1; seed <= 20; seed++) {
      const g = newGame({ seed });
      play(g, FIVE_ROUNDS, 0);
      const [a, b] = g.currentVote!.options;
      g.vote('w', a!, 1);
      g.vote('b', b!, 1);
      const resolved = g.lawEvents.find((e) => e.type === 'vote_resolved')!;
      expect(resolved).toMatchObject({ tieBreak: true });
      expect([a, b]).toContain(g.activeLaws[0]!.id);
      winners.add(g.activeLaws[0]!.id === a ? 'first' : 'second');
    }
    expect(winners).toEqual(new Set(['first', 'second']));
  });

  it('at the deadline a missing vote is chosen at random; nothing happens before it', () => {
    const g = newGame();
    play(g, FIVE_ROUNDS, 0);
    const id = g.currentVote!.options[0]!;
    g.vote('w', id, 1_000);
    expect(g.checkTime(14_999)).toBe(false);
    expect(g.currentVote).not.toBeNull();
    expect(g.checkTime(15_000)).toBe(false);
    expect(g.currentVote).toBeNull();
    const randomVote = g.lawEvents.find((e) => e.type === 'vote_cast' && e.random);
    expect(randomVote).toMatchObject({ color: 'b' });
    expect(g.activeLaws).toHaveLength(1);
  });

  it('a late timer never costs time: the clock resumes from the vote deadline', () => {
    const g = newGame({}, { timeControl: { initialMs: 60_000, incrementMs: 0 }, now: 0 });
    FIVE_ROUNDS.forEach((m, i) => play(g, [m], (i + 1) * 1_000));
    const before = g.remainingMs('w', 10_000)!;
    // Nobody votes; the server only notices 5 s after the deadline (t = 25 000 + 5 000).
    expect(g.move('Nd4', 30_000).ok).toBe(true);
    expect(g.history.at(-1)?.spentMs).toBe(5_000);
    expect(g.remainingMs('w', 30_000)).toBe(before - 5_000);
  });
});

describe('duration and expiry', () => {
  it('a law lasts exactly its duration in complete rounds, counted after the vote', () => {
    const checked = new Set<number>();
    for (const seed of [1, 2, 3, 4, 5, 6, 7, 8, 9, 10]) {
      const g = newGame({ seed, voteEveryRounds: 5 });
      play(g, FIVE_ROUNDS, 0);
      const id = g.currentVote!.options[0]!;
      g.vote('w', id, 0);
      g.vote('b', id, 0);
      const duration = getLaw(id)!.duration;
      const rng = createRng(seed);
      const seen: number[] = [];
      while (g.activeLaws.some((a) => a.id === id) && !g.isOver) {
        seen.push(g.activeLaws.find((a) => a.id === id)!.remaining);
        randomMove(g, rng, 0);
        if (!g.isOver) randomMove(g, rng, 0);
        const vote = g.currentVote; // a later vote while this law is still active
        if (vote) {
          g.vote('w', vote.options[0]!, 0);
          g.vote('b', vote.options[0]!, 0);
        }
      }
      if (g.isOver) continue; // a random game may end early; other seeds cover the rest
      expect(seen).toEqual(Array.from({ length: duration }, (_, i) => duration - i));
      expect(g.roundsCompleted).toBe(5 + duration);
      checked.add(duration);
      expect(g.lawEvents).toContainEqual({
        type: 'law_expired',
        ply: 2 * (5 + duration),
        lawId: id,
      });
    }
    expect(checked.size).toBeGreaterThanOrEqual(3); // several durations really checked
  });

  it('with 4 active laws the vote is skipped', () => {
    const initialActive = ['L-001', 'L-003', 'L-005', 'L-006'].map((id) => ({ id, remaining: 50 }));
    const g = newGame({ initialActive });
    play(g, FIVE_ROUNDS, 0);
    expect(g.currentVote).toBeNull();
    expect(g.lawEvents.at(-1)).toEqual({
      type: 'vote_skipped',
      ply: 10,
      round: 5,
      reason: 'max_active',
    });
  });

  it('with no eligible law the vote is skipped', () => {
    const g = newGame({ catalog: [getLaw('L-004')!] });
    play(g, FIVE_ROUNDS, 0);
    expect(g.lawEvents.at(-1)).toMatchObject({ type: 'vote_skipped', reason: 'no_candidates' });
  });

  it('G-08: the game is drawn after the round limit', () => {
    const g = newGame({ maxRounds: 3 });
    play(g, FIVE_ROUNDS.slice(0, 5), 0);
    expect(g.isOver).toBe(false);
    play(g, [FIVE_ROUNDS[5]!], 0);
    expect(g.result).toBe('1/2-1/2');
    expect(g.endReason).toBe('move_limit');
  });

  it('rejects invalid law settings', () => {
    expect(() => newGame({ voteEveryRounds: 0 })).toThrow('LAW_OPTIONS_INVALID');
    expect(() => newGame({ initialActive: [{ id: 'L-999', remaining: 1 }] })).toThrow();
    expect(() => new Game({ laws: { seed: 1 } }).move('e4')).toThrow(TypeError);
  });
});

describe('selection', () => {
  const pos = (): ReturnType<typeof parseFen> =>
    parseFen('r1bqk2r/1pppbppp/p1n1pn2/8/8/P1N1PN2/1PPPBPPP/R1BQK2R w KQkq - 2 6');

  it('used laws are not offered until fewer than 4 unused remain, then the pool refreshes', () => {
    const used = new Set(['L-001', 'L-002', 'L-003', 'L-005', 'L-006', 'L-008']);
    const a = selectLaws({ catalog: LAW_CATALOG, pos: pos(), active: [], used, rng: createRng(1) });
    expect(a.refreshed).toBe(false);
    for (const l of a.options) expect(used.has(l.id)).toBe(false);

    used.add('L-007');
    const b = selectLaws({ catalog: LAW_CATALOG, pos: pos(), active: [], used, rng: createRng(1) });
    expect(b.refreshed).toBe(true);
    expect(b.options).toHaveLength(4);
  });

  it('active and conflicting laws are never offered', () => {
    for (let seed = 0; seed < 30; seed++) {
      const r = selectLaws({
        catalog: LAW_CATALOG,
        pos: pos(),
        active: [getLaw('L-002')!],
        used: new Set(),
        rng: createRng(seed),
      });
      const ids = r.options.map((l) => l.id);
      expect(ids).not.toContain('L-002');
      expect(ids).not.toContain('L-007');
    }
  });

  it('the same seed gives the same options (reproducible), another seed may differ', () => {
    const run = (seed: number): string[] =>
      selectLaws({
        catalog: LAW_CATALOG,
        pos: pos(),
        active: [],
        used: new Set(),
        rng: createRng(seed),
      }).options.map((l) => l.id);
    expect(run(7)).toEqual(run(7));
    expect(new Set([1, 2, 3, 4, 5, 6].map((s) => run(s).join()))).not.toEqual(
      new Set([run(1).join()]),
    );
  });

  it('weighted sampling matches the probabilities in LAWS.md (±1.5 points)', () => {
    const weights = { common: 50, uncommon: 30, rare: 15, very_rare: 5 } as const;
    const rng = createRng(2026);
    const hits = new Map<string, number>();
    const N = 100_000;
    for (let i = 0; i < N; i++) {
      for (const l of weightedSample(LAW_CATALOG, (x) => weights[x.rarity], 4, rng)) {
        hits.set(l.rarity, (hits.get(l.rarity) ?? 0) + 1);
      }
    }
    const perLaw = (rarity: string, n: number): number => (100 * hits.get(rarity)!) / N / n;
    expect(Math.abs(perLaw('common', 4) - 57.5)).toBeLessThan(1.5);
    expect(Math.abs(perLaw('uncommon', 3) - 39.6)).toBeLessThan(1.5);
    expect(Math.abs(perLaw('rare', 2) - 21.7)).toBeLessThan(1.5);
    expect(Math.abs(perLaw('very_rare', 1) - 7.6)).toBeLessThan(1.5);
  });

  it('resolveVote: a missing vote is random, the majority wins', () => {
    const state = { round: 5, options: ['A', 'B', 'C', 'D'], deadline: 0, votes: {} };
    const out = resolveVote({ ...state, votes: { w: 'C', b: 'C' } }, createRng(1));
    expect(out).toEqual({ winner: 'C', votes: { w: 'C', b: 'C' }, randomFor: [], tieBreak: false });
    const none = resolveVote(state, createRng(1));
    expect(none.randomFor).toEqual(['w', 'b']);
    expect(state.options).toContain(none.winner);
  });
});
