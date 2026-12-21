import { afterEach, describe, expect, it } from 'vitest';
import { asc, eq } from 'drizzle-orm';
import { replayGame, type GameCommand } from '@chess/engine';
import {
  ABANDON_TIMEOUT_MS,
  HEARTBEAT_MS,
  RECOVERY_ANSWER_MS,
  RECOVERY_ASK_AFTER_MS,
} from '@chess/shared';
import { startBackground } from '../src/app.js';
import { matchEvents, matches } from '../src/db/schema.js';
import { writeHeartbeat } from '../src/match/heartbeat.js';
import { gameOptionsOf } from '../src/match/manager.js';
import { createTestApp, type TestApp } from './helpers/app.js';
import { createTestDatabase, type TestDatabase } from './helpers/db.js';
import { actionId, listen, play, startMatch, type Player } from './helpers/socket.js';

const cleanup: Array<() => Promise<void>> = [];
afterEach(async () => {
  for (const f of cleanup.splice(0).reverse()) await f();
});

const FIVE_MIN = { initialMs: 300_000, incrementMs: 0 };
let n = 0;

interface World {
  db: TestDatabase;
  server: TestApp;
  w: Player;
  b: Player;
}

/** A match on a first server; Black has been thinking for 10 s (Black's clock: 290 s). */
async function setup(): Promise<World> {
  const db = await createTestDatabase();
  cleanup.push(() => db.drop());
  const server = await createTestApp(undefined, { database: db });
  cleanup.push(() => server.close());
  const url = await listen(server);
  const [w, b] = await startMatch(server, url, [`rc_w_${n}`, `rc_b_${n++}`], {
    timeControl: FIVE_MIN,
    laws: false,
  });
  cleanup.push(async () => {
    w.close();
    b.close();
  });
  await play(server, w, b, ['e2e4', 'e7e5', 'g1f3']);
  server.clock.advance(10_000);
  return { db, server, w, b };
}

/**
 * The server dies (its last heartbeat was "now"), stays down for `outageMs`, and a new server
 * starts on the same database. Returns the new server and its URL.
 */
async function crashAndRestart(world: World, outageMs: number) {
  const old = world.server;
  await writeHeartbeat(world.db.db, old.clock.now());
  const time = old.clock.now() + outageMs;
  await old.close();
  const server = await createTestApp(undefined, { database: world.db, time });
  cleanup.push(() => server.close());
  const recovered = await startBackground(server, HEARTBEAT_MS);
  const url = await listen(server);
  world.server = server;
  return { server, url, recovered };
}

/** The player's browser reconnects (fresh page state) and joins the match again. */
async function rejoin(p: Player, url: string, matchId: string): Promise<void> {
  p.states.length = 0;
  p.moves = [];
  await p.connect(url);
  expect(await p.join(matchId)).toEqual({ ok: true });
  await p.waitFor((s) => s.movesFrom === 0, `${p.name} full state`);
}

const choose = (p: Player, cont: boolean) =>
  p.emit('match:recovery-choice', {
    matchId: p.matchId,
    clientActionId: actionId(),
    continue: cont,
  });

async function rowOf(world: World, id: string) {
  for (let i = 0; i < 100; i++) {
    const [row] = await world.db.db.select().from(matches).where(eq(matches.id, id));
    if (row!.status !== 'active') return row!;
    await new Promise((r) => setTimeout(r, 20));
  }
  const [row] = await world.db.db.select().from(matches).where(eq(matches.id, id));
  return row!;
}

