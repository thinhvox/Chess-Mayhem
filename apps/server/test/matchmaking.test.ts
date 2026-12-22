import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { eq } from 'drizzle-orm';
import { LAW_CATALOG } from '@chess/engine';
import { MATCHMAKING, TIME_PRESETS } from '@chess/shared';
import { matches } from '../src/db/schema.js';
import { distance, pairUp, threshold, type QueueEntry } from '../src/matchmaking/queue.js';
import { createTestApp, type TestApp } from './helpers/app.js';
import { Player, listen } from './helpers/socket.js';

// PLAN-M6 M6.4: random-opponent matchmaking (E-03).
const entry = (userId: string, over: Partial<QueueEntry> = {}): QueueEntry => ({
  userId,
  socketId: `s-${userId}`,
  key: '1:laws',
  joinedAt: 0,
  games: 0,
  score: 0.5,
  blocked: new Set(),
  ...over,
});

describe('pairing rules (unit)', () => {
  it('distance = log2 match-count gap + 2 × score gap', () => {
    expect(distance(entry('a', { games: 0 }), entry('b', { games: 3 }))).toBe(2);
    expect(distance(entry('a', { score: 0.25 }), entry('b', { score: 0.75 }))).toBe(1);
  });

  it('threshold 0.5, +0.5 every 10 s, anyone after 60 s', () => {
    expect(threshold(0)).toBe(0.5);
    expect(threshold(9_999)).toBe(0.5);
    expect(threshold(10_000)).toBe(1);
    expect(threshold(59_999)).toBe(3);
    expect(threshold(MATCHMAKING.anyoneAfterMs)).toBe(Infinity);
  });

  it('only same choices, never across a block; a far opponent only after waiting', () => {
    expect(pairUp([entry('a'), entry('b', { key: '1:plain' })], 0)).toEqual([]);
    const blocked = [entry('a', { blocked: new Set(['b']) }), entry('b')];
    expect(pairUp(blocked, 10 * 60_000)).toEqual([]);
    const far = [entry('a'), entry('b', { games: 15, joinedAt: 5_000 })]; // distance 4
    expect(pairUp(far, 5_000)).toEqual([]);
    expect(pairUp(far, 59_999)).toEqual([]);
    expect(pairUp(far, 60_000).map(([x, y]) => [x.userId, y.userId])).toEqual([['a', 'b']]);
  });

  it('oldest first, random among close candidates, nobody twice', () => {
    const list = [
      entry('c', { joinedAt: 2 }),
      entry('a', { joinedAt: 0 }),
      entry('b', { joinedAt: 1 }),
      entry('d', { joinedAt: 3 }),
    ];
    const pairs = pairUp(list, 10, (n) => n - 1);
    expect(pairs.map(([x, y]) => [x.userId, y.userId])).toEqual([
      ['a', 'd'],
      ['b', 'c'],
    ]);
  });
});

describe('queue over sockets', () => {
  let t: TestApp;
  let url: string;
  const players: Player[] = [];
  beforeAll(async () => {
    t = await createTestApp();
    url = await listen(t);
  });
  afterAll(async () => {
    for (const p of players) p.close();
    await t?.close();
  });
  let n = 0;
  async function player(): Promise<Player & { matched: string[] }> {
    const p = (await Player.create(t, url, `mm_${n++}`)) as Player & { matched: string[] };
    p.matched = [];
    p.socket.on('queue:matched', ({ matchId }) => p.matched.push(matchId));
    players.push(p);
    return p;
  }
  const until = async (check: () => boolean): Promise<void> => {
    for (let i = 0; i < 200 && !check(); i++) await new Promise((r) => setTimeout(r, 10));
    expect(check()).toBe(true);
  };
  /** Moves the fake clock in ticks, letting the queue work between them. */
  const wait = async (ms: number): Promise<void> => {
    for (let done = 0; done < ms; done += MATCHMAKING.tickMs) {
      t.clock.advance(MATCHMAKING.tickMs);
      await new Promise((r) => setTimeout(r, 20));
    }
  };

  it('two players with the same choices get the same new match (random mode, laws pinned)', async () => {
    const a = await player();
    const b = await player();
    expect(await a.emit('queue:join', { preset: 1, laws: true })).toEqual({ ok: true });
    expect(t.ctx.matchmaker.size).toBe(1);
    expect(await b.emit('queue:join', { preset: 1, laws: true })).toEqual({ ok: true });
    await until(() => a.matched.length === 1 && b.matched.length === 1);
    expect(a.matched).toEqual(b.matched);
    const [m] = await t.database.db.select().from(matches).where(eq(matches.id, a.matched[0]!));
    expect(m).toMatchObject({ mode: 'random', status: 'active' });
    expect(m!.timeControl).toEqual(TIME_PRESETS[1]);
    expect(m!.lawConfig).toEqual({
      catalogIds: LAW_CATALOG.map((l) => l.id),
      balanceFilter: true,
      alternateFirstMover: true,
    });
    expect(await a.join(m!.id)).toEqual({ ok: true });
    expect(t.ctx.matchmaker.size).toBe(0);

    // Now both have an unfinished match against a person.
    expect(await a.emit('queue:join', { preset: 1, laws: true })).toEqual({
      ok: false,
      error: { code: 'ALREADY_IN_MATCH' },
    });
  });

  it('different choices are not matched; leaving and disconnecting empty the queue', async () => {
    const a = await player();
    const b = await player();
    await a.emit('queue:join', { preset: 0, laws: false });
    await b.emit('queue:join', { preset: 0, laws: true });
    await wait(MATCHMAKING.anyoneAfterMs + 4_000);
    expect(a.matched).toEqual([]);
    expect(t.ctx.matchmaker.size).toBe(2);
    expect(await a.emit('queue:leave', {})).toEqual({ ok: true });
    expect(t.ctx.matchmaker.size).toBe(1);
    b.close();
    await until(() => t.ctx.matchmaker.size === 0);
  });

  it('people with a block between them are never matched, even after a long wait', async () => {
    const a = await player();
    const b = await player();
    expect((await a.http.post('/blocks', { username: b.name })).status).toBe(204);
    await b.emit('queue:join', { preset: 2, laws: false });
    await a.emit('queue:join', { preset: 2, laws: false });
    await wait(MATCHMAKING.anyoneAfterMs + 4_000);
    expect([...a.matched, ...b.matched]).toEqual([]);
    // A third person is matched with one of them.
    const c = await player();
    await c.emit('queue:join', { preset: 2, laws: false });
    await until(() => c.matched.length === 1);
    expect(a.matched.length + b.matched.length).toBe(1);
    await a.emit('queue:leave', {});
    await b.emit('queue:leave', {});
  });

  it('bad payloads are refused', async () => {
    const a = await player();
    expect(await a.emit('queue:join', { preset: TIME_PRESETS.length, laws: true })).toEqual({
      ok: false,
      error: { code: 'VALIDATION_FAILED' },
    });
    expect(await a.emit('queue:join', { preset: 0 })).toMatchObject({ ok: false });
  });
});
