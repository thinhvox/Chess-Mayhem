import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { eq } from 'drizzle-orm';
import { SPECTATOR_TTL_MS, type LiveMatchView, type SpectateView } from '@chess/shared';
import { users } from '../src/db/schema.js';
import { createTestApp, type TestApp } from './helpers/app.js';
import { Player, listen, play, startMatch } from './helpers/socket.js';

// PLAN-M7 M7.3: watching matches with a delay, privacy, blocks, viewer limits (real Postgres).
let t: TestApp;
let url: string;
const people: Player[] = [];
let admin: Player;
beforeAll(async () => {
  t = await createTestApp();
  url = await listen(t);
  admin = await person('boss');
  await t.database.db.update(users).set({ role: 'admin' }).where(eq(users.username, admin.name));
});
afterAll(async () => {
  for (const p of people) p.close();
  await t?.close();
});

let n = 0;
async function person(prefix = 'sp'): Promise<Player> {
  const p = await Player.create(t, url, `${prefix}_${n++}`);
  people.push(p);
  return p;
}
async function match(privacy?: 'public' | 'friends' | 'private'): Promise<[Player, Player]> {
  const pair = await startMatch(t, url, [`sw_${n++}`, `sb_${n++}`], privacy ? { privacy } : {});
  people.push(...pair);
  return pair;
}
async function befriend(a: Player, b: Player): Promise<void> {
  await a.http.post('/friends/requests', { username: b.name });
  expect((await b.http.post('/friends/requests', { username: a.name })).status).toBe(200);
}
const watch = async (p: Player, matchId: string) => p.http.get(`/spectate/${matchId}`);
const viewOf = async (p: Player, matchId: string): Promise<SpectateView> => {
  const res = await watch(p, matchId);
  expect(res.status).toBe(200);
  return res.body as SpectateView;
};
const listed = async (p: Player): Promise<string[]> =>
  ((await p.http.get('/spectate')).body as { matches: LiveMatchView[] }).matches.map((m) => m.id);

describe('delayed view (F-10)', () => {
  it('viewers see the game as it was 30 s ago, without votes or legal moves', async () => {
    const [w, b] = await match('public');
    const viewer = await person();
    expect(await listed(viewer)).toContain(w.matchId);
    await play(t, w, b, ['e2e4', 'e7e5']);
    let v = await viewOf(viewer, w.matchId);
    expect(v.game.moves).toHaveLength(0);
    expect(v).toMatchObject({ delaySec: 30, status: 'active', viewers: 1 });
    expect(v.white.username).toBe(w.name);
    t.clock.advance(29_000);
    v = await viewOf(viewer, w.matchId);
    expect(v.game.moves.map((m) => m.uci)).toEqual(['e2e4']);
    t.clock.advance(1_000);
    v = await viewOf(viewer, w.matchId);
    expect(v.game.moves.map((m) => m.uci)).toEqual(['e2e4', 'e7e5']);
    expect(v.game.legalMoves).toEqual([]);
    expect(v.game.fen).toBe(w.state.game.fen);
    // Players see the real game and cannot watch their own.
    expect((await watch(w, w.matchId)).status).toBe(403);
    expect(await listed(w)).not.toContain(w.matchId);
  });

  it('the end shows only after the delay; the setting changes the delay', async () => {
    const [w, b] = await match('public');
    const viewer = await person();
    await play(t, w, b, ['d2d4', 'd7d5']);
    expect((await w.simple('match:resign')).ok).toBe(true);
    await w.waitFor((s) => s.status === 'finished');
    expect((await viewOf(viewer, w.matchId)).status).toBe('active');
    expect(await listed(viewer)).not.toContain(w.matchId);
    t.clock.advance(31_000);
    const v = await viewOf(viewer, w.matchId);
    expect(v.status).toBe('finished');
    expect(v.game.result).toBe('0-1');
    // Long after the end the match is no longer watchable.
    t.clock.advance(2 * 60_000);
    expect((await watch(viewer, w.matchId)).status).toBe(404);

    await admin.http.patch('/admin/settings', { spectatorDelaySec: 0 });
    const [w2, b2] = await match('public');
    await play(t, w2, b2, ['c2c4']);
    expect((await viewOf(viewer, w2.matchId)).game.moves).toHaveLength(1);
    await admin.http.patch('/admin/settings', { spectatorDelaySec: 30 });
  });
});

