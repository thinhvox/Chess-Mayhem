import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { eq } from 'drizzle-orm';
import { ENGINE_VERSION } from '@chess/engine';
import type { MatchHistoryPage, ProfileView, ReplayView } from '@chess/shared';
import { matches, users } from '../src/db/schema.js';
import { BOT_IDS } from '../src/match/bots.js';
import { Client, createTestApp, type TestApp } from './helpers/app.js';
import { Player, listen, play, startMatch } from './helpers/socket.js';

// PLAN-M5 M5.2: profiles, statistics, match history and replays (real Postgres, real sockets).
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
async function match(laws = true): Promise<[Player, Player]> {
  const pair = await startMatch(t, url, [`pf_w_${n}`, `pf_b_${n++}`], { laws });
  players.push(...pair);
  return pair;
}
async function outsider(): Promise<Client> {
  const c = new Client(t.app);
  expect((await c.register(`pf_o_${n++}`)).status).toBe(201);
  return c;
}

const FIVE_ROUNDS = [
  'g1f3',
  'g8f6',
  'b1c3',
  'b8c6',
  'e2e3',
  'e7e6',
  'f1e2',
  'f8e7',
  'a2a3',
  'a7a6',
];

/** A full law game, as in realtime.test: vote, announcement, activation, resignation by Black. */
async function lawGame(): Promise<{ w: Player; b: Player; lawId: string; votes: string[] }> {
  const [w, b] = await match();
  await play(t, w, b, FIVE_ROUNDS);
  const voting = await b.waitFor((s) => s.game.status === 'voting', 'vote');
  const options = voting.game.laws!.vote!.options;
  t.clock.advance(2_000);
  expect(await w.vote(options[2]!)).toEqual({ ok: true });
  expect(await b.vote(options[2]!)).toEqual({ ok: true });
  await w.waitFor((s) => s.game.laws?.pending?.id === options[2], 'pending');
  await play(t, w, b, [w.state.game.legalMoves[0]!]);
  await play(t, w, b, [b.state.game.legalMoves[0]!]);
  await w.waitFor((s) => s.game.laws?.active.length === 1, 'active law');
  t.clock.advance(1_000);
  expect(await w.simple('match:draw-offer')).toEqual({ ok: true });
  expect(await b.drawRespond(false)).toEqual({ ok: true });
  expect(await b.simple('match:resign')).toEqual({ ok: true });
  await w.waitFor((s) => s.status === 'finished', 'end');
  return { w, b, lawId: options[2]!, votes: [options[2]!, options[2]!] };
}

