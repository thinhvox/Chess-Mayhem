import { randomInt } from 'node:crypto';
import { and, eq, or } from 'drizzle-orm';
import type { FastifyInstance } from 'fastify';
import { ENGINE_VERSION } from '@chess/engine';
import {
  ROOM_CODE_ALPHABET,
  ROOM_CODE_LENGTH,
  ROOM_TTL_MS,
  createRoomBodySchema,
  roomCodeSchema,
  type MatchSummary,
  type RoomView,
} from '@chess/shared';
import { z } from 'zod';
import type { AppContext } from '../context.js';
import { matches, rooms, users } from '../db/schema.js';
import { HttpError } from '../http/errors.js';
import { newLawConfig } from '../match/manager.js';
import { blockedBetween } from '../social/graph.js';

type RoomRow = typeof rooms.$inferSelect;

/** 30^8 ≈ 6.6·10^11 codes from a CSPRNG; guessing is also rate limited. */
function newRoomCode(): string {
  let code = '';
  for (let i = 0; i < ROOM_CODE_LENGTH; i++) {
    code += ROOM_CODE_ALPHABET[randomInt(ROOM_CODE_ALPHABET.length)];
  }
  return code;
}

function isUniqueViolation(err: unknown): boolean {
  const e = err as { code?: string; cause?: { code?: string } };
  return e.code === '23505' || e.cause?.code === '23505';
}

export function registerRoomRoutes(app: FastifyInstance, ctx: AppContext): void {
  const { db } = ctx.database;
  const limit = { config: { rateLimit: ctx.limits.rooms } };

  const view = async (room: RoomRow): Promise<RoomView> => {
    const [host] = await db
      .select({ id: users.id, username: users.username })
      .from(users)
      .where(eq(users.id, room.hostId));
    return {
      code: room.code,
      status: room.status,
      host: host!,
      timeControl: { initialMs: room.timeInitialMs, incrementMs: room.incrementMs },
      colorPref: room.colorPref,
      laws: room.laws,
      privacy: room.privacy,
      matchId: room.matchId,
      expiresAt: room.expiresAt.toISOString(),
    };
  };

  const parseCode = (params: unknown): string => {
    const parsed = z.object({ code: roomCodeSchema }).safeParse(params);
    if (!parsed.success) throw new HttpError(404, 'ROOM_NOT_FOUND');
    return parsed.data.code;
  };

  app.post('/rooms', limit, async (req, reply) => {
    const user = await ctx.requireUser(req);
    ctx.checkCanStartMatch();
    const body = createRoomBodySchema.parse(req.body);
    const now = ctx.now();
    for (let attempt = 0; ; attempt++) {
      try {
        const [room] = await db
          .insert(rooms)
          .values({
            code: newRoomCode(),
            hostId: user.id,
            timeInitialMs: body.timeControl.initialMs,
            incrementMs: body.timeControl.incrementMs,
            colorPref: body.colorPref,
            laws: body.laws,
            privacy: body.privacy,
            createdAt: new Date(now),
            expiresAt: new Date(now + ROOM_TTL_MS),
          })
          .returning();
        return reply.status(201).send({ room: await view(room!) });
      } catch (err) {
        if (!isUniqueViolation(err) || attempt >= 4) throw err;
      }
    }
  });

  app.get('/rooms/:code', limit, async (req) => {
    await ctx.requireUser(req);
    const code = parseCode(req.params);
    const [room] = await db.select().from(rooms).where(eq(rooms.code, code));
    if (!room) throw new HttpError(404, 'ROOM_NOT_FOUND');
    return { room: await view(room) };
  });

  app.post('/rooms/:code/join', limit, async (req) => {
    const user = await ctx.requireUser(req);
    ctx.checkCanStartMatch();
    const code = parseCode(req.params);
    const now = ctx.now();
    const room = await db.transaction(async (tx) => {
      // Row lock: two guests joining at once cannot both get the room.
      const [r] = await tx.select().from(rooms).where(eq(rooms.code, code)).for('update');
      if (!r) throw new HttpError(404, 'ROOM_NOT_FOUND');
      if (r.hostId === user.id) throw new HttpError(409, 'ROOM_OWN');
      // PLAN-M6 E-05: a block hides the room (the blocked user must not learn of the block).
      if (await blockedBetween(tx, r.hostId, user.id)) throw new HttpError(404, 'ROOM_NOT_FOUND');
      if (r.status !== 'open') throw new HttpError(409, 'ROOM_FULL');
      if (r.expiresAt.getTime() <= now) throw new HttpError(410, 'ROOM_EXPIRED');
      const hostWhite =
        r.colorPref === 'white' ? true : r.colorPref === 'black' ? false : randomInt(2) === 0;
      const [match] = await tx
        .insert(matches)
        .values({
          mode: 'friend',
          whiteId: hostWhite ? r.hostId : user.id,
          blackId: hostWhite ? user.id : r.hostId,
          timeControl: { initialMs: r.timeInitialMs, incrementMs: r.incrementMs },
          engineVersion: ENGINE_VERSION,
          lawConfig: r.laws ? newLawConfig(ctx.settings().disabledLaws) : null,
          // Secret until the match ends (D-014); never sent to clients.
          rngSeed: randomInt(0, 2 ** 32),
          privacy: r.privacy,
          createdAt: new Date(now),
        })
        .returning({ id: matches.id });
      const [updated] = await tx
        .update(rooms)
        .set({ status: 'started', matchId: match!.id })
        .where(eq(rooms.id, r.id))
        .returning();
      return updated!;
    });
    // Start the match's timers now (first-move limit, D-018) and wake up the waiting host.
    await ctx.matches.get(room.matchId!);
    ctx.notifyRoomStarted(room.code, room.matchId!);
    return { room: await view(room) };
  });

  app.get('/matches/:id', async (req) => {
    const user = await ctx.requireUser(req);
    const parsed = z.object({ id: z.uuid() }).safeParse(req.params);
    if (!parsed.success) throw new HttpError(404, 'MATCH_NOT_FOUND');
    const [m] = await db.select().from(matches).where(eq(matches.id, parsed.data.id));
    if (!m) throw new HttpError(404, 'MATCH_NOT_FOUND');
    if (m.whiteId !== user.id && m.blackId !== user.id) throw new HttpError(403, 'NOT_A_PLAYER');
    const players = await db
      .select({ id: users.id, username: users.username })
      .from(users)
      .where(or(eq(users.id, m.whiteId), eq(users.id, m.blackId)));
    const find = (id: string) => players.find((p) => p.id === id)!;
    const summary: MatchSummary = {
      id: m.id,
      white: find(m.whiteId),
      black: find(m.blackId),
      status: m.status,
      result: m.result,
      endReason: m.endReason,
      timeControl: m.timeControl,
      laws: m.lawConfig !== null,
    };
    return { match: summary };
  });
}

/** Rooms the host may watch over the socket (only their own, still open or just started). */
export async function roomForHost(ctx: AppContext, code: string, userId: string) {
  const parsed = roomCodeSchema.safeParse(code);
  if (!parsed.success) return null;
  const [room] = await ctx.database.db
    .select()
    .from(rooms)
    .where(and(eq(rooms.code, parsed.data), eq(rooms.hostId, userId)));
  return room ?? null;
}
