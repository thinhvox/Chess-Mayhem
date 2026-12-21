import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { asc, eq } from 'drizzle-orm';
import { replayGame, type GameCommand } from '@chess/engine';
import { SOCKET_MAX_PAYLOAD_BYTES } from '@chess/shared';
import { matchEvents, matches } from '../src/db/schema.js';
import { gameOptionsOf } from '../src/match/manager.js';
import { SOCKET_RATE } from '../src/realtime/gateway.js';
import { Client, ORIGIN, createTestApp, type TestApp } from './helpers/app.js';
import { Player, actionId, listen, openSocket, play, startMatch } from './helpers/socket.js';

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
const names = (): [string, string] => [`rt_w_${n}`, `rt_b_${n++}`];
async function match(opts?: Parameters<typeof startMatch>[3]): Promise<[Player, Player]> {
  const pair = await startMatch(t, url, names(), opts);
  players.push(...pair);
  return pair;
}

/** Five full rounds that no law can interfere with (laws start only after the first vote). */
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

async function eventsOf(matchId: string) {
  return t.database.db
    .select()
    .from(matchEvents)
    .where(eq(matchEvents.matchId, matchId))
    .orderBy(asc(matchEvents.seq));
}

async function matchRow(matchId: string) {
  const [row] = await t.database.db.select().from(matches).where(eq(matches.id, matchId));
  return row!;
}

describe('socket connection', () => {
  it('refuses a socket without a valid session', async () => {
    expect(await openSocket(url, { origin: ORIGIN })).toEqual({ error: 'UNAUTHORIZED' });
    const forged = await openSocket(url, { origin: ORIGIN, cookie: 'sid=forged' });
    expect(forged).toEqual({ error: 'UNAUTHORIZED' });
  });

  it('refuses a socket from a foreign Origin, even with a valid session', async () => {
    const c = new Client(t.app);
    await c.register('rt_origin');
    const r = await openSocket(url, {
      origin: 'https://evil.example',
      cookie: `sid=${c.cookies.get('sid')}`,
    });
    expect('error' in r).toBe(true);
  });

  it('the host waiting in the room is told when the guest joins', async () => {
    const host = await Player.create(t, url, 'rt_host');
    const guest = await Player.create(t, url, 'rt_guest');
    players.push(host, guest);
    const created = await host.http.post('/rooms', {
      timeControl: { initialMs: 300_000, incrementMs: 0 },
      colorPref: 'random',
      laws: false,
    });
    const code = (created.body as { room: { code: string } }).room.code;
    expect(await host.emit('room:watch', { code })).toEqual({ ok: true });
    expect((await guest.emit('room:watch', { code })).ok).toBe(false); // not the guest's room
    const joined = await guest.http.post(`/rooms/${code}/join`);
    const matchId = (joined.body as { room: { matchId: string } }).room.matchId;
    const deadline = Date.now() + 3_000;
    while (host.roomStarted.length === 0 && Date.now() < deadline) {
      await new Promise((r) => setTimeout(r, 10));
    }
    expect(host.roomStarted).toEqual([matchId]);
  });
});