it('a vote shows its options to viewers but not who voted for what', async () => {
  const [w, b] = await match('public');
  const viewer = await person();
  await play(t, w, b, [
    'e2e4',
    'e7e5',
    'g1f3',
    'b8c6',
    'f1c4',
    'g8f6',
    'b1c3',
    'f8c5',
    'd2d3',
    'd7d6',
  ]);
  const vote = (
    await w.waitFor((s) => s.game.laws?.vote !== null && s.game.laws?.vote !== undefined)
  ).game.laws!.vote!;
  expect((await w.vote(vote.options[0]!)).ok).toBe(true);
  await b.waitFor((s) => Object.keys(s.game.laws?.vote?.votes ?? {}).length === 1);
  t.clock.advance(1_000);
  const res = (await viewOf(viewer, w.matchId)).game;
  t.clock.advance(30_000);
  const v = (await viewOf(viewer, w.matchId)).game;
  expect(res.laws?.vote ?? null).toBeNull();
  expect(v.laws?.vote?.options).toEqual(vote.options);
  expect(v.laws?.vote?.votes).toEqual({});
});

describe('privacy and blocks (F-10)', () => {
  it('rooms default to friends of either player; private hides; blocks hide', async () => {
    const [w, b] = await match();
    const stranger = await person();
    const friend = await person();
    await befriend(friend, b);
    expect((await watch(stranger, w.matchId)).body).toEqual({ code: 'MATCH_NOT_FOUND' });
    expect(await listed(stranger)).not.toContain(w.matchId);
    expect((await watch(friend, w.matchId)).status).toBe(200);
    expect(await listed(friend)).toContain(w.matchId);
    // A block by the other player hides the match even from a friend of one player.
    await w.http.post('/blocks', { username: friend.name });
    expect((await watch(friend, w.matchId)).status).toBe(404);
    expect(await listed(friend)).not.toContain(w.matchId);

    const [pw, pb] = await match('private');
    const pf = await person();
    await befriend(pf, pw);
    expect((await watch(pf, pw.matchId)).status).toBe(404);
    expect(await listed(pf)).not.toContain(pb.matchId);
    expect((await watch(pf, '00000000-0000-4000-8000-000000000000')).status).toBe(404);
  });
});

describe('viewer limits (F-10)', () => {
  it('at most maxSpectators; one match per viewer; leaving and inactivity free a place', async () => {
    await admin.http.patch('/admin/settings', { maxSpectators: 1 });
    const [w] = await match('public');
    const [w2] = await match('public');
    const [v1, v2] = [await person(), await person()];
    expect((await watch(v1, w.matchId)).status).toBe(200);
    expect((await watch(v1, w.matchId)).status).toBe(200); // the same viewer again
    expect((await watch(v2, w.matchId)).body).toEqual({
      code: 'SPECTATORS_FULL',
      params: { max: 1 },
    });
    // Watching another match leaves the first.
    expect((await watch(v1, w2.matchId)).status).toBe(200);
    expect((await watch(v2, w.matchId)).status).toBe(200);
    expect((await watch(v1, w.matchId)).status).toBe(409);
    expect((await v2.http.request('DELETE', '/spectate')).status).toBe(204);
    expect((await watch(v1, w.matchId)).status).toBe(200);
    t.clock.advance(SPECTATOR_TTL_MS);
    expect((await watch(v2, w.matchId)).status).toBe(200);
    await admin.http.patch('/admin/settings', { maxSpectators: 50 });
  });

  it('computer and random matches are public', async () => {
    const p = await person();
    const res = await p.http.post('/ai-matches', {
      level: 'easy',
      timeControl: { initialMs: 300_000, incrementMs: 0 },
      colorPref: 'white',
      laws: false,
    });
    const matchId = (res.body as { matchId: string }).matchId;
    const viewer = await person();
    expect(await listed(viewer)).toContain(matchId);
    expect((await viewOf(viewer, matchId)).black.bot).toBe('easy');
  });
});
