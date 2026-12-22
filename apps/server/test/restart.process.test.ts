/**
 * "Kill the server in the middle of a match" with a real process (PLAN-M3 §8): SIGKILL, so no
 * shutdown code runs, then a new process on the same database.
 */
import { spawn, type ChildProcess } from 'node:child_process';
import { createServer } from 'node:net';
import { fileURLToPath } from 'node:url';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { eq } from 'drizzle-orm';
import { API_PREFIX, type Ack, type MatchState } from '@chess/shared';
import { matches } from '../src/db/schema.js';
import { ORIGIN } from './helpers/app.js';
import { createTestDatabase, type TestDatabase } from './helpers/db.js';
import { actionId, openSocket } from './helpers/socket.js';

const ROOT = fileURLToPath(new URL('../../..', import.meta.url));
const START_TIMEOUT_MS = 60_000;

let db: TestDatabase;
let port: number;
let server: ChildProcess | null = null;
let output = '';

async function freePort(): Promise<number> {
  return new Promise((resolve) => {
    const s = createServer().listen(0, '127.0.0.1', () => {
      const p = (s.address() as { port: number }).port;
      s.close(() => resolve(p));
    });
  });
}

const base = () => `http://127.0.0.1:${port}`;

async function startServer(): Promise<void> {
  server = spawn(process.execPath, ['--import', 'tsx', 'apps/server/src/main.ts'], {
    cwd: ROOT,
    env: {
      ...process.env,
      DATABASE_URL: db.url,
      IP_HASH_SALT: 'process-test-salt-0123456789',
      APP_ORIGINS: ORIGIN,
      COOKIE_SECURE: 'false',
      TRUST_PROXY: 'false',
      PORT: String(port),
      HOST: '127.0.0.1',
      LOG_LEVEL: 'warn',
    },
    stdio: ['ignore', 'pipe', 'pipe'],
  });
  server.stdout!.on('data', (d) => (output += String(d)));
  server.stderr!.on('data', (d) => (output += String(d)));
  const deadline = Date.now() + START_TIMEOUT_MS;
  while (Date.now() < deadline) {
    try {
      const res = await fetch(`${base()}${API_PREFIX}/healthz`);
      if (res.ok) return;
    } catch {
      // not listening yet
    }
    await new Promise((r) => setTimeout(r, 200));
  }
  throw new Error(`server did not start:\n${output}`);
}

async function killServer(): Promise<void> {
  const proc = server;
  if (!proc || proc.exitCode !== null) return;
  const exited = new Promise((r) => proc.once('exit', r));
  proc.kill('SIGKILL');
  await exited;
  server = null;
}

/** A browser over real HTTP: cookies, Origin and the CSRF token. */
class Browser {
  private readonly cookies = new Map<string, string>();
  private cookieHeader = () => [...this.cookies].map(([k, v]) => `${k}=${v}`).join('; ');

  async request(method: 'GET' | 'POST', path: string, body?: unknown) {
    if (method === 'POST' && !this.cookies.has('csrf')) await this.request('GET', '/csrf');
    const res = await fetch(`${base()}${API_PREFIX}${path}`, {
      method,
      headers: {
        cookie: this.cookieHeader(),
        ...(method === 'POST' && { origin: ORIGIN, 'x-csrf-token': this.cookies.get('csrf')! }),
        ...(body !== undefined && { 'content-type': 'application/json' }),
      },
      ...(body !== undefined && { body: JSON.stringify(body) }),
    });
    for (const c of res.headers.getSetCookie()) {
      const [pair] = c.split(';');
      const [k, ...v] = pair!.split('=');
      this.cookies.set(k!.trim(), v.join('='));
    }
    return { status: res.status, body: (await res.json()) as unknown };
  }

