import cookie from '@fastify/cookie';
import helmet from '@fastify/helmet';
import rateLimit from '@fastify/rate-limit';
import Fastify, { type FastifyInstance, type FastifyServerOptions } from 'fastify';
import { sql } from 'drizzle-orm';
import { ZodError } from 'zod';
import { API_PREFIX, type SystemConfig } from '@chess/shared';
import { and, eq } from 'drizzle-orm';
import { audit } from './admin/audit.js';
import { startCleanup } from './admin/cleanup.js';
import { loadConfig, saveConfig } from './admin/config.js';
import { registerAdminRoutes } from './admin/routes.js';
import { AnalysisQueue } from './analysis/queue.js';
import { registerAnalysisRoutes } from './analysis/routes.js';
import { workerRunner, type AnalysisRunner } from './analysis/runner.js';
import { isLocked } from './moderation/sanctions.js';
import { registerModerationRoutes } from './moderation/routes.js';
import { moderatorPermissions } from './db/schema.js';
import { registerAccountRoutes } from './account/routes.js';
import { registerAiRoutes } from './ai/routes.js';
import { createWorkerAi, type AiService } from './ai/service.js';
import { registerAuthRoutes } from './auth/routes.js';
import { registerChatRoutes } from './chat/routes.js';
import { SESSION_COOKIE, findSessionUser } from './auth/sessions.js';
import type { Config } from './config.js';
import { DEFAULT_LIMITS, type AppContext, type RateLimits } from './context.js';
import type { Database } from './db/client.js';
import { registerCsrf } from './http/csrf.js';
import { HttpError } from './http/errors.js';
import { MatchManager } from './match/manager.js';
import { Matchmaker } from './matchmaking/queue.js';
import { createQueueMatch } from './matchmaking/service.js';
import { realScheduler, type Scheduler } from './match/scheduler.js';
import { startHeartbeat, writeHeartbeat } from './match/heartbeat.js';
import {
  createRealtime,
  matchRoom,
  sessionRoom,
  userRoom,
  waitingRoom,
  type IoServer,
} from './realtime/gateway.js';
import { registerProfileRoutes } from './profile/routes.js';
import { registerRematchRoutes } from './rematch/routes.js';
import { registerRoomRoutes } from './rooms/routes.js';
import { registerSocialRoutes } from './social/routes.js';
import { registerSpectateRoutes } from './spectate/routes.js';

export interface AppDeps {
  readonly config: Config;
  readonly database: Database;
  /** Server clock and timers; replaced in tests. */
  readonly scheduler?: Scheduler;
  readonly limits?: Partial<RateLimits>;
  readonly logger?: FastifyServerOptions['logger'];
  /** Computer opponents' brain; default: a worker thread (PLAN-M4 A-03). */
  readonly ai?: AiService;
  /** Post-match analysis; default: one worker thread per job (PLAN-M7 F-11). */
  readonly analysisRunner?: AnalysisRunner;
}

/** Request bodies are small JSON objects; anything bigger is refused (ARCHITECTURE §8). */
export const BODY_LIMIT_BYTES = 16 * 1024;

