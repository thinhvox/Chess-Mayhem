import { and, asc, count, desc, eq, inArray, isNull, lt, or, sql } from 'drizzle-orm';
import type { FastifyInstance, FastifyRequest } from 'fastify';
import {
  CHAT_EDIT_WINDOW_MS,
  CHAT_PAGE_SIZE,
  CHAT_RATE,
  CHAT_RECALL_WINDOW_MS,
  chatPageQuerySchema,
  editChatBodySchema,
  sendChatBodySchema,
  type AvatarId,
  type ChatMessage,
  type ChatPage,
  type UnreadCount,
} from '@chess/shared';
import { z } from 'zod';
import type { AppContext, SessionUser } from '../context.js';
import { matches, messageEdits, messages, users } from '../db/schema.js';
import { HttpError } from '../http/errors.js';
import { audit } from '../admin/audit.js';
import { isMuted } from '../moderation/sanctions.js';
import { areFriends, blockedBetween } from '../social/graph.js';

type MessageRow = typeof messages.$inferSelect;
type UserRow = typeof users.$inferSelect;

const idParam = z.object({ id: z.uuid() });
const usernameParam = z.object({ username: z.string().min(1).max(64) });
const matchParam = z.object({ matchId: z.uuid() });

/** E-06: at most CHAT_RATE.max messages per window and user (one server process). */
class ChatLimiter {
  private readonly sent = new Map<string, number[]>();
  constructor(private readonly now: () => number) {}
  /** Seconds to wait, or 0 if the message may go. */
  take(userId: string): number {
    const now = this.now();
    const recent = (this.sent.get(userId) ?? []).filter((t) => now - t < CHAT_RATE.windowMs);
    if (recent.length >= CHAT_RATE.max) {
      this.sent.set(userId, recent);
      return Math.ceil((recent[0]! + CHAT_RATE.windowMs - now) / 1000);
    }
    recent.push(now);
    this.sent.set(userId, recent);
    return 0;
  }
}

