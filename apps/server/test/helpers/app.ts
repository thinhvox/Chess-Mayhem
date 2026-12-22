import { Writable } from 'node:stream';
import type { FastifyInstance } from 'fastify';
import { API_PREFIX } from '@chess/shared';
import { buildApp, type BuiltApp } from '../../src/app.js';
import type { AiService } from '../../src/ai/service.js';
import type { Config } from '../../src/config.js';
import type { AppContext, RateLimits } from '../../src/context.js';
import { createTestDatabase, type TestDatabase } from './db.js';
import { FakeScheduler } from './fake-scheduler.js';

export const ORIGIN = 'http://localhost:8080';

export function testConfig(databaseUrl: string): Config {
  return {
    databaseUrl,
    ipHashSalt: 'test-salt-0123456789',
    appOrigins: [ORIGIN],
    cookieSecure: false,
    trustProxy: false,
    port: 0,
    host: '127.0.0.1',
    logLevel: 'info',
  };
}

export interface TestApp {
  readonly app: FastifyInstance;
  readonly ctx: AppContext;
  readonly io: BuiltApp['io'];
  readonly database: TestDatabase;
  /** Fake server clock and timers; tests move it forward. */
  readonly clock: FakeScheduler;
  /** Everything the server logged, as JSON lines. */
  readonly logs: string[];
  /** Stops the server and drops the database (unless it was shared with `opts.database`). */
  close(): Promise<void>;
}

export interface TestAppOptions {
  /** Reuse another app's database (a restarted server); it is then not dropped on close. */
  readonly database?: TestDatabase;
  /** Start of the fake clock. */
  readonly time?: number;
  /** Replaces the real AI worker (e.g. one that answers on demand). */
  readonly ai?: AiService;
}

export async function createTestApp(
  limits?: Partial<RateLimits>,
  opts: TestAppOptions = {},
): Promise<TestApp> {
  const shared = opts.database !== undefined;
  const database = opts.database ?? (await createTestDatabase());
  const clock = new FakeScheduler(opts.time ?? Date.UTC(2026, 11, 21, 12));
  const logs: string[] = [];
  const stream = new Writable({
    write(chunk, _enc, cb) {
      logs.push(String(chunk));
      cb();
    },
  });
  const { app, ctx, io } = await buildApp({
    config: testConfig(database.url),
    database,
    scheduler: clock,
    ...(limits && { limits }),
    ...(opts.ai && { ai: opts.ai }),
    logger: {
      level: 'info',
      stream,
      redact: ['req.headers.cookie', 'req.headers["x-csrf-token"]', 'res.headers["set-cookie"]'],
    },
  });
  await app.ready();
  return {
    app,
    ctx,
    io,
    database,
    clock,
    logs,
    async close() {
      await app.close();
      if (!shared) await database.drop();
    },
  };
}

let ipCounter = 1;

export interface Res {
  readonly status: number;
  readonly body: unknown;
  readonly headers: Record<string, string | string[] | number | undefined>;
}

/** A browser-like client: keeps cookies, sends Origin and the CSRF token, has its own IP. */
export class Client {
  readonly cookies = new Map<string, string>();
  readonly ip = `10.0.${Math.floor(ipCounter / 250)}.${(ipCounter++ % 250) + 1}`;
  origin: string | undefined = ORIGIN;

  constructor(private readonly app: FastifyInstance) {}

  private cookieHeader(): string {
    return [...this.cookies].map(([k, v]) => `${k}=${v}`).join('; ');
  }

  private store(setCookie: string | string[] | number | undefined): void {
    if (setCookie === undefined || typeof setCookie === 'number') return;
    for (const c of Array.isArray(setCookie) ? setCookie : [setCookie]) {
      const [pair, ...attrs] = c.split(';');
      const [name, ...rest] = pair!.split('=');
      const value = rest.join('=');
      const expired = attrs.some((a) => /expires=thu, 01 jan 1970/i.test(a.trim()));
      if (expired || value === '') this.cookies.delete(name!.trim());
      else this.cookies.set(name!.trim(), value);
    }
  }

  async csrf(): Promise<void> {
    if (!this.cookies.has('csrf')) await this.request('GET', '/csrf');
  }

  async request(
    method: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE',
    path: string,
    body?: unknown,
    extraHeaders: Record<string, string> = {},
  ): Promise<Res> {
    if (method !== 'GET') await this.csrf();
    const headers: Record<string, string> = { ...extraHeaders };
    if (this.cookies.size > 0) headers.cookie = this.cookieHeader();
    if (method !== 'GET' && this.origin) headers.origin = this.origin;
    const token = this.cookies.get('csrf');
    if (method !== 'GET' && token && !('x-csrf-token' in headers)) headers['x-csrf-token'] = token;
    const res = await this.app.inject({
      method,
      url: `${API_PREFIX}${path}`,
      headers,
      remoteAddress: this.ip,
      ...(body !== undefined &&
        (typeof body === 'string' ? { payload: body } : { payload: body as object })),
    });
    this.store(res.headers['set-cookie']);
    return {
      status: res.statusCode,
      body: res.body ? (JSON.parse(res.body) as unknown) : null,
      headers: res.headers,
    };
  }

  get(path: string): Promise<Res> {
    return this.request('GET', path);
  }

  post(path: string, body?: unknown, headers?: Record<string, string>): Promise<Res> {
    return this.request('POST', path, body ?? {}, headers);
  }

  patch(path: string, body?: unknown): Promise<Res> {
    return this.request('PATCH', path, body ?? {});
  }

  del(path: string): Promise<Res> {
    return this.request('DELETE', path);
  }

  /** Registers (and so logs in) a new user. */
  async register(username: string, password = 'correct horse'): Promise<Res> {
    return this.post('/auth/register', { username, password });
  }
}