describe('a full game over sockets', () => {
  it('plays 5 rounds, votes, announces and activates a law, ends by resignation', async () => {
    const [w, b] = await match();
    expect(w.state).toMatchObject({ version: 0, status: 'active', movesFrom: 0 });
    expect(w.state.players.w.username).toBe(w.name);
    // Black joined second, so Black's first state already shows White connected.
    expect(b.state.players.w).toMatchObject({ username: w.name, connected: true });
    expect(b.state.players.b).toMatchObject({ username: b.name, connected: true });
    expect(JSON.stringify(w.state)).not.toMatch(/seed/i);

    await play(t, w, b, FIVE_ROUNDS);
    const voting = await b.waitFor((s) => s.game.status === 'voting', 'vote');
    const options = voting.game.laws!.vote!.options;
    expect(options).toHaveLength(4);
    expect(voting.notices.some((x) => x.type === 'law' && x.event.type === 'vote_started')).toBe(
      true,
    );

    // A move during the vote is refused; votes are public as soon as they are cast.
    expect(await w.move('h2h3')).toEqual({ ok: false, error: { code: 'VOTE_IN_PROGRESS' } });
    t.clock.advance(2_000);
    expect(await w.vote(options[2]!)).toEqual({ ok: true });
    const seen = await b.waitFor((s) => s.game.laws?.vote?.votes.w === options[2], 'white vote');
    expect(seen.game.laws!.vote!.votes.b).toBeUndefined();
    expect(await b.vote(options[2]!)).toEqual({ ok: true });
    const announced = await w.waitFor((s) => s.game.laws?.pending?.id === options[2], 'pending');
    expect(announced.game.status).toBe('active');
    expect(announced.notices.map((x) => x.type === 'law' && x.event.type)).toContain(
      'law_announced',
    );

    // One more round, then the law is active.
    await play(t, w, b, [w.state.game.legalMoves[0]!]);
    await play(t, w, b, [b.state.game.legalMoves[0]!]);
    const active = await w.waitFor((s) => s.game.laws?.active.length === 1, 'active law');
    expect(active.game.laws!.active[0]!.id).toBe(options[2]);

    t.clock.advance(1_000);
    expect(await b.simple('match:resign')).toEqual({ ok: true });
    const end = await w.waitFor((s) => s.status === 'finished', 'end');
    expect(end.game).toMatchObject({ result: '1-0', endReason: 'resignation' });

    // Both players saw every state, in order, and hold the same move list.
    for (const p of [w, b]) expect(p.problems).toEqual([]);
    expect(w.moves.map((m) => m.uci)).toEqual(b.moves.map((m) => m.uci));
    expect(w.moves).toHaveLength(12);

    // The log has one row per state sent, and rebuilds exactly the same game (P-02).
    const rows = await eventsOf(w.matchId);
    expect(rows.map((r) => r.seq)).toEqual(rows.map((_, i) => i + 1));
    expect(rows.at(-1)!.seq).toBe(end.seq);
    const row = await matchRow(w.matchId);
    expect(row).toMatchObject({ status: 'finished', result: '1-0', endReason: 'resignation' });
    const replayed = replayGame(
      gameOptionsOf(row),
      rows
        .filter((r) => r.type === 'cmd')
        .map((r) => (r.payload as { command: GameCommand }).command),
    );
    expect(replayed.fen).toBe(end.game.fen);
    expect(replayed.result).toBe('1-0');
  });
});

describe('server timers (no client message needed)', () => {
  it('a flag falls on the server clock', async () => {
    const [w, b] = await match({ timeControl: { initialMs: 60_000, incrementMs: 0 }, laws: false });
    await play(t, w, b, ['e2e4', 'e7e5', 'g1f3']); // clocks start after each side's first move
    t.clock.advance(60_000);
    const end = await w.waitFor((s) => s.status === 'finished', 'flag');
    expect(end.game).toMatchObject({ result: '1-0', endReason: 'timeout' });
    expect(end.game.clock!.b).toBe(0);
    expect((await matchRow(w.matchId)).endReason).toBe('timeout');
    expect(await b.move('b8c6')).toEqual({ ok: false, error: { code: 'MATCH_NOT_ACTIVE' } });
  });

  it('a move arriving after the flag fell loses on time and is logged as such', async () => {
    const [w, b] = await match({ timeControl: { initialMs: 60_000, incrementMs: 0 }, laws: false });
    await play(t, w, b, ['e2e4', 'e7e5', 'g1f3']);
    // Stop the timer from firing so the late move itself discovers the flag.
    t.clock.time += 61_000;
    expect(await b.move('b8c6')).toEqual({ ok: false, error: { code: 'MATCH_NOT_ACTIVE' } });
    const end = await w.waitFor((s) => s.status === 'finished', 'flag');
    expect(end.game.endReason).toBe('timeout');
    const rows = await eventsOf(w.matchId);
    expect((rows.at(-1)!.payload as { command: GameCommand }).command.type).toBe('tick');
  });

  it('no first move within 30 s aborts the match (D-018)', async () => {
    const [w] = await match();
    t.clock.advance(30_000);
    const end = await w.waitFor((s) => s.status === 'cancelled', 'abort');
    expect(end.cancelReason).toBe('aborted');
    expect(end.game.endReason).toBe('first_move_timeout');
    expect(await matchRow(w.matchId)).toMatchObject({ status: 'cancelled', result: null });
  });

  it('a missing vote is cast at random at the deadline', async () => {
    const [w, b] = await match();
    await play(t, w, b, FIVE_ROUNDS);
    const voting = await w.waitFor((s) => s.game.status === 'voting', 'vote');
    expect(await w.vote(voting.game.laws!.vote!.options[0]!)).toEqual({ ok: true });
    t.clock.advance(15_000);
    const after = await b.waitFor((s) => (s.game.laws?.pending ?? null) !== null, 'resolved');
    const casts = after.notices.flatMap((x) => (x.type === 'law' ? [x.event] : []));
    expect(casts).toContainEqual(
      expect.objectContaining({ type: 'vote_cast', color: 'b', random: true }),
    );
    expect(after.game.status).toBe('active');
  });
});

