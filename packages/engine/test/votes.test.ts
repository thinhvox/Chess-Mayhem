/** Vote schedule, vote rules, duration, expiry, maximum active laws, pool refresh, G-08. */
import { describe, expect, it } from 'vitest';
import {
  Game,
  LAW_CATALOG,
  LEGACY_LAW_IDS,
  catalogOf,
  createRng,
  getLaw,
  bestCaptureGain,
  ineligibleReason,
  parseFen,
  resolveVote,
  selectLaws,
  weightedSample,
  type GameOptions,
  type LawOptions,
} from '../src/index.js';

/** The ten M2 laws: the probabilities in LAWS.md were computed for them. */
const TEN = catalogOf(LEGACY_LAW_IDS);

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
  const legal = g.legalUci();
  const r = g.move(legal[rng.int(legal.length)]!, now);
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

  it('both votes for the same law: it is announced, then takes effect after one round (D-019)', () => {
    const g = newGame();
    play(g, FIVE_ROUNDS, 0);
    const id = g.currentVote!.options[2]!;
    expect(g.vote('w', id, 1).ok).toBe(true);
    expect(g.currentVote?.votes).toEqual({ w: id });
    expect(g.vote('b', id, 2).ok).toBe(true);
    expect(g.currentVote).toBeNull();
    expect(g.activeLaws).toEqual([]);
    expect(g.pendingLaw).toEqual({ id, activatesAfterRound: 6 });
    expect(g.lawEvents.slice(-4).map((e) => e.type)).toEqual([
      'vote_cast',
      'vote_cast',
      'vote_resolved',
      'law_announced',
    ]);
    play(g, ['Nd4'], 3);
    expect(g.activeLaws).toEqual([]);
    play(g, [g.legalUci().find((m) => m.startsWith('h7'))!], 4);
    expect(g.pendingLaw).toBeNull();
    expect(g.activeLaws).toEqual([{ id, remaining: getLaw(id)!.duration }]);
    expect(g.lawEvents.at(-1)).toMatchObject({ type: 'law_activated', ply: 12, lawId: id });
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
      expect([a, b]).toContain(g.pendingLaw!.id);
      winners.add(g.pendingLaw!.id === a ? 'first' : 'second');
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
    expect(g.pendingLaw).not.toBeNull();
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
  it('a law lasts exactly its duration, counted from the end of the announcement round', () => {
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
      randomMove(g, rng, 0); // announcement round (D-019)
      if (!g.isOver) randomMove(g, rng, 0);
      if (g.isOver || !g.activeLaws.some((a) => a.id === id)) continue; // ended or cancelled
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
      expect(g.roundsCompleted).toBe(6 + duration);
      checked.add(duration);
      expect(g.lawEvents).toContainEqual({
        type: 'law_expired',
        ply: 2 * (6 + duration),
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
    const a = selectLaws({ catalog: TEN, pos: pos(), active: [], used, rng: createRng(1) });
    expect(a.refreshed).toBe(false);
    for (const l of a.options) expect(used.has(l.id)).toBe(false);

    used.add('L-007');
    const b = selectLaws({ catalog: TEN, pos: pos(), active: [], used, rng: createRng(1) });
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

  it('weighted sampling matches the probabilities in LAWS.md for the first 10 laws (±1.5 points)', () => {
    const weights = { common: 50, uncommon: 30, rare: 15, very_rare: 5 } as const;
    const rng = createRng(2026);
    const hits = new Map<string, number>();
    const N = 100_000;
    for (let i = 0; i < N; i++) {
      for (const l of weightedSample(TEN, (x) => weights[x.rarity], 4, rng)) {
        hits.set(l.rarity, (hits.get(l.rarity) ?? 0) + 1);
      }
    }
    const perLaw = (rarity: string, n: number): number => (100 * hits.get(rarity)!) / N / n;
    expect(Math.abs(perLaw('common', 4) - 57.5)).toBeLessThan(1.5);
    expect(Math.abs(perLaw('uncommon', 3) - 39.6)).toBeLessThan(1.5);
    expect(Math.abs(perLaw('rare', 2) - 21.7)).toBeLessThan(1.5);
    expect(Math.abs(perLaw('very_rare', 1) - 7.6)).toBeLessThan(1.5);
  });

  it('D-021 C: bestCaptureGain = value taken, minus the attacker if it can be recaptured', () => {
    expect(bestCaptureGain(parseFen('4k3/8/8/3p4/4P3/8/8/4K3 w - - 0 1'), undefined)).toBe(1);
    // Rook takes a defended knight: 3 − 5 < 0, so nothing is gained.
    expect(bestCaptureGain(parseFen('4k3/8/2p5/3n4/8/8/8/3RK3 w - - 0 1'), undefined)).toBe(0);
    // Pawn takes a defended knight: 3 − 1.
    expect(bestCaptureGain(parseFen('4k3/8/2p5/3n4/4P3/8/8/4K3 w - - 0 1'), undefined)).toBe(2);
  });

  it('D-021 C: a law giving the mover a new favourable capture is filtered only when enabled', () => {
    // Under L-005 (camel knights) Ne2 can take the knight on d5 for free.
    const fen = '4k3/pp6/8/3n4/8/8/PP2N3/4K3 w - - 0 1';
    const camel = getLaw('L-005')!;
    const p = parseFen(fen);
    expect(ineligibleReason(camel, p, [])).toBeNull();
    expect(ineligibleReason(camel, p, [], undefined, bestCaptureGain(p, undefined))).toBe(
      'gives_capture',
    );
    const offered = (balanceFilter: boolean): boolean =>
      Array.from({ length: 20 }, (_, seed) =>
        selectLaws({
          catalog: LAW_CATALOG,
          pos: parseFen(fen),
          active: [],
          used: new Set(),
          rng: createRng(seed),
          balanceFilter,
        }).options.some((l) => l.id === 'L-005'),
      ).some(Boolean);
    expect(offered(true)).toBe(false);
    expect(offered(false)).toBe(true);
  });

  it('D-021 C is off by default, so matches stored before keep their law sequence', () => {
    const fen = '4k3/pp6/8/3n4/8/8/PP2N3/4K3 w - - 0 1';
    for (let seed = 0; seed < 10; seed++) {
      const base = { catalog: LAW_CATALOG, active: [], used: new Set<string>() };
      const a = selectLaws({ ...base, pos: parseFen(fen), rng: createRng(seed) });
      const b = selectLaws({
        ...base,
        pos: parseFen(fen),
        rng: createRng(seed),
        balanceFilter: false,
      });
      expect(a.options.map((l) => l.id)).toEqual(b.options.map((l) => l.id));
    }
  });

  it('D-021 C reaches the Game: with the filter on, no offered law gives a new capture', () => {
    let differed = false;
    for (let seed = 0; seed < 40; seed++) {
      const run = (balanceFilter: boolean): { ids: string[]; g: Game } => {
        const g = newGame({ seed, balanceFilter });
        const rng = createRng(seed);
        while (!g.currentVote && !g.isOver && g.history.length < 10) randomMove(g, rng, 0);
        return { ids: [...(g.currentVote?.options ?? [])], g };
      };
      const on = run(true);
      const off = run(false);
      if (on.ids.join() !== off.ids.join()) differed = true;
      const pos = on.g.position();
      const gain = bestCaptureGain(pos, undefined);
      for (const id of on.ids) {
        expect(ineligibleReason(getLaw(id)!, pos, [], undefined, gain)).toBeNull();
      }
    }
    expect(differed).toBe(true);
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

describe('D-019: announced one round before taking effect', () => {
  /** A one-law catalog and a vote after every round, so the scenario is fully determined. */
  function scenario(fen: string, lawId: string): Game {
    const g = new Game({
      fen,
      laws: { seed: 1, voteEveryRounds: 1, catalog: [getLaw(lawId)!] },
    });
    return g;
  }
  function voteBoth(g: Game, at: number): void {
    const id = g.currentVote!.options[0]!;
    g.vote('w', id, at);
    g.vote('b', id, at);
  }

  it('the law does not apply during the announcement round, then applies', () => {
    // L-007: the e5 pawn could capture the d5 knight sideways.
    const g = scenario('8/7p/6k1/3nP3/8/8/8/K7 w - - 0 1', 'L-007');
    play(g, ['Ka2', 'h6'], 0);
    voteBoth(g, 1);
    expect(g.pendingLaw?.id).toBe('L-007');
    expect(g.legalUci()).not.toContain('e5d5');
    play(g, ['Ka1', 'Kg7'], 2);
    expect(g.activeLaws.map((a) => a.id)).toEqual(['L-007']);
    expect(g.legalUci()).toContain('e5d5');
  });

  it('Black’s last move before the law takes effect must keep its king safe under the law', () => {
    // f5 is attacked sideways by the e5 pawn once L-007 applies.
    const g = scenario('8/7p/6k1/4P3/8/8/8/K7 w - - 0 1', 'L-007');
    play(g, ['Ka2', 'h6'], 0);
    voteBoth(g, 1);
    play(g, ['Ka1'], 2);
    expect(g.legalUci()).not.toContain('g6f5');
    expect(g.move('g6f5', 3)).toEqual({ ok: false, error: 'MOVE_ILLEGAL' });
    expect(new Game({ fen: '8/7p/6k1/4P3/8/8/8/K7 b - - 0 1' }).legalUci()).toContain('g6f5');
  });

  it('a law that would end the game when taking effect is cancelled and can come back', () => {
    // Black checks with Ng3; under L-002 hxg3 would be forbidden, so taking effect = mate.
    const g = scenario('k7/p7/8/8/4n3/8/P5PP/6RK w - - 0 1', 'L-002');
    play(g, ['a3', 'a6'], 0);
    voteBoth(g, 1);
    play(g, ['a4', 'Ng3+'], 2);
    expect(g.lawEvents).toContainEqual({
      type: 'law_cancelled',
      ply: 4,
      lawId: 'L-002',
      reason: 'ends_game',
    });
    expect(g.activeLaws).toEqual([]);
    expect(g.isOver).toBe(false);
    expect(g.legalUci()).toEqual(['h2g3']);
  });

  it('announceRounds: 0 keeps the immediate activation', () => {
    const g = newGame({ announceRounds: 0 });
    play(g, FIVE_ROUNDS, 0);
    const id = g.currentVote!.options[0]!;
    g.vote('w', id, 0);
    g.vote('b', id, 0);
    expect(g.activeLaws).toEqual([{ id, remaining: getLaw(id)!.duration }]);
  });
});
describe('D-021 B: every second law takes effect after a White move', () => {
  /** Plays random moves, both sides voting for the first option, until `laws` laws took effect. */
  function run(seed: number, alternateFirstMover: boolean, laws = 2) {
    const g = newGame({ seed, alternateFirstMover, maxActive: 4 });
    const rng = createRng(seed);
    let now = 0;
    const activated = () => g.lawEvents.filter((e) => e.type === 'law_activated');
    while (!g.isOver && activated().length < laws && g.history.length < 400) {
      now += 1_000;
      const vote = g.currentVote;
      if (vote) {
        g.vote('w', vote.options[0]!, now);
        g.vote('b', vote.options[0]!, now);
      } else randomMove(g, rng, now);
    }
    return { g, activated: activated() };
  }

  it('first law after Black, second after White (announced with side w), full duration', () => {
    let checked = 0;
    let expiries = 0;
    for (let seed = 1; seed < 40 && checked < 3; seed++) {
      const { g, activated } = run(seed, true);
      if (activated.length < 2) continue;
      checked++;
      const announced = g.lawEvents.filter((e) => e.type === 'law_announced');
      expect(announced[0]).not.toHaveProperty('side');
      expect(announced[1]).toMatchObject({ side: 'w' });
      // Even ply = after Black's move; odd ply = after White's move.
      expect(activated[0]!.ply % 2).toBe(0);
      expect(activated[1]!.ply % 2).toBe(1);
      // Black is to move right after the second law took effect.
      expect(g.history[activated[1]!.ply - 1]!.color).toBe('w');
      // It took effect after White's first move once its announcement round was complete.
      const a1 = announced[1] as { activatesAfterRound: number };
      expect(activated[1]!.ply).toBe(2 * a1.activatesAfterRound + 1);
      // And it lasts its full number of rounds: it expires after a White move, duration later.
      const id = activated[1]!.lawId;
      const law = getLaw(id)!;
      let more = 0;
      const rng = createRng(seed + 1000);
      let now = 10_000_000;
      while (
        !g.isOver &&
        !g.lawEvents.some((e) => e.type === 'law_expired' && e.lawId === id) &&
        more++ < 400
      ) {
        now += 1_000;
        const vote = g.currentVote;
        if (vote) {
          g.vote('w', vote.options[0]!, now);
          g.vote('b', vote.options[0]!, now);
        } else randomMove(g, rng, now);
      }
      const expired = g.lawEvents.find((e) => e.type === 'law_expired' && e.lawId === id);
      if (expired) {
        expect(expired.ply).toBe(activated[1]!.ply + 2 * law.duration);
        expiries++;
      }
    }
    expect(checked).toBe(3);
    expect(expiries).toBeGreaterThan(0);
  });

  it('off by default: every law takes effect after a Black move (older matches unchanged)', () => {
    let checked = 0;
    for (let seed = 1; seed < 40 && checked < 3; seed++) {
      const { g, activated } = run(seed, false);
      if (activated.length < 2) continue;
      checked++;
      expect(activated.every((e) => e.ply % 2 === 0)).toBe(true);
      expect(g.lawEvents.some((e) => e.type === 'law_announced' && 'side' in e)).toBe(false);
    }
    expect(checked).toBe(3);
  });
});