describe('server restart (FR-214, P-01)', () => {
  it('a short outage: the match continues and nobody is charged for the downtime', async () => {
    const world = await setup();
    const id = world.w.matchId;
    const { server, url, recovered } = await crashAndRestart(world, 5 * 60_000);
    expect(recovered).toBe(1);
    await rejoin(world.w, url, id);
    await rejoin(world.b, url, id);
    const s = world.b.state;
    expect(s.status).toBe('active');
    expect(s.recovery).toBeNull();
    expect(s.lastOutage?.downMs).toBe(5 * 60_000);
    expect(s.game.clock!.b).toBe(290_000); // not 290 s − 5 min
    expect(world.b.moves.map((m) => m.uci)).toEqual(['e2e4', 'e7e5', 'g1f3']);

    await play(server, world.w, world.b, ['b8c6']); // 1 s more for Black
    expect(world.w.state.game.clock!.b).toBe(289_000);

    // The log alone rebuilds the same game (match time already excludes the outage).
    const rows = await world.db.db
      .select()
      .from(matchEvents)
      .where(eq(matchEvents.matchId, id))
      .orderBy(asc(matchEvents.seq));
    expect(rows.map((r) => r.type)).toContain('recovered');
    const [row] = await world.db.db.select().from(matches).where(eq(matches.id, id));
    const game = replayGame(
      gameOptionsOf(row!),
      rows
        .filter((r) => r.type === 'cmd')
        .map((r) => (r.payload as { command: GameCommand }).command),
    );
    expect(game.fen).toBe(world.w.state.game.fen);
    expect(game.remainingMs('b', 0)).toBe(289_000);
  });

  it('a long outage: both must choose to continue; the question time is not charged', async () => {
    const world = await setup();
    const id = world.w.matchId;
    const { server, url } = await crashAndRestart(world, RECOVERY_ASK_AFTER_MS + 60_000);
    await rejoin(world.w, url, id);
    await rejoin(world.b, url, id);
    expect(world.w.state.recovery).toMatchObject({ choices: {} });
    expect(await world.b.move('b8c6')).toEqual({
      ok: false,
      error: { code: 'RECOVERY_PENDING' },
    });
    server.clock.advance(20_000);
    expect(await choose(world.w, true)).toEqual({ ok: true });
    await world.b.waitFor((s) => s.recovery?.choices.w === true, 'white chose');
    expect(await choose(world.w, true)).toEqual({
      ok: false,
      error: { code: 'RECOVERY_NOT_PENDING' },
    });
    expect(await choose(world.b, true)).toEqual({ ok: true });
    await world.w.waitFor((s) => s.recovery === null && s.status === 'active', 'resumed');
    expect(world.w.state.game.clock!.b).toBe(290_000);
    await play(server, world.w, world.b, ['b8c6']);
    expect(world.w.state.game.clock!.b).toBe(289_000);
  });

  it('a long outage: one player declines → cancelled without result', async () => {
    const world = await setup();
    const id = world.w.matchId;
    const { url } = await crashAndRestart(world, RECOVERY_ASK_AFTER_MS + 1);
    await rejoin(world.w, url, id);
    await rejoin(world.b, url, id);
    expect(await choose(world.w, true)).toEqual({ ok: true });
    expect(await choose(world.b, false)).toEqual({ ok: true });
    const end = await world.w.waitFor((s) => s.status === 'cancelled', 'cancelled');
    expect(end.cancelReason).toBe('recovery_declined');
    expect(await rowOf(world, id)).toMatchObject({
      status: 'cancelled',
      result: null,
      endReason: 'recovery_declined',
    });
  });

  it('a long outage: no answer within 60 s → cancelled', async () => {
    const world = await setup();
    const id = world.w.matchId;
    const { server, url } = await crashAndRestart(world, RECOVERY_ASK_AFTER_MS + 1);
    await rejoin(world.w, url, id);
    expect(await choose(world.w, true)).toEqual({ ok: true });
    server.clock.advance(RECOVERY_ANSWER_MS);
    const end = await world.w.waitFor((s) => s.status === 'cancelled', 'cancelled');
    expect(end.cancelReason).toBe('recovery_declined');
  });

  it('a crash during the question: asked again, and the earlier pause is not charged either', async () => {
    const world = await setup();
    const id = world.w.matchId;
    const first = await crashAndRestart(world, RECOVERY_ASK_AFTER_MS + 1);
    await rejoin(world.w, first.url, id);
    first.server.clock.advance(30_000); // the question is open for 30 s, then another crash
    const second = await crashAndRestart(world, 2 * 60_000);
    await rejoin(world.w, second.url, id);
    await rejoin(world.b, second.url, id);
    expect(world.w.state.recovery).not.toBeNull();
    expect(await choose(world.w, true)).toEqual({ ok: true });
    expect(await choose(world.b, true)).toEqual({ ok: true });
    await world.w.waitFor((s) => s.recovery === null, 'resumed');
    expect(world.w.state.game.clock!.b).toBe(290_000);
  });

  it('nobody comes back after a restart: the match is abandoned after 60 s', async () => {
    const world = await setup();
    const id = world.w.matchId;
    const { server } = await crashAndRestart(world, 30_000);
    server.clock.advance(ABANDON_TIMEOUT_MS);
    expect(await rowOf(world, id)).toMatchObject({ status: 'cancelled', endReason: 'abandoned' });
  });

  it('finished matches are not touched by a restart', async () => {
    const world = await setup();
    const id = world.w.matchId;
    world.server.clock.advance(1_000);
    expect(await world.b.simple('match:resign')).toEqual({ ok: true });
    await world.w.waitFor((s) => s.status === 'finished', 'end');
    const { recovered } = await crashAndRestart(world, 60_000);
    expect(recovered).toBe(0);
    const rows = await world.db.db.select().from(matchEvents).where(eq(matchEvents.matchId, id));
    expect(rows.map((r) => r.type)).not.toContain('recovered');
  });
});
