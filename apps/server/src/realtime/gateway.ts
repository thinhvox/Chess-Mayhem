import type { FastifyInstance } from 'fastify';
import { Server, type Socket } from 'socket.io';
import type { z } from 'zod';
import {
  SOCKET_MAX_PAYLOAD_BYTES,
  drawRespondPayloadSchema,
  joinPayloadSchema,
  movePayloadSchema,
  emptyPayloadSchema,
  queueJoinPayloadSchema,
  typingPayloadSchema,
  recoveryChoicePayloadSchema,
  roomWatchPayloadSchema,
  simplePayloadSchema,
  votePayloadSchema,
  type Ack,
  type ClientToServerEvents,
  type ErrorCode,
  type ServerToClientEvents,
} from '@chess/shared';
import { SESSION_COOKIE, findSessionUser } from '../auth/sessions.js';
import type { AppContext, SessionUser } from '../context.js';
import type { PlayerCommand } from '../match/actor.js';
import { HttpError } from '../http/errors.js';
import { queueEntry } from '../matchmaking/service.js';
import { isLocked } from '../moderation/sanctions.js';
import { typingTarget } from '../chat/typing.js';
import { roomForHost } from '../rooms/routes.js';

interface SocketData {
  user: SessionUser;
}

export type IoServer = Server<ClientToServerEvents, ServerToClientEvents, object, SocketData>;
type IoSocket = Socket<ClientToServerEvents, ServerToClientEvents, object, SocketData>;

const fail = (code: ErrorCode): Ack => ({ ok: false, error: { code } });

/** Per-socket limit (ARCHITECTURE §8): events per window; far above the limit → disconnect. */
export const SOCKET_RATE = { max: 40, windowMs: 10_000, disconnectAfter: 3 };

class SocketLimiter {
  private windowStart = Date.now();
  private count = 0;
  take(): 'ok' | 'limited' | 'abuse' {
    const now = Date.now();
    if (now - this.windowStart >= SOCKET_RATE.windowMs) {
      this.windowStart = now;
      this.count = 0;
    }
    this.count++;
    if (this.count > SOCKET_RATE.max * SOCKET_RATE.disconnectAfter) return 'abuse';
    return this.count > SOCKET_RATE.max ? 'limited' : 'ok';
  }
}

export const matchRoom = (matchId: string): string => `match:${matchId}`;
export const waitingRoom = (code: string): string => `room:${code}`;
export const sessionRoom = (sessionId: string): string => `session:${sessionId}`;
/** Every socket of a user (notifications, PLAN-M6 E-07). */
export const userRoom = (userId: string): string => `user:${userId}`;