describe('replay (C-09)', () => {
  it('rebuilds moves, laws in force, votes, draw/resign events and statistics; no seed', async () => {
    const { w, b, lawId } = await lawGame();
    const res = await w.http.get(`/matches/${w.matchId}/replay`);
    expect(res.status).toBe(200);
    const { replay } = res.body as { replay: ReplayView };
    expect(JSON.stringify(res.body)).not.toMatch(/seed/i);
    expect(replay).toMatchObject({
      status: 'finished',
      result: '1-0',
      endReason: 'resignation',
      laws: true,
      white: { username: w.name, bot: null },
      black: { username: b.name, bot: null },
    });
    // Same moves as the players saw.
    expect(replay.moves.map((m) => m.uci)).toEqual(w.moves.map((m) => m.uci));
    expect(replay.moves.at(-1)!.fenAfter).toBe(w.moves.at(-1)!.fenAfter);
    // Move 10 started the vote; the law was announced after it and active after move 12.
    expect(replay.moves[9]!.activeLaws).toEqual([]);
    expect(replay.moves[10]!.pendingLaw?.id).toBe(lawId);
    expect(replay.moves[11]!.activeLaws.map((l) => l.id)).toEqual([lawId]);
    expect(replay.moves[11]!.pendingLaw).toBeNull();
    // Each player's vote is in the timeline.
    const cast = replay.lawEvents.filter((e) => e.type === 'vote_cast');
    expect(cast.map((e) => e.type === 'vote_cast' && [e.color, e.lawId])).toEqual([
      ['w', lawId],
      ['b', lawId],
    ]);
    expect(replay.lawEvents.map((e) => e.type)).toEqual(
      expect.arrayContaining(['vote_started', 'vote_resolved', 'law_announced', 'law_activated']),
    );
    expect(replay.events).toEqual([
      { type: 'draw_offer', ply: 12, color: 'w' },
      { type: 'draw_decline', ply: 12, color: 'b' },
      { type: 'resign', ply: 12, color: 'b' },
    ]);
    // Clock times advance 1 s per move in `play`, so each side thought ~6 s (first moves too).
    expect(replay.stats.totalMoves).toBe(12);
    expect(replay.stats.lawsUsed).toEqual([lawId]);
    expect(replay.stats.thinkMs.w).toBe(
      replay.moves.filter((m) => m.color === 'w').reduce((s, m) => s + (m.spentMs ?? 0), 0),
    );
    expect(replay.stats.thinkMs.w).toBeGreaterThan(0);
    expect(replay.stats.durationMs).toBeGreaterThan(0);
    expect(replay.moves[1]!.atMs).toBeGreaterThan(replay.moves[0]!.atMs);
  });

  it('counts captured pieces for each side', async () => {
    const [w, b] = await match(false);
    await play(t, w, b, ['e2e4', 'd7d5', 'e4d5', 'd8d5', 'b1c3', 'd5a2', 'a1a2']);
    expect(await b.simple('match:resign')).toEqual({ ok: true });
    await w.waitFor((s) => s.status === 'finished', 'end');
    const { replay } = (await b.http.get(`/matches/${w.matchId}/replay`)).body as {
      replay: ReplayView;
    };
    expect(replay.laws).toBe(false);
    expect(replay.stats.captured).toEqual({ w: ['p', 'q'], b: ['p', 'p'] });
  });

  it('is refused while the match is still running', async () => {
    const [w, b] = await match();
    await play(t, w, b, ['e2e4']);
    const res = await w.http.get(`/matches/${w.matchId}/replay`);
    expect(res).toMatchObject({ status: 409, body: { code: 'MATCH_NOT_FINISHED' } });
  });
});

describe('privacy (C-04)', () => {
  it('history and replays are private by default and public once a player opts in', async () => {
    const [w, b] = await match(false);
    await play(t, w, b, ['e2e4', 'e7e5']);
    expect(await w.simple('match:resign')).toEqual({ ok: true });
    await b.waitFor((s) => s.status === 'finished', 'end');
    const o = await outsider();

    // Profile: any logged-in user; history and replay: only the owner / the players.
    expect((await o.get(`/users/${w.name}`)).status).toBe(200);
    expect(await o.get(`/users/${w.name}/matches`)).toMatchObject({
      status: 403,
      body: { code: 'FORBIDDEN' },
    });
    expect(await o.get(`/matches/${w.matchId}/replay`)).toMatchObject({
      status: 404,
      body: { code: 'MATCH_NOT_FOUND' },
    });
    expect((await w.http.get(`/users/${w.name}/matches`)).status).toBe(200);
    expect((await w.http.get(`/users/${b.name}/matches`)).status).toBe(403);

    // Black opens their history: their matches become visible to everyone.
    expect((await b.http.patch('/account/settings', { historyVisibility: 'public' })).status).toBe(
      200,
    );
    expect((await o.get(`/users/${b.name}/matches`)).status).toBe(200);
    expect((await o.get(`/matches/${w.matchId}/replay`)).status).toBe(200);
    expect((await o.get(`/users/${w.name}/matches`)).status).toBe(403);
    const profile = (await o.get(`/users/${b.name.toUpperCase()}`)).body as {
      profile: ProfileView;
    };
    expect(profile.profile).toMatchObject({ username: b.name, historyPublic: true });
  });

  it('needs a session; computer opponents, deleted and unknown users have no profile', async () => {
    const guest = new Client(t.app);
    expect((await guest.get('/users/cpu_easy')).status).toBe(401);
    const o = await outsider();
    for (const name of ['cpu_easy', 'nobody_here', 'x'.repeat(65)]) {
      expect(await o.get(`/users/${name}`)).toMatchObject({ status: 404 });
    }
    const gone = new Client(t.app);
    const name = `pf_gone_${n++}`;
    expect((await gone.register(name, 'correct horse')).status).toBe(201);
    expect((await gone.post('/account/delete', { password: 'correct horse' })).status).toBe(204);
    expect((await o.get(`/users/${name}`)).status).toBe(404);
    expect((await o.get(`/matches/not-a-uuid/replay`)).status).toBe(404);
  });
});

