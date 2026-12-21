import cookie from '@fastify/cookie';
import helmet from '@fastify/helmet';
import rateLimit from '@fastify/rate-limit';
import Fastify, { type FastifyInstance, type FastifyServerOptions } from 'fastify';
import { sql } from 'drizzle-orm';
import { ZodError } from 'zod';
import { API_PREFIX } from '@chess/shared';
import { registerAuthRoutes } from './auth/routes.js';
import { SESSION_COOKIE, findSessionUser } from './auth/sessions.js';
import type { Config } from './config.js';
import { DEFAULT_LIMITS, type AppContext, type RateLimits } from './context.js';
import type { Database } from './db/client.js';
import { registerCsrf } from './http/csrf.js';
import { HttpError } from './http/errors.js';
import { MatchManager } from './match/manager.js';
import { realScheduler, type Scheduler } from './match/scheduler.js';
import { createRealtime, matchRoom, waitingRoom, type IoServer } from './realtime/gateway.js';
import { registerRoomRoutes } from './rooms/routes.js';

export interface AppDeps {
  readonly config: Config;
  readonly database: Database;
  /** Server clock and timers; replaced in tests. */
  readonly scheduler?: Scheduler;
  readonly limits?: Partial<RateLimits>;
  readonly logger?: FastifyServerOptions['logger'];
}

/** Request bodies are small JSON objects; anything bigger is refused (ARCHITECTURE §8). */
export const BODY_LIMIT_BYTES = 16 * 1024;

export interface BuiltApp {
  readonly app: FastifyInstance;
  readonly ctx: AppContext;
  readonly io: IoServer;
}

export async function buildApp(deps: AppDeps): Promise<BuiltApp> {
  const { config, database } = deps;
  const app = Fastify({
    logger: deps.logger ?? {
      level: config.logLevel,
      redact: ['req.headers.cookie', 'req.headers["x-csrf-token"]', 'res.headers["set-cookie"]'],
    },
    trustProxy: config.trustProxy,
    bodyLimit: BODY_LIMIT_BYTES,
  });

  const scheduler = deps.scheduler ?? realScheduler;
  // The socket server is created last (it needs the app); the closures below read it later.
  const realtime: { io?: IoServer } = {};
  const matches = new MatchManager({
    db: database.db,
    scheduler,
    log: app.log,
    broadcast: (state) => realtime.io?.to(matchRoom(state.matchId)).emit('match:state', state),
  });
  const ctx: AppContext = {
    config,
    database,
    now: () => scheduler.now(),
    scheduler,
    matches,
    notifyRoomStarted: (code, matchId) =>
      realtime.io?.to(waitingRoom(code)).emit('room:started', { code, matchId }),
    limits: { ...DEFAULT_LIMITS, ...deps.limits },
    currentUser: (req) =>
      findSessionUser(database.db, req.cookies[SESSION_COOKIE], new Date(ctx.now())),
    async requireUser(req) {
      const user = await ctx.currentUser(req);
      if (!user) throw new HttpError(401, 'UNAUTHORIZED');
      return user;
    },
  };

  app.setErrorHandler((err, req, reply) => {
    if (err instanceof HttpError) {
      return reply
        .status(err.status)
        .send({ code: err.code, ...(err.params && { params: err.params }) });
    }
    if (err instanceof ZodError) return reply.status(400).send({ code: 'VALIDATION_FAILED' });
    const e = err as { statusCode?: number; code?: string; params?: Record<string, number> };
    if (e.statusCode === 429) {
      return reply
        .status(429)
        .send({ code: 'RATE_LIMITED', ...(e.params && { params: e.params }) });
    }
    if (e.statusCode === 413) return reply.status(413).send({ code: 'PAYLOAD_TOO_LARGE' });
    if (e.statusCode !== undefined && e.statusCode >= 400 && e.statusCode < 500) {
      return reply.status(400).send({ code: 'VALIDATION_FAILED' });
    }
    req.log.error({ err }, 'unhandled error');
    return reply.status(500).send({ code: 'INTERNAL_ERROR' });
  });
  app.setNotFoundHandler((_req, reply) => reply.status(404).send({ code: 'NOT_FOUND' }));

  await app.register(helmet);
  await app.register(cookie);
  await app.register(rateLimit, {
    ...ctx.limits.global,
    errorResponseBuilder: (_req, context) => ({
      statusCode: 429,
      code: 'RATE_LIMITED',
      params: { seconds: Math.ceil(context.ttl / 1000) },
    }),
  });

  await app.register(
    async (api) => {
      registerCsrf(api, config);
      api.get('/healthz', async () => {
        await database.db.execute(sql`select 1`);
        return { ok: true };
      });
      registerAuthRoutes(api, ctx);
      registerRoomRoutes(api, ctx);
    },
    { prefix: API_PREFIX },
  );

  const io = createRealtime(app, ctx);
  realtime.io = io;
  app.addHook('onClose', async () => {
    matches.shutdown();
    await io.close();
  });

  return { app, ctx, io };
}