describe('draws', () => {
  it('offer → decline (the offerer is told) → offer → accept', async () => {
    const [w, b] = await match({ laws: false });
    await play(t, w, b, ['d2d4', 'd7d5']);
    expect(await w.simple('match:draw-offer')).toEqual({ ok: true });
    await b.waitFor((s) => s.game.drawOffer === 'w', 'offer');
    expect(await w.drawRespond(true)).toEqual({ ok: false, error: { code: 'DRAW_OFFER_NONE' } });
    expect(await b.drawRespond(false)).toEqual({ ok: true });
    const declined = await w.waitFor((s) => s.notices.some((x) => x.type === 'draw_declined'));
    expect(declined.game.drawOffer).toBeNull();
    expect(await w.simple('match:draw-offer')).toEqual({ ok: true });
    expect(await b.drawRespond(true)).toEqual({ ok: true });
    const end = await w.waitFor((s) => s.status === 'finished');
    expect(end.game).toMatchObject({ result: '1/2-1/2', endReason: 'draw_agreement' });
  });
});

describe('malicious clients', () => {
  it('moving out of turn, the opponent’s pieces, illegal or malformed moves', async () => {
    const [w, b] = await match({ laws: false });
    expect(await b.move('e7e5')).toEqual({ ok: false, error: { code: 'NOT_YOUR_TURN' } });
    expect(await w.move('e7e5')).toEqual({ ok: false, error: { code: 'MOVE_ILLEGAL' } });
    expect(await w.move('e2e5')).toEqual({ ok: false, error: { code: 'MOVE_ILLEGAL' } });
    for (const uci of ['e2-e4', 'O-O', 'e2e4k', '', 42]) {
      expect(await w.move(uci as string)).toEqual({
        ok: false,
        error: { code: 'VALIDATION_FAILED' },
      });
    }
    const base = { matchId: w.matchId, clientActionId: actionId(), expectedVersion: 0 };
    // The client cannot send its own time, or any other unknown field.
    expect(await w.emit('match:move', { ...base, uci: 'e2e4', at: 0 })).toEqual({
      ok: false,
      error: { code: 'VALIDATION_FAILED' },
    });
    expect(await w.emit('match:move', null)).toEqual({
      ok: false,
      error: { code: 'VALIDATION_FAILED' },
    });
    expect(w.state.version).toBe(0);
    expect((await eventsOf(w.matchId)).filter((r) => r.type === 'cmd')).toHaveLength(0);
  });

  it('votes: outside a vote, twice, for a law not offered', async () => {
    const [w, b] = await match();
    expect(await w.vote('L-001')).toEqual({ ok: false, error: { code: 'VOTE_NOT_ACTIVE' } });
    await play(t, w, b, FIVE_ROUNDS);
    const voting = await w.waitFor((s) => s.game.status === 'voting');
    const offered = voting.game.laws!.vote!.options;
    const notOffered = ['L-001', 'L-002', 'L-003', 'L-004', 'L-005'].find(
      (id) => !offered.includes(id),
    )!;
    expect(await w.vote(notOffered)).toEqual({
      ok: false,
      error: { code: 'VOTE_INVALID_OPTION' },
    });
    expect(await w.vote(offered[0]!)).toEqual({ ok: true });
    expect(await w.vote(offered[1]!)).toEqual({ ok: false, error: { code: 'VOTE_ALREADY_CAST' } });
  });

  it('a stale expectedVersion is refused', async () => {
    const [w, b] = await match({ laws: false });
    await play(t, w, b, ['e2e4']);
    expect(await b.simple('match:draw-offer')).toEqual({ ok: true });
    await w.waitFor((s) => s.game.drawOffer === 'b');
    expect(await b.move('e7e5', 1)).toEqual({ ok: false, error: { code: 'STALE_VERSION' } });
    expect(await b.move('e7e5', 2)).toEqual({ ok: true });
  });

  it('a repeated clientActionId is answered once and applied once', async () => {
    const [w] = await match({ laws: false });
    const id = actionId();
    t.clock.advance(1_000);
    const first = await w.move('e2e4', 0, id);
    const again = await w.move('e2e4', 0, id);
    const other = await w.move('d2d4', 0, id); // same id, different content: still the first answer
    expect([first, again, other]).toEqual([{ ok: true }, { ok: true }, { ok: true }]);
    await w.waitFor((s) => s.version === 1);
    const rows = (await eventsOf(w.matchId)).filter((r) => r.type === 'cmd');
    expect(rows).toHaveLength(1);
    expect(rows[0]!.clientActionId).toBe(id);
  });

  it('an outsider can neither join nor command a match', async () => {
    const [w] = await match({ laws: false });
    const outsider = await Player.create(t, url, `rt_outsider_${n}`);
    players.push(outsider);
    expect(await outsider.join(w.matchId)).toEqual({
      ok: false,
      error: { code: 'NOT_A_PLAYER' },
    });
    const forged = {
      matchId: w.matchId,
      clientActionId: actionId(),
      expectedVersion: 0,
      uci: 'e2e4',
    };
    expect(await outsider.emit('match:move', forged)).toEqual({
      ok: false,
      error: { code: 'NOT_A_PLAYER' },
    });
    expect(
      await outsider.emit('match:resign', { matchId: w.matchId, clientActionId: actionId() }),
    ).toEqual({
      ok: false,
      error: { code: 'NOT_A_PLAYER' },
    });
    expect(await outsider.join('00000000-0000-4000-8000-000000000000')).toEqual({
      ok: false,
      error: { code: 'MATCH_NOT_FOUND' },
    });
  });

  it('an oversized payload closes the socket', async () => {
    const [w] = await match({ laws: false });
    const huge = 'x'.repeat(SOCKET_MAX_PAYLOAD_BYTES * 2);
    w.socket.emit('match:move', { matchId: w.matchId, junk: huge } as never, () => undefined);
    const deadline = Date.now() + 3_000;
    while (!w.disconnected && Date.now() < deadline) await new Promise((r) => setTimeout(r, 10));
    expect(w.disconnected).toBe(true);
  });

  it('spamming events is rate limited, then disconnected', async () => {
    const [w] = await match({ laws: false });
    const sync = { matchId: w.matchId };
    const acks = await Promise.all(
      Array.from({ length: SOCKET_RATE.max + 5 }, () => w.emit('match:sync', sync)),
    );
    expect(acks.filter((a) => !a.ok && a.error.code === 'RATE_LIMITED').length).toBeGreaterThan(0);
    for (let i = 0; i < SOCKET_RATE.max * SOCKET_RATE.disconnectAfter; i++) {
      w.socket.emit('match:sync', sync, () => undefined);
    }
    const deadline = Date.now() + 3_000;
    while (!w.disconnected && Date.now() < deadline) await new Promise((r) => setTimeout(r, 10));
    expect(w.disconnected).toBe(true);
  });
});
