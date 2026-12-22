import { randomBytes } from 'node:crypto';
import type { AddressInfo } from 'node:net';
import { io as connectIo, type Socket } from 'socket.io-client';
import type { MoveRecord } from '@chess/engine';
import type {
  Ack,
  ClientToServerEvents,
  MatchState,
  ServerToClientEvents,
  MatchPrivacy,
  TimeControlInput,
} from '@chess/shared';
import { Client, ORIGIN, type TestApp } from './app.js';

type ClientSocket = Socket<ServerToClientEvents, ClientToServerEvents>;

export async function listen(t: TestApp): Promise<string> {
  if (!t.app.server.listening) await t.app.listen({ port: 0, host: '127.0.0.1' });
  const { port } = t.app.server.address() as AddressInfo;
  return `http://127.0.0.1:${port}`;
}

export const actionId = (): string => randomBytes(9).toString('base64url');

/** Opens a raw socket; resolves with the socket or the connect error message. */
export function openSocket(
  url: string,
  headers: Record<string, string>,
): Promise<{ socket: ClientSocket } | { error: string }> {
  return new Promise((resolve) => {
    const socket: ClientSocket = connectIo(url, {
      path: '/socket.io',
      transports: ['websocket'],
      extraHeaders: headers,
      reconnection: false,
      forceNew: true,
    });
    socket.once('connect', () => resolve({ socket }));
    socket.once('connect_error', (err) => {
      socket.close();
      resolve({ error: err.message });
    });
  });
}

/**
 * A player in a browser: an HTTP client (cookies) plus a socket. Keeps the merged state the way
 * the web client will, and records every problem (seq gaps) for the test to check.
 */
export class Player {
  socket!: ClientSocket;
  readonly states: MatchState[] = [];
  moves: MoveRecord[] = [];
  readonly problems: string[] = [];
  readonly roomStarted: string[] = [];
  disconnected = false;

  constructor(
    readonly http: Client,
    readonly name: string,
  ) {}

  static async create(t: TestApp, url: string, name: string): Promise<Player> {
    const p = new Player(new Client(t.app), name);
    const res = await p.http.register(name);
    if (res.status !== 201) throw new Error(`register ${name}: ${res.status}`);
    await p.connect(url);
    return p;
  }

  async connect(url: string): Promise<void> {
    const sid = this.http.cookies.get('sid')!;
    const r = await openSocket(url, { origin: ORIGIN, cookie: `sid=${sid}` });
    if ('error' in r) throw new Error(`socket for ${this.name}: ${r.error}`);
    this.socket = r.socket;
    this.disconnected = false;
    this.socket.on('disconnect', () => (this.disconnected = true));
    this.socket.on('room:started', ({ matchId }) => this.roomStarted.push(matchId));
    this.socket.on('match:state', (s) => {
      const last = this.states.at(-1);
      if (s.movesFrom === 0) this.moves = [...s.game.moves];
      else {
        if (last && s.seq !== last.seq + 1) this.problems.push(`seq gap ${last.seq} → ${s.seq}`);
        if (s.movesFrom > this.moves.length) this.problems.push(`moves gap at ${s.movesFrom}`);
        this.moves = [...this.moves.slice(0, s.movesFrom), ...s.game.moves];
      }
      this.states.push(s);
    });
  }

  get state(): MatchState {
    const s = this.states.at(-1);
    if (!s) throw new Error(`${this.name} has no state yet`);
    return s;
  }

  get matchId(): string {
    return this.state.matchId;
  }

  emit(event: keyof ClientToServerEvents, payload: unknown): Promise<Ack> {
    return new Promise((resolve, reject) => {
      const timer = setTimeout(() => reject(new Error(`${this.name}: no ack for ${event}`)), 5_000);
      (this.socket.emit as (e: string, p: unknown, cb: (a: Ack) => void) => void)(
        event,
        payload,
        (ack) => {
          clearTimeout(timer);
          resolve(ack);
        },
      );
    });
  }

  join(matchId: string): Promise<Ack> {
    return this.emit('match:join', { matchId });
  }

  move(uci: string, expectedVersion = this.state.version, clientActionId = actionId()) {
    return this.emit('match:move', { matchId: this.matchId, clientActionId, expectedVersion, uci });
  }

  vote(lawId: string, clientActionId = actionId()) {
    return this.emit('vote:cast', { matchId: this.matchId, clientActionId, lawId });
  }

  simple(event: 'match:resign' | 'match:draw-offer', clientActionId = actionId()) {
    return this.emit(event, { matchId: this.matchId, clientActionId });
  }

  drawRespond(accept: boolean) {
    return this.emit('match:draw-respond', {
      matchId: this.matchId,
      clientActionId: actionId(),
      accept,
    });
  }

  /** Waits (real time) until a received state satisfies `pred`. */
  async waitFor(pred: (s: MatchState) => boolean, what = 'state'): Promise<MatchState> {
    const deadline = Date.now() + 5_000;
    while (Date.now() < deadline) {
      const found = this.states.findLast(pred);
      if (found) return found;
      await new Promise((r) => setTimeout(r, 10));
    }
    throw new Error(`${this.name}: timed out waiting for ${what}`);
  }

  close(): void {
    this.socket?.close();
  }
}

/** Host creates a room, guest joins it; both sockets join the match. Returns [white, black]. */
export async function startMatch(
  t: TestApp,
  url: string,
  names: [string, string],
  opts: { timeControl?: TimeControlInput; laws?: boolean; privacy?: MatchPrivacy } = {},
): Promise<[Player, Player]> {
  const host = await Player.create(t, url, names[0]);
  const guest = await Player.create(t, url, names[1]);
  const created = await host.http.post('/rooms', {
    timeControl: opts.timeControl ?? { initialMs: 5 * 60_000, incrementMs: 0 },
    colorPref: 'white',
    laws: opts.laws ?? true,
    ...(opts.privacy && { privacy: opts.privacy }),
  });
  if (created.status !== 201) throw new Error(`create room: ${JSON.stringify(created.body)}`);
  const code = (created.body as { room: { code: string } }).room.code;
  const joined = await guest.http.post(`/rooms/${code}/join`);
  if (joined.status !== 200) throw new Error(`join room: ${JSON.stringify(joined.body)}`);
  const matchId = (joined.body as { room: { matchId: string } }).room.matchId;
  for (const p of [host, guest]) {
    const ack = await p.join(matchId);
    if (!ack.ok) throw new Error(`${p.name} join: ${JSON.stringify(ack)}`);
    await p.waitFor((s) => s.matchId === matchId);
  }
  return [host, guest];
}

/** Plays alternating moves; each side waits for the other's move to arrive first. */
export async function play(
  t: TestApp,
  w: Player,
  b: Player,
  ucis: readonly string[],
  stepMs = 1_000,
): Promise<void> {
  for (const uci of ucis) {
    const mover = w.state.game.turn === 'w' ? w : b;
    const seq = mover.state.seq + 1;
    t.clock.advance(stepMs);
    const ack = await mover.move(uci);
    if (!ack.ok) throw new Error(`${mover.name} ${uci}: ${JSON.stringify(ack)}`);
    await w.waitFor((s) => s.seq >= seq, `seq ${seq}`);
    await b.waitFor((s) => s.seq >= seq, `seq ${seq}`);
  }
}