  async socket() {
    const r = await openSocket(base(), {
      origin: ORIGIN,
      cookie: `sid=${this.cookies.get('sid')}`,
    });
    if ('error' in r) throw new Error(r.error);
    const states: MatchState[] = [];
    r.socket.on('match:state', (s) => states.push(s));
    const emit = (event: string, payload: unknown) =>
      new Promise<Ack>((resolve) =>
        (r.socket.emit as (e: string, p: unknown, cb: (a: Ack) => void) => void)(
          event,
          payload,
          resolve,
        ),
      );
    const waitFor = async (pred: (s: MatchState) => boolean) => {
      const deadline = Date.now() + 10_000;
      while (Date.now() < deadline) {
        const s = states.findLast(pred);
        if (s) return s;
        await new Promise((res) => setTimeout(res, 20));
      }
      throw new Error('timed out waiting for a state');
    };
    return { socket: r.socket, states, emit, waitFor };
  }
}

beforeAll(async () => {
  db = await createTestDatabase();
  port = await freePort();
}, START_TIMEOUT_MS);

afterAll(async () => {
  await killServer();
  await db?.drop();
});

describe('real server process killed mid-match', () => {
  it('a new process recovers the match from the log; the outage is not charged', async () => {
    await startServer();
    const alice = new Browser();
    const bob = new Browser();
    expect(
      (
        await alice.request('POST', '/auth/register', {
          username: 'alice_p',
          password: 'alice password',
        })
      ).status,
    ).toBe(201);
    expect(
      (await bob.request('POST', '/auth/register', { username: 'bob_p', password: 'bob password' }))
        .status,
    ).toBe(201);
    const created = await alice.request('POST', '/rooms', {
      timeControl: { initialMs: 300_000, incrementMs: 0 },
      colorPref: 'white',
      laws: false,
    });
    const code = (created.body as { room: { code: string } }).room.code;
    const joined = await bob.request('POST', `/rooms/${code}/join`);
    expect(joined.status, JSON.stringify(joined.body)).toBe(200);
    const matchId = (joined.body as { room: { matchId: string } }).room.matchId;

    let a = await alice.socket();
    let b = await bob.socket();
    expect(await a.emit('match:join', { matchId })).toEqual({ ok: true });
    expect(await b.emit('match:join', { matchId })).toEqual({ ok: true });
    const move = async (p: typeof a, uci: string) => {
      const version = p.states.at(-1)!.version;
      const ack = await p.emit('match:move', {
        matchId,
        clientActionId: actionId(),
        expectedVersion: version,
        uci,
      });
      expect(ack, uci).toEqual({ ok: true });
      await a.waitFor((s) => s.version === version + 1);
      await b.waitFor((s) => s.version === version + 1);
    };
    await move(a, 'e2e4');
    await move(b, 'e7e5'); // White's clock starts now (D-017)
    const whiteClockStarted = Date.now();

    await killServer(); // SIGKILL: no shutdown code, no final heartbeat
    // Down long enough that the outage clearly exceeds one heartbeat interval (5 s) plus slack,
    // however fast the new process starts.
    await new Promise((r) => setTimeout(r, 8_500));
    await startServer();
    const outage = Date.now() - whiteClockStarted;
    expect(outage).toBeGreaterThan(8_000);

    a = await alice.socket();
    b = await bob.socket();
    expect(await a.emit('match:join', { matchId })).toEqual({ ok: true });
    expect(await b.emit('match:join', { matchId })).toEqual({ ok: true });
    const s = await a.waitFor((x) => x.movesFrom === 0);
    expect(s.status).toBe('active');
    expect(s.game.moves.map((m) => m.uci)).toEqual(['e2e4', 'e7e5']);
    expect(s.lastOutage!.downMs).toBeGreaterThan(5_000);
    // White's clock lost at most one heartbeat interval (5 s) plus slack, not the whole outage.
    expect(s.game.clock!.w).toBeGreaterThan(300_000 - 7_000);
    expect(300_000 - s.game.clock!.w).toBeLessThan(outage);

    await move(a, 'g1f3');
    expect(await b.emit('match:resign', { matchId, clientActionId: actionId() })).toEqual({
      ok: true,
    });
    await a.waitFor((x) => x.status === 'finished');
    const [row] = await db.db.select().from(matches).where(eq(matches.id, matchId));
    expect(row).toMatchObject({ status: 'finished', result: '1-0', endReason: 'resignation' });
    a.socket.close();
    b.socket.close();
  }, 120_000);
});