describe('statistics and history (C-05)', () => {
  it('counts wins/losses/draws vs people and vs the computer; cancelled matches do not count', async () => {
    const [w, b] = await match(false);
    await play(t, w, b, ['e2e4', 'e7e5']);
    expect(await b.simple('match:resign')).toEqual({ ok: true });
    await w.waitFor((s) => s.status === 'finished', 'end');

    // Matches against the computer, written directly (the AI itself is tested in ai.test).
    const [me] = await t.database.db.select().from(users).where(eq(users.username, w.name));
    const base = {
      mode: 'ai' as const,
      whiteId: me!.id,
      blackId: BOT_IDS.easy,
      timeControl: { initialMs: 300_000, incrementMs: 0 },
      engineVersion: ENGINE_VERSION,
      lawConfig: null,
      rngSeed: 1,
      createdAt: new Date(t.clock.now()),
      endedAt: new Date(t.clock.now()),
    };
    await t.database.db.insert(matches).values([
      { ...base, status: 'finished', result: '0-1', endReason: 'checkmate' },
      { ...base, status: 'finished', result: '1/2-1/2', endReason: 'stalemate' },
      { ...base, status: 'cancelled', result: null, endReason: 'aborted' },
    ]);

    const { profile } = (await b.http.get(`/users/${w.name}`)).body as { profile: ProfileView };
    expect(profile.stats).toEqual({
      vsPeople: { wins: 1, losses: 0, draws: 0 },
      vsComputer: { wins: 0, losses: 1, draws: 1 },
    });
    expect(JSON.stringify(profile)).not.toMatch(/elo|rating|xp|level/i);
    const other = (await w.http.get(`/users/${b.name}`)).body as { profile: ProfileView };
    expect(other.profile.stats.vsPeople).toEqual({ wins: 0, losses: 1, draws: 0 });

    // History lists cancelled matches too, newest first, with the opponent and move count.
    const page = (await w.http.get(`/users/${w.name}/matches`)).body as MatchHistoryPage;
    expect(page).toMatchObject({ page: 1, pageSize: 20, total: 4 });
    const people = page.items.find((i) => i.id === w.matchId)!;
    expect(people).toMatchObject({
      color: 'w',
      opponent: { username: b.name, bot: null },
      status: 'finished',
      result: '1-0',
      moves: 2,
    });
    expect(page.items.filter((i) => i.opponent.bot === 'easy')).toHaveLength(3);
    expect(page.items.some((i) => i.status === 'cancelled')).toBe(true);
    expect(
      ((await w.http.get(`/users/${w.name}/matches?page=2`)).body as MatchHistoryPage).items,
    ).toEqual([]);
    expect((await w.http.get(`/users/${w.name}/matches?page=0`)).status).toBe(400);
  });
});

describe('pinned law catalog (PLAN-M6 E-02)', () => {
  it('new matches store the catalog; matches stored before use the ten M2 laws', async () => {
    const { LAW_CATALOG, LEGACY_LAW_IDS } = await import('@chess/engine');
    const { gameOptionsOf } = await import('../src/match/manager.js');
    const [w] = await match(true);
    const [row] = await t.database.db.select().from(matches).where(eq(matches.id, w.matchId));
    expect(row!.lawConfig).toEqual({
      catalogIds: LAW_CATALOG.map((l) => l.id),
      balanceFilter: true,
      alternateFirstMover: true,
    });
    expect(gameOptionsOf(row!).laws?.balanceFilter).toBe(true);
    expect(gameOptionsOf(row!).laws?.catalogIds).toEqual(LAW_CATALOG.map((l) => l.id));
    const old = gameOptionsOf({ ...row!, lawConfig: {} });
    expect(old.laws?.catalogIds).toEqual(LEGACY_LAW_IDS);
    expect(old.laws?.balanceFilter).toBeUndefined();
    expect(old.laws?.alternateFirstMover).toBeUndefined();
    expect(LEGACY_LAW_IDS).toHaveLength(10);
    // Plain data: it goes to the AI worker with postMessage.
    expect(() => structuredClone(old)).not.toThrow();
  });
});
