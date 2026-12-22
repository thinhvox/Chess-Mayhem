import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { and, count, eq } from 'drizzle-orm';
import { ABANDON_TIMEOUT_MS } from '@chess/shared';
import { matchEvents, matches } from '../src/db/schema.js';
import { EVICT_AFTER_MS } from '../src/match/actor.js';
import { createTestApp, type TestApp } from './helpers/app.js';
import { Player, listen, play, startMatch } from './helpers/socket.js';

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
async function match(laws = false): Promise<[Player, Player]> {
  const pair = await startMatch(t, url, [`pr_w_${n}`, `pr_b_${n++}`], { laws });
  all.push(...pair);
  return pair;
}

/** Closes a player's socket and waits until the server has processed it. */
async function leave(p: Player, watcher: Player): Promise<void> {
  const color = p === watcher ? null : p.name.includes('_w_') ? 'w' : 'b';
  const after = watcher.state.seq;
  const logged = await presenceEvents(watcher.matchId);
  p.close();
  if (color) {
    await watcher.waitFor(
      (s) => s.seq > after && s.notices.some((x) => x.type === 'presence' && !x.connected),
      `${p.name} away`,
    );
  } else {
    // Nobody is left to receive a notice: wait until the server has logged the disconnect, so
    // that a fake-clock advance afterwards is measured from it (no race on a slow machine).
    const deadline = Date.now() + 5_000;
    while ((await presenceEvents(watcher.matchId)) === logged) {
      if (Date.now() > deadline) throw new Error(`timed out: ${p.name} away`);
      await new Promise((r) => setTimeout(r, 10));
    }
    // The log row is written before the actor finishes handling the disconnect (it then starts
    // the abandonment timer): let its queue drain before the test moves the fake clock.
    const actor = await t.ctx.matches.get(watcher.matchId);
    await actor?.run(() => undefined);
  }
}

async function presenceEvents(matchId: string): Promise<number> {
  const [row] = await t.database.db
    .select({ n: count() })
    .from(matchEvents)
    .where(and(eq(matchEvents.matchId, matchId), eq(matchEvents.type, 'presence')));
  return row!.n;
}

/** Opens a new socket for the same browser session and joins the match again. */
async function back(p: Player, matchId: string): Promise<void> {
  await p.connect(url);
  expect(await p.join(matchId)).toEqual({ ok: true });
  await p.waitFor((s) => s.movesFrom === 0 && s.matchId === matchId, 'full state');
}

const status = async (id: string) =>
  (await t.database.db.select().from(matches).where(eq(matches.id, id)))[0]!;

const until = async (cond: () => boolean, what: string): Promise<void> => {
  const deadline = Date.now() + 3_000;
  while (!cond()) {
    if (Date.now() > deadline) throw new Error(`timed out: ${what}`);
    await new Promise((r) => setTimeout(r, 10));
  }
};

describe('presence and reconnect', () => {
  it('the opponent sees a player leave and come back; the game resumes exactly', async () => {
    const [w, b] = await match();
    await play(t, w, b, ['e2e4', 'e7e5', 'g1f3']);
    await leave(b, w);
    const away = w.state;
    expect(away.players.b.connected).toBe(false);
    expect(away.notices).toContainEqual({ type: 'presence', color: 'b', connected: false });

    await back(b, w.matchId);
    const seen = await w.waitFor((s) => s.players.b.connected, 'b back');
    expect(seen.notices).toContainEqual({ type: 'presence', color: 'b', connected: true });
    // The reconnected player has the same position and moves as the one who stayed.
    expect(b.state.game.fen).toBe(w.state.game.fen);
    expect(b.moves.map((m) => m.uci)).toEqual(['e2e4', 'e7e5', 'g1f3']);
    expect(b.state.seq).toBe(w.state.seq);
    await play(t, w, b, ['b8c6']);
    expect(w.problems).toEqual([]);
  });

  it('a vote while a player is away is decided at the deadline; they see it on return', async () => {
    const [w, b] = await match(true);
    await play(t, w, b, ['g1f3', 'g8f6', 'b1c3', 'b8c6', 'e2e3', 'e7e6', 'f1e2', 'f8e7', 'a2a3']);
    await leave(b, w);
    t.clock.advance(1_000);
    expect(await w.move('h2h3')).toEqual({ ok: false, error: { code: 'NOT_YOUR_TURN' } });
    // Black is away: Black's clock runs (5 min); the opponent cannot move for them.
    await back(b, w.matchId);
    await play(t, w, b, ['a7a6']);
    const voting = await w.waitFor((s) => s.game.status === 'voting', 'vote');
    await leave(b, w);
    expect(await w.vote(voting.game.laws!.vote!.options[1]!)).toEqual({ ok: true });
    t.clock.advance(15_000);
    await w.waitFor((s) => (s.game.laws?.pending ?? null) !== null, 'resolved');
    await back(b, w.matchId);
    expect(b.state.game.laws!.pending).toEqual(w.state.game.laws!.pending);
    expect(b.state.game.status).toBe('active');
  });
});

