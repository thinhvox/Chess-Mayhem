import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { and, eq } from 'drizzle-orm';
import { MAX_ACTIVE_AI_MATCHES, type MatchState } from '@chess/shared';
import type { AiAnswer, AiRequest, AiService } from '../src/ai/service.js';
import { matchEvents, matches, users } from '../src/db/schema.js';
import { BOT_IDS } from '../src/match/bots.js';
import { Client, createTestApp, type TestApp } from './helpers/app.js';
import { Player, listen } from './helpers/socket.js';

// Matches against the computer (PLAN-M4 M4.3), real Postgres and the real AI worker thread.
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
async function human(): Promise<Player> {
  const p = await Player.create(t, url, `ai_h_${n++}`);
  all.push(p);
  return p;
}

async function aiMatch(
  p: Player,
  body: Partial<{ level: string; colorPref: string; laws: boolean }> = {},
): Promise<string> {
  const res = await p.http.post('/ai-matches', {
    level: 'easy',
    colorPref: 'white',
    laws: false,
    timeControl: { initialMs: 5 * 60_000, incrementMs: 0 },
    ...body,
  });
  expect(res.status, JSON.stringify(res.body)).toBe(201);
  const { matchId } = res.body as { matchId: string };
  expect((await p.join(matchId)).ok).toBe(true);
  await p.waitFor((s) => s.matchId === matchId);
  return matchId;
}

/** Waits (real time, the AI thinks for real) for a state of this match. */
async function until(p: Player, pred: (s: MatchState) => boolean, what: string, ms = 20_000) {
  const deadline = Date.now() + ms;
  while (Date.now() < deadline) {
    const s = p.states.findLast((x) => x.matchId === p.matchId);
    if (s && pred(s)) return s;
    await new Promise((r) => setTimeout(r, 20));
  }
  throw new Error(`timed out: ${what}`);
}

describe('computer accounts (A-04)', () => {
  it('three bots exist and cannot log in; nobody can register a cpu_ name', async () => {
    const bots = await t.database.db.select().from(users).where(eq(users.botDifficulty, 'hard'));
    expect(bots.map((b) => [b.id, b.username])).toEqual([[BOT_IDS.hard, 'cpu_hard']]);
    const c = new Client(t.app);
    for (const password of ['!', 'whatever-password']) {
      expect((await c.post('/auth/login', { username: 'cpu_hard', password })).status).toBe(401);
    }
    expect((await c.register('cpu_mine')).status).toBe(400);
    expect((await c.register('CPU_Mine')).status).toBe(400);
  });
});

describe('playing the computer', () => {
  it('needs a session and a valid body', async () => {
    const c = new Client(t.app);
    const body = {
      level: 'easy',
      colorPref: 'white',
      laws: false,
      timeControl: { initialMs: 60_000, incrementMs: 0 },
    };
    expect((await c.post('/ai-matches', body)).status).toBe(401);
    const p = await human();
    expect((await p.http.post('/ai-matches', { ...body, level: 'godlike' })).status).toBe(400);
    expect((await p.http.post('/ai-matches', { ...body, extra: 1 })).status).toBe(400);
  });

  it('the computer answers each move, through the same checks as a player (FR-235)', async () => {
    const p = await human();
    const id = await aiMatch(p, { level: 'medium' });
    const s0 = p.state;
    expect(s0.players.b).toMatchObject({ id: BOT_IDS.medium, bot: 'medium', connected: true });
    expect(s0.players.w.bot).toBeNull();
    expect((await p.move('e2e4')).ok).toBe(true);
    const s = await until(p, (x) => x.version === 2, 'computer reply');
    expect(s.game.turn).toBe('w');
    const [row] = await t.database.db
      .select()
      .from(matchEvents)
      .where(and(eq(matchEvents.matchId, id), eq(matchEvents.clientActionId, 'ai-1-move')));
    expect(row).toMatchObject({ actorId: BOT_IDS.medium, type: 'cmd' });
    const [m] = await t.database.db.select().from(matches).where(eq(matches.id, id));
    expect(m!.mode).toBe('ai');
  });

  it('playing Black, the computer moves first', async () => {
    const p = await human();
    await aiMatch(p, { colorPref: 'black' });
    const s = await until(p, (x) => x.version === 1, 'first computer move');
    expect(s.game.turn).toBe('b');
    expect(s.players.w.bot).toBe('easy');
  });

  it('the computer votes, declines an equal draw, and never counts as away (A-06, A-07)', async () => {
    const p = await human();
    await aiMatch(p, { laws: true });
    expect((await p.simple('match:draw-offer')).ok).toBe(true);
    await until(
      p,
      (x) => x.notices.some((no) => no.type === 'draw_declined' && no.by === 'b'),
      'draw declined',
    );
    // Play until the first vote with the first legal move each time.
    for (let i = 0; i < 40; i++) {
      const s = p.state;
      if (s.game.laws?.vote || s.status !== 'active') break;
      if (s.game.turn !== 'w') {
        await until(p, (x) => x.game.turn === 'w' || !!x.game.laws?.vote, 'reply');
        continue;
      }
      t.clock.advance(500);
      expect((await p.move(s.game.legalMoves[0]!)).ok).toBe(true);
      await until(p, (x) => x.version > s.version, 'move applied');
    }
    const voting = await until(p, (x) => !!x.game.laws?.vote, 'vote');
    await until(p, (x) => x.game.laws?.vote?.votes.b !== undefined, 'computer vote');
    expect((await p.vote(voting.game.laws!.vote!.options[0]!)).ok).toBe(true);
    const after = await until(p, (x) => !!x.game.laws?.pending, 'law announced');
    expect(after.game.laws!.vote).toBeNull();
    // Leaving: with a computer opponent the match is never "abandoned by both" (A-06).
    p.close();
    // Wait until the server has logged the disconnect, then let the abandonment delay pass.
    const presenceLogged = async () =>
      (
        await t.database.db
          .select()
          .from(matchEvents)
          .where(and(eq(matchEvents.matchId, after.matchId), eq(matchEvents.type, 'presence')))
      ).some((e) => (e.payload as { connected: boolean }).connected === false);
    const deadline = Date.now() + 5_000;
    while (!(await presenceLogged())) {
      if (Date.now() > deadline) throw new Error('disconnect not logged');
      await new Promise((r) => setTimeout(r, 20));
    }
    t.clock.advance(61_000);
    await new Promise((r) => setTimeout(r, 200));
    const [m] = await t.database.db.select().from(matches).where(eq(matches.id, after.matchId));
    expect(m!.status).toBe('active');
  });

  it(`at most ${MAX_ACTIVE_AI_MATCHES} unfinished matches against the computer`, async () => {
    const p = await human();
    const body = {
      level: 'easy',
      colorPref: 'white',
      laws: false,
      timeControl: { initialMs: 60_000, incrementMs: 0 },
    };
    for (let i = 0; i < MAX_ACTIVE_AI_MATCHES; i++) {
      expect((await p.http.post('/ai-matches', body)).status).toBe(201);
    }
    const res = await p.http.post('/ai-matches', body);
    expect(res.status).toBe(409);
    expect(res.body).toEqual({ code: 'TOO_MANY_MATCHES', params: { max: MAX_ACTIVE_AI_MATCHES } });
  });
});