export function createRealtime(app: FastifyInstance, ctx: AppContext): IoServer {
  const io: IoServer = new Server(app.server, {
    path: '/socket.io',
    serveClient: false,
    maxHttpBufferSize: SOCKET_MAX_PAYLOAD_BYTES,
    cors: { origin: [...ctx.config.appOrigins], credentials: true },
    // Cross-site WebSocket hijacking guard: only our own pages may connect.
    allowRequest: (req, cb) => {
      const origin = req.headers.origin;
      cb(null, origin !== undefined && ctx.config.appOrigins.includes(origin));
    },
  });

  // Authentication at the handshake, from the session cookie.
  io.use((socket, next) => {
    const cookies = app.parseCookie(socket.request.headers.cookie ?? '');
    findSessionUser(ctx.database.db, cookies[SESSION_COOKIE], new Date(ctx.now()))
      .then(async (user) => {
        if (!user) return next(new Error('UNAUTHORIZED'));
        if (ctx.settings().maintenance.mode === 'full' && user.role !== 'admin') {
          return next(new Error('MAINTENANCE'));
        }
        if (await isLocked(ctx.database.db, user.id, ctx.now())) {
          return next(new Error('ACCOUNT_RESTRICTED'));
        }
        socket.data.user = user;
        next();
      })
      .catch(() => next(new Error('INTERNAL_ERROR')));
  });

  io.on('connection', (socket: IoSocket) => {
    const limiter = new SocketLimiter();
    const user = socket.data.user;
    const joined = new Set<string>();
    // Logging out (any device of this session) closes this socket too.
    void socket.join(sessionRoom(user.sessionId));
    void socket.join(userRoom(user.id));

    function on<S extends z.ZodType>(
      event: keyof ClientToServerEvents,
      schema: S,
      handler: (payload: z.infer<S>) => Promise<Ack>,
    ): void {
      (socket.on as (e: string, fn: (...args: unknown[]) => void) => void)(
        event,
        (payload: unknown, ack: unknown) => {
          if (typeof ack !== 'function') return; // every command must take an answer
          const reply = ack as (a: Ack) => void;
          const verdict = limiter.take();
          if (verdict === 'abuse') {
            socket.disconnect(true);
            return;
          }
          if (verdict === 'limited') return reply(fail('RATE_LIMITED'));
          const parsed = schema.safeParse(payload);
          if (!parsed.success) return reply(fail('VALIDATION_FAILED'));
          handler(parsed.data).then(reply, (err: unknown) => {
            app.log.error({ err, event }, 'socket handler failed');
            reply(fail('INTERNAL_ERROR'));
          });
        },
      );
    }

    /** The actor of a match this socket has joined. */
    const joinedActor = async (matchId: string) => {
      if (!joined.has(matchId)) return null;
      return ctx.matches.get(matchId);
    };

    const command = (matchId: string, clientActionId: string, cmd: PlayerCommand) =>
      joinedActor(matchId).then((actor) =>
        actor ? actor.command(user.id, socket.id, clientActionId, cmd) : fail('NOT_A_PLAYER'),
      );

    on('room:watch', roomWatchPayloadSchema, async ({ code }) => {
      const room = await roomForHost(ctx, code, user.id);
      if (!room) return fail('ROOM_NOT_FOUND');
      if (room.matchId) socket.emit('room:started', { code: room.code, matchId: room.matchId });
      else await socket.join(waitingRoom(room.code));
      return { ok: true };
    });

    on('match:join', joinPayloadSchema, async ({ matchId }) => {
      const actor = await ctx.matches.get(matchId);
      if (!actor) return fail('MATCH_NOT_FOUND');
      // Joining the room and sending the full state happen inside the actor's queue, so no
      // broadcast can slip in between and arrive out of order.
      const isPlayer = await actor.connect(user.id, {
        socketId: socket.id,
        join: () => void socket.join(matchRoom(matchId)),
        send: (state) => socket.emit('match:state', state),
      });
      if (!isPlayer) return fail('NOT_A_PLAYER');
      joined.add(matchId);
      return { ok: true };
    });

    on('match:sync', joinPayloadSchema, async ({ matchId }) => {
      const actor = await joinedActor(matchId);
      if (!actor) return fail('NOT_A_PLAYER');
      await actor.sync((state) => socket.emit('match:state', state));
      return { ok: true };
    });

    on('match:move', movePayloadSchema, (p) =>
      command(p.matchId, p.clientActionId, {
        type: 'move',
        uci: p.uci,
        expectedVersion: p.expectedVersion,
      }),
    );
    on('vote:cast', votePayloadSchema, (p) =>
      command(p.matchId, p.clientActionId, { type: 'vote', lawId: p.lawId }),
    );
    on('match:resign', simplePayloadSchema, (p) =>
      command(p.matchId, p.clientActionId, { type: 'resign' }),
    );
    on('match:draw-offer', simplePayloadSchema, (p) =>
      command(p.matchId, p.clientActionId, { type: 'draw_offer' }),
    );
    on('match:draw-respond', drawRespondPayloadSchema, (p) =>
      command(p.matchId, p.clientActionId, { type: 'draw_respond', accept: p.accept }),
    );

    on('match:recovery-choice', recoveryChoicePayloadSchema, (p) =>
      command(p.matchId, p.clientActionId, { type: 'recovery_choice', continue: p.continue }),
    );

    // PLAN-M6 E-03: the queue entry belongs to this socket.
    on('queue:join', queueJoinPayloadSchema, async (p) => {
      try {
        await ctx.matchmaker.join(await queueEntry(ctx, user, socket.id, p));
      } catch (err) {
        if (err instanceof HttpError) return fail(err.code);
        throw err;
      }
      return { ok: true };
    });
    on('queue:leave', emptyPayloadSchema, async () => {
      await ctx.matchmaker.leave(user.id);
      return { ok: true };
    });

    // PLAN-M6 E-06: "is typing" goes to the other person only, never stored.
    on('chat:typing', typingPayloadSchema, async (p) => {
      const target = await typingTarget(ctx, user.id, p);
      if (!target) return fail('NOT_FOUND');
      socket
        .to(userRoom(target))
        .emit('chat:typing', { from: user.username, matchId: 'matchId' in p ? p.matchId : null });
      return { ok: true };
    });

    socket.on('disconnect', () => {
      void ctx.matchmaker.leave(user.id, socket.id);
      for (const matchId of joined) {
        void ctx.matches.get(matchId).then((actor) => actor?.disconnect(socket.id));
      }
    });
  });

  return io;
}