describe('abandonment (Q-08)', () => {
  it('one player away: the match goes on', async () => {
    const [w, b] = await match();
    await play(t, w, b, ['d2d4', 'd7d5']);
    await leave(b, w);
    t.clock.advance(ABANDON_TIMEOUT_MS + 1_000);
    await new Promise((r) => setTimeout(r, 100));
    expect(w.state.status).toBe('active');
  });

  it('both away for 60 s: cancelled; coming back in time cancels the countdown', async () => {
    const [w, b] = await match();
    await play(t, w, b, ['d2d4', 'd7d5']);
    const id = w.matchId;
    await leave(b, w);
    await leave(w, w);
    t.clock.advance(ABANDON_TIMEOUT_MS - 1_000);
    await back(w, id); // just in time
    t.clock.advance(5_000);
    expect(w.state.status).toBe('active');
    await leave(w, w);
    t.clock.advance(ABANDON_TIMEOUT_MS);
    const row = await (async () => {
      for (let i = 0; i < 100; i++) {
        const r = await status(id);
        if (r.status !== 'active') return r;
        await new Promise((res) => setTimeout(res, 20));
      }
      return status(id);
    })();
    expect(row).toMatchObject({ status: 'cancelled', endReason: 'abandoned', result: null });
    await back(w, id);
    expect(w.state).toMatchObject({ status: 'cancelled', cancelReason: 'abandoned' });
    expect(await w.move('c2c4')).toEqual({ ok: false, error: { code: 'MATCH_NOT_ACTIVE' } });
  });
});

describe('several devices', () => {
  it('the newest device controls; the old one is told and can only watch', async () => {
    const [w, b] = await match();
    const tablet = new Player(w.http, `${w.name}_tablet`);
    all.push(tablet);
    let lost = 0;
    await tablet.connect(url);
    w.socket.on('match:control-lost', () => lost++);
    expect(await tablet.join(w.matchId)).toEqual({ ok: true });
    await until(() => lost === 1, 'control-lost');

    expect(await w.move('e2e4')).toEqual({ ok: false, error: { code: 'CONTROL_LOST' } });
    t.clock.advance(1_000);
    expect(await tablet.move('e2e4')).toEqual({ ok: true });
    // The old device still follows the game.
    await w.waitFor((s) => s.game.moves.some((m) => m.uci === 'e2e4'), 'old device sees move');

    // Closing the controlling device hands control back to the remaining one.
    tablet.close();
    await new Promise((r) => setTimeout(r, 100));
    await play(t, w, b, ['e7e5']);
    t.clock.advance(1_000);
    expect(await w.move('g1f3')).toEqual({ ok: true });
    // Taking control back on purpose: join again.
    expect(w.state.players.w.connected).toBe(true);
  });

  it('logging out closes that session’s sockets', async () => {
    const [w] = await match();
    expect((await w.http.post('/auth/logout')).status).toBe(204);
    await until(() => w.disconnected, 'socket closed');
  });
});

describe('memory', () => {
  it('a finished match leaves memory after a while and is reloaded from the log on demand', async () => {
    const [w, b] = await match();
    await play(t, w, b, ['e2e4', 'e7e5']);
    t.clock.advance(1_000);
    expect(await w.simple('match:resign')).toEqual({ ok: true });
    await b.waitFor((s) => s.status === 'finished', 'end');
    expect(t.ctx.matches.has(w.matchId)).toBe(true);
    t.clock.advance(EVICT_AFTER_MS);
    await until(() => !t.ctx.matches.has(w.matchId), 'evicted');
    await back(b, w.matchId);
    expect(b.state).toMatchObject({ status: 'finished' });
    expect(b.state.game).toMatchObject({ result: '0-1', endReason: 'resignation' });
    expect(b.moves.map((m) => m.uci)).toEqual(['e2e4', 'e7e5']);
  });
});