/** Heartbeat of each app started with startBackground (stopped when the app closes). */
const heartbeats = new WeakMap<FastifyInstance, () => void>();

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
  let settings: SystemConfig = await loadConfig(database.db);
  const maintenance = () =>
    new HttpError(503, 'MAINTENANCE', { notice: settings.maintenance.notice || '—' });
  // The socket server is created last (it needs the app); the closures below read it later.
  const realtime: { io?: IoServer } = {};
  const ai = deps.ai ?? createWorkerAi();
  const matches = new MatchManager({
    db: database.db,
    scheduler,
    log: app.log,
    broadcast: (state) => realtime.io?.to(matchRoom(state.matchId)).emit('match:state', state),
    controlLost: (socketId, matchId) =>
      realtime.io?.to(socketId).emit('match:control-lost', { matchId }),
    ai,
    finished: (matchId) =>
      void analysis.addBasic(matchId).catch((err: unknown) => app.log.error({ err }, 'analysis')),
  });
  const analysis = new AnalysisQueue({
    db: database.db,
    now: () => scheduler.now(),
    runner: deps.analysisRunner ?? workerRunner,
    log: app.log,
    progress: (players, p) => {
      for (const id of players) realtime.io?.to(userRoom(id)).emit('analysis:progress', p);
    },
    notify: (userId, n) => realtime.io?.to(userRoom(userId)).emit('notify', n),
  });
  const matchmaker = new Matchmaker({
    scheduler,
    createMatch: (a, b) => createQueueMatch(ctx, a, b),
    matched: (socketId, matchId) => realtime.io?.to(socketId).emit('queue:matched', { matchId }),
    onError: (err) => app.log.error({ err }, 'matchmaking failed'),
    paused: () => settings.maintenance.mode !== 'off',
  });
  const ctx: AppContext = {
    config,
    database,
    now: () => scheduler.now(),
    scheduler,
    matches,
    matchmaker,
    analysis,
    onLogout: (sessionId) => realtime.io?.in(sessionRoom(sessionId)).disconnectSockets(true),
    notifyRoomStarted: (code, matchId) =>
      realtime.io?.to(waitingRoom(code)).emit('room:started', { code, matchId }),
    notify: (userId, notification) =>
      realtime.io?.to(userRoom(userId)).emit('notify', notification),
    chatEvent: (userId, event, message) => realtime.io?.to(userRoom(userId)).emit(event, message),
    isOnline: (userId) => (realtime.io?.sockets.adapter.rooms.get(userRoom(userId))?.size ?? 0) > 0,
    limits: { ...DEFAULT_LIMITS, ...deps.limits },
    currentUser: (req) =>
      findSessionUser(database.db, req.cookies[SESSION_COOKIE], new Date(ctx.now())),
    async requireUser(req, opts) {
      const user = await ctx.currentUser(req);
      if (!user) throw new HttpError(401, 'UNAUTHORIZED');
      ctx.checkMaintenanceLogin(user.role);
      if (!opts?.allowRestricted && (await isLocked(database.db, user.id, ctx.now()))) {
        throw new HttpError(403, 'ACCOUNT_RESTRICTED');
      }
      return user;
    },
    disconnectUser: (userId) => realtime.io?.in(userRoom(userId)).disconnectSockets(true),
    async requireStaff(req, permission) {
      const user = await ctx.requireUser(req);
      if (user.role === 'admin') return user;
      if (user.role === 'moderator' && permission) {
        const [row] = await database.db
          .select()
          .from(moderatorPermissions)
          .where(
            and(
              eq(moderatorPermissions.userId, user.id),
              eq(moderatorPermissions.permission, permission),
            ),
          );
        if (row) return user;
      }
      throw new HttpError(403, 'FORBIDDEN');
    },
    settings: () => settings,
    async updateSettings(actorId, patch) {
      const defined = Object.fromEntries(Object.entries(patch).filter(([, v]) => v !== undefined));
      const next = { ...settings, ...defined } as SystemConfig;
      await saveConfig(database.db, next, scheduler.now());
      await audit(database.db, {
        actorId,
        action: 'config_changed',
        payload: patch,
        at: scheduler.now(),
      });
      settings = next;
      // Full maintenance: everyone but Admins is disconnected (F-07).
      if (next.maintenance.mode === 'full') {
        for (const s of realtime.io?.sockets.sockets.values() ?? []) {
          if (s.data.user?.role !== 'admin') s.disconnect(true);
        }
      }
      return next;
    },
    checkCanStartMatch() {
      if (settings.maintenance.mode !== 'off') throw maintenance();
    },
    checkMaintenanceLogin(role) {
      if (settings.maintenance.mode === 'full' && role !== 'admin') throw maintenance();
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
      registerAiRoutes(api, ctx);
      registerRematchRoutes(api, ctx);
      registerAccountRoutes(api, ctx);
      registerProfileRoutes(api, ctx);
      registerSocialRoutes(api, ctx);
      registerChatRoutes(api, ctx);
      registerAdminRoutes(api, ctx);
      registerModerationRoutes(api, ctx);
      registerSpectateRoutes(api, ctx);
      registerAnalysisRoutes(api, ctx);
    },
    { prefix: API_PREFIX },
  );

  const io = createRealtime(app, ctx);
  realtime.io = io;
  // Before the HTTP server closes (it waits for open connections): finish queued match work,
  // then close the WebSockets, so shutdown neither hangs nor writes to a closed database.
  app.addHook('preClose', async () => {
    await matchmaker.close();
    await matches.shutdown();
    await analysis.close();
    await ai.close();
    io.disconnectSockets(true);
  });
  app.addHook('onClose', async () => {
    const stopHeartbeat = heartbeats.get(app);
    if (stopHeartbeat) {
      stopHeartbeat();
      // A clean shutdown records its exact end, so the next start measures the outage precisely.
      await writeHeartbeat(database.db, scheduler.now()).catch(() => undefined);
    }
    await io.close();
  });

  return { app, ctx, io };
}

/**
 * Background work of a real server, in the required order (P-01): recover unfinished matches
 * (reads the old heartbeat), then start writing heartbeats; re-queue unfinished analyses and
 * start the hourly cleanup. Stops with the app.
 */
export async function startBackground(built: BuiltApp, heartbeatMs: number): Promise<number> {
  const { app, ctx } = built;
  const recovered = await ctx.matches.recoverAll();
  await ctx.analysis.recover();
  const stop = startHeartbeat(ctx.database.db, ctx.scheduler, heartbeatMs, (err) =>
    app.log.error({ err }, 'heartbeat failed'),
  );
  // PLAN-M7 F-12: hourly cleanup by the retention settings.
  const stopCleanup = startCleanup(ctx, (err) => app.log.error({ err }, 'cleanup failed'));
  heartbeats.set(app, () => {
    stop();
    stopCleanup();
  });
  return recovered;
}