/** An AI that answers only when told to, or with a fixed (possibly illegal) answer. */
class ManualAi implements AiService {
  readonly requests: AiRequest[] = [];
  constructor(private readonly answer: AiAnswer | null) {}
  think(request: AiRequest): Promise<AiAnswer> {
    this.requests.push(request);
    return this.answer ? Promise.resolve(this.answer) : new Promise<AiAnswer>(() => undefined);
  }
  async close() {}
}

describe('AI answers are not trusted; thinking resumes after a restart', () => {
  it('an illegal AI move is refused and retried a few times, the board does not change', async () => {
    const bad = new ManualAi({ kind: 'move', uci: 'e7e1' });
    const app = await createTestApp(undefined, { ai: bad });
    const u = await listen(app);
    const p = await Player.create(app, u, 'ai_bad');
    try {
      const res = await p.http.post('/ai-matches', {
        level: 'hard',
        colorPref: 'white',
        laws: false,
        timeControl: { initialMs: 60_000, incrementMs: 0 },
      });
      const { matchId } = res.body as { matchId: string };
      await p.join(matchId);
      await p.waitFor((s) => s.matchId === matchId);
      expect((await p.move('d2d4')).ok).toBe(true);
      for (let i = 0; i < 5; i++) {
        await new Promise((r) => setTimeout(r, 50));
        app.clock.advance(1_000);
      }
      await new Promise((r) => setTimeout(r, 100));
      expect(bad.requests.length).toBe(4); // first try + 3 retries, then it gives up
      expect(p.state.version).toBe(1);
      expect(app.logs.some((l) => l.includes('AI command refused'))).toBe(true);
    } finally {
      p.close();
      await app.close();
    }
  });

  it('a server restarted while the computer was thinking makes it think again', async () => {
    const stuck = new ManualAi(null);
    const first = await createTestApp(undefined, { ai: stuck });
    const p = await Player.create(first, await listen(first), 'ai_restart');
    const res = await p.http.post('/ai-matches', {
      level: 'easy',
      colorPref: 'white',
      laws: false,
      timeControl: { initialMs: 60_000, incrementMs: 0 },
    });
    const { matchId } = res.body as { matchId: string };
    await p.join(matchId);
    await p.waitFor((s) => s.matchId === matchId);
    expect((await p.move('e2e4')).ok).toBe(true);
    await new Promise((r) => setTimeout(r, 100));
    expect(stuck.requests).toHaveLength(1);
    p.close();
    await first.app.close(); // the database stays (shared below)

    const second = await createTestApp(undefined, { database: first.database });
    try {
      await second.ctx.matches.recoverAll();
      const deadline = Date.now() + 20_000;
      let version = 0;
      while (Date.now() < deadline && version < 2) {
        const [row] = await second.database.db
          .select()
          .from(matchEvents)
          .where(
            and(eq(matchEvents.matchId, matchId), eq(matchEvents.clientActionId, 'ai-1-move')),
          );
        if (row) version = 2;
        else await new Promise((r) => setTimeout(r, 50));
      }
      expect(version).toBe(2);
    } finally {
      await second.close();
      await first.database.drop();
    }
  });
});