/** Chat inside a match and direct messages between friends (PLAN-M6 E-06, E-07). */
export function registerChatRoutes(app: FastifyInstance, ctx: AppContext): void {
  const db = ctx.database.db;
  const limiter = new ChatLimiter(ctx.now);

  const view = (m: MessageRow, from: UserRow, to: UserRow): ChatMessage => ({
    id: m.id,
    from: { username: from.username, avatar: from.avatar as AvatarId },
    to: { username: to.username, avatar: to.avatar as AvatarId },
    matchId: m.matchId,
    text: m.recalledAt || m.removedAt ? null : m.body,
    createdAt: m.createdAt.toISOString(),
    editedAt: m.editedAt?.toISOString() ?? null,
    recalled: m.recalledAt !== null,
    removed: m.removedAt !== null,
    status: m.readAt ? 'read' : m.deliveredAt ? 'delivered' : 'sent',
  });

  const usersById = async (ids: string[]): Promise<Map<string, UserRow>> => {
    const rows = await db
      .select()
      .from(users)
      .where(inArray(users.id, [...new Set(ids)]));
    return new Map(rows.map((u) => [u.id, u]));
  };

  const views = async (rows: MessageRow[]): Promise<ChatMessage[]> => {
    if (rows.length === 0) return [];
    const people = await usersById(rows.flatMap((m) => [m.senderId, m.recipientId]));
    return rows.map((m) => view(m, people.get(m.senderId)!, people.get(m.recipientId)!));
  };

  /** Sends the message to both people's sockets. */
  const push = async (event: 'chat:message' | 'chat:update', m: MessageRow) => {
    const [v] = await views([m]);
    ctx.chatEvent(m.senderId, event, v!);
    ctx.chatEvent(m.recipientId, event, v!);
  };

  const findPerson = async (username: string): Promise<UserRow | null> => {
    const [row] = await db
      .select()
      .from(users)
      .where(
        and(
          sql`lower(${users.username}) = ${username.toLowerCase()}`,
          isNull(users.botDifficulty),
          eq(users.status, 'active'),
        ),
      );
    return row ?? null;
  };

  /** A friend to write to; 404 for anyone else (blocks remove the friendship, SPEC §34). */
  const friend = async (me: SessionUser, username: string): Promise<UserRow> => {
    const other = await findPerson(username);
    if (!other || other.id === me.id || (await blockedBetween(db, me.id, other.id))) {
      throw new HttpError(404, 'NOT_FOUND');
    }
    if (!(await areFriends(db, me.id, other.id))) throw new HttpError(403, 'NOT_FRIENDS');
    return other;
  };

  /** The opponent in a match of mine, if they can chat (a person, no block between us). */
  const opponentIn = async (me: SessionUser, matchId: string): Promise<UserRow> => {
    const [m] = await db.select().from(matches).where(eq(matches.id, matchId));
    if (!m || (m.whiteId !== me.id && m.blackId !== me.id)) {
      throw new HttpError(404, 'MATCH_NOT_FOUND');
    }
    const otherId = m.whiteId === me.id ? m.blackId : m.whiteId;
    const [other] = await db.select().from(users).where(eq(users.id, otherId));
    if (!other || other.botDifficulty !== null || other.status !== 'active') {
      throw new HttpError(403, 'FORBIDDEN');
    }
    if (await blockedBetween(db, me.id, other.id)) throw new HttpError(403, 'FORBIDDEN');
    return other;
  };

  /** PLAN-M7 F-04: a chat mute stops sending and editing; old messages stay readable. */
  const notMuted = async (me: SessionUser) => {
    if (await isMuted(db, me.id, ctx.now())) throw new HttpError(403, 'CHAT_RESTRICTED');
  };

  app.post('/chat/messages', async (req, reply) => {
    const me = await ctx.requireUser(req);
    const body = sendChatBodySchema.parse(req.body);
    await notMuted(me);
    const to = 'to' in body ? await friend(me, body.to) : await opponentIn(me, body.matchId);
    const wait = limiter.take(me.id);
    if (wait > 0) throw new HttpError(429, 'RATE_LIMITED', { seconds: wait });
    const now = new Date(ctx.now());
    const [row] = await db
      .insert(messages)
      .values({
        senderId: me.id,
        recipientId: to.id,
        matchId: 'matchId' in body ? body.matchId : null,
        body: body.text,
        createdAt: now,
        // Reaches the recipient right away if they are online.
        deliveredAt: ctx.isOnline(to.id) ? now : null,
      })
      .returning();
    await push('chat:message', row!);
    const [v] = await views([row!]);
    return reply.status(201).send({ message: v });
  });

  /** A message I sent, by id. */
  const mine = async (req: FastifyRequest, me: SessionUser): Promise<MessageRow> => {
    const parsed = idParam.safeParse(req.params);
    if (!parsed.success) throw new HttpError(404, 'NOT_FOUND');
    const [row] = await db.select().from(messages).where(eq(messages.id, parsed.data.id));
    if (!row || row.senderId !== me.id) throw new HttpError(404, 'NOT_FOUND');
    if (row.removedAt) throw new HttpError(404, 'NOT_FOUND');
    if (row.recalledAt) throw new HttpError(409, 'CHAT_RECALLED');
    return row;
  };

  app.patch('/chat/messages/:id', async (req) => {
    const me = await ctx.requireUser(req);
    const body = editChatBodySchema.parse(req.body);
    await notMuted(me);
    const row = await mine(req, me);
    const now = ctx.now();
    if (now - row.createdAt.getTime() > CHAT_EDIT_WINDOW_MS) {
      throw new HttpError(409, 'CHAT_EDIT_EXPIRED', { minutes: CHAT_EDIT_WINDOW_MS / 60_000 });
    }
    const updated = await db.transaction(async (tx) => {
      await tx
        .insert(messageEdits)
        .values({ messageId: row.id, body: row.body, editedAt: new Date(now) });
      const [u] = await tx
        .update(messages)
        .set({ body: body.text, editedAt: new Date(now) })
        .where(eq(messages.id, row.id))
        .returning();
      return u!;
    });
    await push('chat:update', updated);
    const [v] = await views([updated]);
    return { message: v };
  });

  app.post('/chat/messages/:id/recall', async (req) => {
    const me = await ctx.requireUser(req);
    const row = await mine(req, me);
    const now = ctx.now();
    if (now - row.createdAt.getTime() > CHAT_RECALL_WINDOW_MS) {
      throw new HttpError(409, 'CHAT_RECALL_EXPIRED', { minutes: CHAT_RECALL_WINDOW_MS / 60_000 });
    }
    const [updated] = await db
      .update(messages)
      .set({ recalledAt: new Date(now) })
      .where(eq(messages.id, row.id))
      .returning();
    await push('chat:update', updated!);
    const [v] = await views([updated!]);
    return { message: v };
  });

  /** One page of a conversation, newest page first, messages oldest first within the page. */
  const page = async (where: ReturnType<typeof and>, before: string | undefined) => {
    let cursor = where;
    if (before) {
      const [b] = await db.select().from(messages).where(eq(messages.id, before));
      if (!b) throw new HttpError(400, 'VALIDATION_FAILED');
      cursor = and(
        where,
        or(
          lt(messages.createdAt, b.createdAt),
          and(eq(messages.createdAt, b.createdAt), lt(messages.id, b.id)),
        ),
      );
    }
    const rows = await db
      .select()
      .from(messages)
      .where(cursor)
      .orderBy(desc(messages.createdAt), desc(messages.id))
      .limit(CHAT_PAGE_SIZE + 1);
    const more = rows.length > CHAT_PAGE_SIZE;
    const shown = rows.slice(0, CHAT_PAGE_SIZE).reverse();
    const body: ChatPage = {
      messages: await views(shown),
      nextBefore: more ? shown[0]!.id : null,
    };
    return { body, rows: shown };
  };

  /** Messages to me among `rows` that had not reached me are delivered now. */
  const deliver = async (me: SessionUser, rows: MessageRow[]) => {
    const fresh = rows.filter((m) => m.recipientId === me.id && m.deliveredAt === null);
    if (fresh.length === 0) return;
    const updated = await db
      .update(messages)
      .set({ deliveredAt: new Date(ctx.now()) })
      .where(
        inArray(
          messages.id,
          fresh.map((m) => m.id),
        ),
      )
      .returning();
    for (const m of updated) await push('chat:update', m);
  };

  const pair = (a: string, b: string) =>
    and(
      isNull(messages.matchId),
      or(
        and(eq(messages.senderId, a), eq(messages.recipientId, b)),
        and(eq(messages.senderId, b), eq(messages.recipientId, a)),
      ),
    );

  app.get('/chat/direct/:username', async (req) => {
    const me = await ctx.requireUser(req);
    const parsed = usernameParam.safeParse(req.params);
    if (!parsed.success) throw new HttpError(404, 'NOT_FOUND');
    const query = chatPageQuerySchema.safeParse(req.query);
    if (!query.success) throw new HttpError(400, 'VALIDATION_FAILED');
    // History stays readable after unfriending, but not across a block.
    const other = await findPerson(parsed.data.username);
    if (!other || other.id === me.id || (await blockedBetween(db, me.id, other.id))) {
      throw new HttpError(404, 'NOT_FOUND');
    }
    const { body, rows } = await page(pair(me.id, other.id), query.data.before);
    await deliver(me, rows);
    return body;
  });

  app.get('/chat/match/:matchId', async (req) => {
    const me = await ctx.requireUser(req);
    const parsed = matchParam.safeParse(req.params);
    if (!parsed.success) throw new HttpError(404, 'MATCH_NOT_FOUND');
    const query = chatPageQuerySchema.safeParse(req.query);
    if (!query.success) throw new HttpError(400, 'VALIDATION_FAILED');
    const [m] = await db.select().from(matches).where(eq(matches.id, parsed.data.matchId));
    if (!m || (m.whiteId !== me.id && m.blackId !== me.id)) {
      throw new HttpError(404, 'MATCH_NOT_FOUND');
    }
    const { body, rows } = await page(
      and(
        eq(messages.matchId, m.id),
        or(eq(messages.senderId, me.id), eq(messages.recipientId, me.id)),
      ),
      query.data.before,
    );
    await deliver(me, rows);
    return body;
  });

  // Marks every message from this person (direct or in a match) as read.
  app.post('/chat/direct/:username/read', async (req, reply) => {
    const me = await ctx.requireUser(req);
    const parsed = usernameParam.safeParse(req.params);
    if (!parsed.success) throw new HttpError(404, 'NOT_FOUND');
    const other = await findPerson(parsed.data.username);
    if (!other) throw new HttpError(404, 'NOT_FOUND');
    const now = new Date(ctx.now());
    const updated = await db
      .update(messages)
      .set({ readAt: now, deliveredAt: sql`coalesce(${messages.deliveredAt}, ${now})` })
      .where(
        and(
          eq(messages.senderId, other.id),
          eq(messages.recipientId, me.id),
          isNull(messages.readAt),
        ),
      )
      .returning();
    for (const m of updated) await push('chat:update', m);
    return reply.status(204).send();
  });

  app.get('/chat/unread', async (req) => {
    const me = await ctx.requireUser(req);
    const rows = await db
      .select({ username: users.username, count: count() })
      .from(messages)
      .innerJoin(users, eq(users.id, messages.senderId))
      .where(
        and(
          eq(messages.recipientId, me.id),
          isNull(messages.readAt),
          isNull(messages.recalledAt),
          isNull(messages.removedAt),
          isNull(messages.matchId),
        ),
      )
      .groupBy(users.username)
      .orderBy(asc(users.username));
    const unread: UnreadCount[] = rows;
    return { unread };
  });

  // PLAN-M7 F-04: a Moderator (permission chat) hides a message; it stays stored for review.
  app.delete('/admin/messages/:id', async (req) => {
    const me = await ctx.requireStaff(req, 'chat');
    const parsed = idParam.safeParse(req.params);
    if (!parsed.success) throw new HttpError(404, 'NOT_FOUND');
    const updated = await db.transaction(async (tx) => {
      const [u] = await tx
        .update(messages)
        .set({ removedAt: new Date(ctx.now()), removedBy: me.id })
        .where(and(eq(messages.id, parsed.data.id), isNull(messages.removedAt)))
        .returning();
      if (!u) throw new HttpError(404, 'NOT_FOUND');
      await audit(tx, {
        actorId: me.id,
        action: 'message_removed',
        targetId: u.senderId,
        payload: { messageId: u.id },
        at: ctx.now(),
      });
      return u;
    });
    await push('chat:update', updated);
    const [v] = await views([updated]);
    return { message: v };
  });
}
