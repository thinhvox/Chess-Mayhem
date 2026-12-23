import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { eq } from 'drizzle-orm';
import { REMATCH_TTL_MS, type Notification, type RematchResult } from '@chess/shared';
import { matches } from '../src/db/schema.js';
import { createTestApp, type TestApp } from './helpers/app.js';
import { Player, listen, startMatch } from './helpers/socket.js';

// Playing the same opponent again: both must agree, colours are swapped.
let t: TestApp;
let url: string;
const all: Player[] = [];
beforeAll(async () => {
  t = await createTestApp();
  url = await listen(t);
});
afterAll(async () => {
  for (const p of all) p.close();
  await t?.close();
});

let n = 0;
type Inbox = Notification[];
const listenTo = (p: Player): Inbox => {
  const got: Inbox = [];
  p.socket.on('notify', (x) => got.push(x));
  return got;
};
const until = async (check: () => boolean): Promise<void> => {
  for (let i = 0; i < 200 && !check(); i++) await new Promise((r) => setTimeout(r, 10));
  expect(check()).toBe(true);
};
async function pair(finished = true, laws = true) {
  const [a, b] = await startMatch(t, url, [`re_${n++}`, `re_${n++}`], {
    laws,
    privacy: 'private',
    timeControl: { initialMs: 3 * 60_000, incrementMs: 2_000 },
  });
  all.push(a, b);
  const id = a.matchId;
  if (finished) {
    expect((await a.simple('match:resign')).ok).toBe(true);
    await b.waitFor((s) => s.status === 'finished');
  }
  return { a, b, id, inA: listenTo(a), inB: listenTo(b) };
}
const ask = (p: Player, id: string, accept = true) =>
  p.http.post(`/matches/${id}/rematch`, { accept });
const row = async (id: string) =>
  (await t.database.db.select().from(matches).where(eq(matches.id, id)))[0]!;

describe('rematch', () => {
  it('starts only when both ask; colours swapped, everything else the same', async () => {
    const { a, b, id, inA, inB } = await pair();
    expect((await ask(a, id)).body).toEqual({ status: 'offered' });
    await until(() => inB.length === 1);
    expect(inB[0]).toEqual({
      type: 'rematch_offer',
      from: { username: a.name, avatar: 'n-green' },
      matchId: id,
    });
    // Asking twice neither starts it nor nags the opponent.
    expect((await ask(a, id)).body).toEqual({ status: 'offered' });

    const r = (await ask(b, id)).body as RematchResult;
    if (r.status !== 'started') throw new Error(r.status);
    await until(() => inA.length === 1 && inB.length === 2);
    const started = { type: 'rematch_started', matchId: r.matchId, previousId: id };
    expect(inA).toEqual([started]);
    expect(inB[1]).toEqual(started);

    const [old, now] = [await row(id), await row(r.matchId)];
    expect([now.whiteId, now.blackId]).toEqual([old.blackId, old.whiteId]);
    expect(now).toMatchObject({
      status: 'active',
      mode: old.mode,
      timeControl: old.timeControl,
      privacy: 'private',
    });
    expect(now.lawConfig).not.toBeNull();
    // A late click finds the same match instead of making another.
    expect((await ask(a, id)).body).toEqual({ status: 'started', matchId: r.matchId });
    expect((await a.join(r.matchId)).ok).toBe(true);
  });

  it('two answers at the same moment make one match', async () => {
    const { a, b, id } = await pair(true, false);
    await ask(a, id);
    const got = await Promise.all([ask(b, id), ask(b, id), ask(a, id)]);
    const ids = got
      .map((g) => g.body as RematchResult)
      .flatMap((g) => (g.status === 'started' ? [g.matchId] : []));
    expect(ids.length).toBeGreaterThanOrEqual(2);
    expect(new Set(ids).size).toBe(1);
    expect((await row(ids[0]!)).lawConfig).toBeNull();
  });

  it('can be refused, and an old offer runs out', async () => {
    const { a, b, id, inA } = await pair();
    await ask(a, id);
    expect((await ask(b, id, false)).body).toEqual({ status: 'declined' });
    await until(() => inA.length === 1);
    expect(inA[0]).toEqual({ type: 'rematch_declined', matchId: id });
    // After the refusal the other one's "yes" is a new offer.
    expect((await ask(b, id)).body).toEqual({ status: 'offered' });
    t.clock.advance(REMATCH_TTL_MS + 1);
    expect((await ask(a, id)).body).toEqual({ status: 'offered' });
  });

  it('refuses strangers, unfinished matches and absent or blocked opponents', async () => {
    const live = await pair(false);
    expect((await ask(live.a, live.id)).body).toEqual({ code: 'MATCH_NOT_FINISHED' });
    const { a, b, id } = await pair();
    expect((await ask(live.a, id)).status).toBe(403);
    expect((await ask(a, '00000000-0000-4000-8000-000000000000')).status).toBe(404);

    expect((await a.http.post(`/blocks`, { username: b.name })).status).toBeLessThan(300);
    expect((await ask(b, id)).body).toEqual({ code: 'OPPONENT_OFFLINE' });
    const other = await pair();
    other.b.close();
    await until(() => other.b.disconnected || !other.b.socket.connected);
    await new Promise((r) => setTimeout(r, 100));
    expect((await ask(other.a, other.id)).body).toEqual({ code: 'OPPONENT_OFFLINE' });
  });

  it('the computer agrees at once', async () => {
    const p = await Player.create(t, url, `re_${n++}`);
    all.push(p);
    const { matchId } = (
      await p.http.post('/ai-matches', {
        level: 'easy',
        colorPref: 'white',
        laws: true,
        timeControl: { initialMs: 300_000, incrementMs: 0 },
      })
    ).body as { matchId: string };
    await p.join(matchId);
    await p.waitFor((s) => s.matchId === matchId);
    expect((await p.simple('match:resign')).ok).toBe(true);
    const [x, y] = await Promise.all([ask(p, matchId), ask(p, matchId)]);
    expect(x.body).toEqual(y.body);
    const r = x.body as RematchResult;
    if (r.status !== 'started') throw new Error(r.status);
    const [old, now] = [await row(matchId), await row(r.matchId)];
    expect([now.whiteId, now.blackId]).toEqual([old.blackId, old.whiteId]);
  });
});
