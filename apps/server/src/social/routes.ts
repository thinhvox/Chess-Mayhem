import { and, asc, eq, gt, isNull, lte, ne, notInArray, or, sql } from 'drizzle-orm';
import type { FastifyInstance, FastifyRequest } from 'fastify';
import {
  FRIEND_LIMIT,
  FRIEND_REQUEST_TTL_MS,
  PENDING_REQUEST_LIMIT,
  USER_SEARCH_LIMIT,
  friendRespondBodySchema,
  roomCodeSchema,
  roomInviteBodySchema,
  userSearchQuerySchema,
  usernameBodySchema,
  type AvatarId,
  type BlockView,
  type FriendRequestResult,
  type FriendRequestView,
  type FriendView,
  type FriendsView,
  type SocialUser,
} from '@chess/shared';
import { z } from 'zod';
import type { AppContext, SessionUser } from '../context.js';
import { blocks, friendRequests, friendships, rooms, securityEvents, users } from '../db/schema.js';
import { HttpError } from '../http/errors.js';
import {
  areFriends,
  blockedBetween,
  dropRequestsBetween,
  friendCount,
  pairOf,
  pendingRequest,
  unfriend,
} from './graph.js';

type UserRow = typeof users.$inferSelect;

const usernameParam = z.object({ username: z.string().min(1).max(64) });
const idParam = z.object({ id: z.uuid() });

const social = (u: Pick<UserRow, 'username' | 'avatar'>): SocialUser => ({
  username: u.username,
  avatar: u.avatar as AvatarId,
});

/** Escapes LIKE wildcards so a search for "a_b" matches only that text. */
const likePrefix = (s: string) => `${s.toLowerCase().replace(/[\\%_]/g, (c) => `\\${c}`)}%`;

/** Friends, friend requests, blocking and room invites (PLAN-M6 E-04, E-05, E-07). */
export function registerSocialRoutes(app: FastifyInstance, ctx: AppContext): void {
  const db = ctx.database.db;

  /** An active person (not a computer opponent, not deleted), by case-insensitive username. */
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

  /**
   * The other person of a social action: 404 if missing, or if a block stands between the two
   * (the blocked user must not learn about the block, SPEC §34).
   */
  const target = async (me: SessionUser, username: string, allowBlocked = false) => {
    const other = await findPerson(username);
    if (!other) throw new HttpError(404, 'NOT_FOUND');
    if (other.id === me.id) throw new HttpError(400, 'SELF_NOT_ALLOWED');
    if (!allowBlocked && (await blockedBetween(db, me.id, other.id))) {
      throw new HttpError(404, 'NOT_FOUND');
    }
    return other;
  };

  const paramUsername = (req: FastifyRequest): string => {
    const parsed = usernameParam.safeParse(req.params);
    if (!parsed.success) throw new HttpError(404, 'NOT_FOUND');
    return parsed.data.username;
  };

  /** Ids of everyone the user blocked or was blocked by. */
  const blockedIds = async (userId: string): Promise<string[]> => {
    const rows = await db
      .select({ a: blocks.blockerId, b: blocks.blockedId })
      .from(blocks)
      .where(or(eq(blocks.blockerId, userId), eq(blocks.blockedId, userId)));
    return rows.map((r) => (r.a === userId ? r.b : r.a));
  };

  app.get('/users/search', async (req) => {
    const me = await ctx.requireUser(req);
    const query = userSearchQuerySchema.safeParse(req.query);
    if (!query.success) throw new HttpError(400, 'VALIDATION_FAILED');
    const hidden = [me.id, ...(await blockedIds(me.id))];
    const rows = await db
      .select({ username: users.username, avatar: users.avatar })
      .from(users)
      .where(
        and(
          sql`lower(${users.username}) like ${likePrefix(query.data.q)} escape '\\'`,
          isNull(users.botDifficulty),
          eq(users.status, 'active'),
          notInArray(users.id, hidden),
        ),
      )
      .orderBy(asc(sql`lower(${users.username})`))
      .limit(USER_SEARCH_LIMIT);
    return { users: rows.map(social) };
  });

  app.get('/friends', async (req) => {
    const me = await ctx.requireUser(req);
    const now = new Date(ctx.now());
    const friendRows = await db
      .select({ user: users, since: friendships.createdAt })
      .from(friendships)
      .innerJoin(
        users,
        sql`${users.id} = case when ${friendships.userLow} = ${me.id} then ${friendships.userHigh} else ${friendships.userLow} end`,
      )
      .where(
        and(
          or(eq(friendships.userLow, me.id), eq(friendships.userHigh, me.id)),
          eq(users.status, 'active'),
        ),
      )
      .orderBy(asc(sql`lower(${users.username})`));
    const requestRows = (direction: 'in' | 'out') =>
      db
        .select({ request: friendRequests, user: users })
        .from(friendRequests)
        .innerJoin(
          users,
          eq(users.id, direction === 'in' ? friendRequests.fromId : friendRequests.toId),
        )
        .where(
          and(
            eq(direction === 'in' ? friendRequests.toId : friendRequests.fromId, me.id),
            gt(friendRequests.expiresAt, now),
            eq(users.status, 'active'),
          ),
        )
        .orderBy(asc(friendRequests.createdAt));
    const [incoming, outgoing] = await Promise.all([requestRows('in'), requestRows('out')]);
    const request = (r: (typeof incoming)[number]): FriendRequestView => ({
      ...social(r.user),
      id: r.request.id,
      createdAt: r.request.createdAt.toISOString(),
      expiresAt: r.request.expiresAt.toISOString(),
    });
    const body: FriendsView = {
      friends: friendRows.map((f): FriendView => ({
        ...social(f.user),
        online: ctx.isOnline(f.user.id),
        since: f.since.toISOString(),
      })),
      incoming: incoming.map(request),
      outgoing: outgoing.map(request),
    };
    return body;
  });

  /** Creates the friendship of a request being accepted (inside the caller's transaction). */
  const befriend = async (
    tx: Parameters<Parameters<typeof db.transaction>[0]>[0],
    a: string,
    b: string,
  ) => {
    for (const id of [a, b]) {
      if ((await friendCount(tx, id)) >= FRIEND_LIMIT) {
        throw new HttpError(409, 'FRIEND_LIMIT', { max: FRIEND_LIMIT });
      }
    }
    await tx
      .insert(friendships)
      .values({ ...pairOf(a, b), createdAt: new Date(ctx.now()) })
      .onConflictDoNothing();
    await dropRequestsBetween(tx, a, b);
  };

  app.post('/friends/requests', async (req) => {
    const me = await ctx.requireUser(req);
    const body = usernameBodySchema.parse(req.body);
    const other = await target(me, body.username);
    const now = ctx.now();
    const result = await db.transaction(async (tx): Promise<FriendRequestResult> => {
      // One request at a time per sender: serialises the pending-request count.
      await tx.execute(sql`select pg_advisory_xact_lock(hashtext(${`friends:${me.id}`}))`);
      if (await areFriends(tx, me.id, other.id)) throw new HttpError(409, 'ALREADY_FRIENDS');
      // They asked me first: sending back means yes (E-04).
      if (await pendingRequest(tx, other.id, me.id, now)) {
        await befriend(tx, me.id, other.id);
        return { status: 'accepted' };
      }
      if (await pendingRequest(tx, me.id, other.id, now)) return { status: 'sent' };
      const [pending] = await tx
        .select({ n: sql<number>`count(*)::int` })
        .from(friendRequests)
        .where(and(eq(friendRequests.fromId, me.id), gt(friendRequests.expiresAt, new Date(now))));
      if ((pending?.n ?? 0) >= PENDING_REQUEST_LIMIT) {
        throw new HttpError(409, 'FRIEND_REQUEST_LIMIT', { max: PENDING_REQUEST_LIMIT });
      }
      // An expired request between the same two users is replaced.
      await tx
        .delete(friendRequests)
        .where(
          and(
            eq(friendRequests.fromId, me.id),
            eq(friendRequests.toId, other.id),
            lte(friendRequests.expiresAt, new Date(now)),
          ),
        );
      await tx.insert(friendRequests).values({
        fromId: me.id,
        toId: other.id,
        createdAt: new Date(now),
        expiresAt: new Date(now + FRIEND_REQUEST_TTL_MS),
      });
      return { status: 'sent' };
    });
    const [mine] = await db.select().from(users).where(eq(users.id, me.id));
    ctx.notify(
      other.id,
      result.status === 'accepted'
        ? { type: 'friend_accepted', by: social(mine!) }
        : { type: 'friend_request', from: social(mine!) },
    );
    return result;
  });

  /** A pending request by id, or 404 (expired requests no longer exist for anyone). */
  const requestById = async (req: FastifyRequest) => {
    const parsed = idParam.safeParse(req.params);
    if (!parsed.success) throw new HttpError(404, 'NOT_FOUND');
    const [row] = await db
      .select()
      .from(friendRequests)
      .where(
        and(
          eq(friendRequests.id, parsed.data.id),
          gt(friendRequests.expiresAt, new Date(ctx.now())),
        ),
      );
    if (!row) throw new HttpError(404, 'NOT_FOUND');
    return row;
  };

  app.post('/friends/requests/:id/respond', async (req, reply) => {
    const me = await ctx.requireUser(req);
    const body = friendRespondBodySchema.parse(req.body);
    const request = await requestById(req);
    if (request.toId !== me.id) throw new HttpError(404, 'NOT_FOUND');
    if (!body.accept) {
      await db.delete(friendRequests).where(eq(friendRequests.id, request.id));
      return reply.status(204).send();
    }
    await db.transaction((tx) => befriend(tx, me.id, request.fromId));
    const [mine] = await db.select().from(users).where(eq(users.id, me.id));
    ctx.notify(request.fromId, { type: 'friend_accepted', by: social(mine!) });
    return reply.status(204).send();
  });

  app.delete('/friends/requests/:id', async (req, reply) => {
    const me = await ctx.requireUser(req);
    const request = await requestById(req);
    if (request.fromId !== me.id) throw new HttpError(404, 'NOT_FOUND');
    await db.delete(friendRequests).where(eq(friendRequests.id, request.id));
    return reply.status(204).send();
  });

  app.delete('/friends/:username', async (req, reply) => {
    const me = await ctx.requireUser(req);
    const other = await target(me, paramUsername(req), true);
    if (!(await unfriend(db, me.id, other.id))) throw new HttpError(404, 'NOT_FRIENDS');
    return reply.status(204).send();
  });

  // E-04: invite a friend into my own open room; they get a realtime notification.
  app.post('/friends/:username/invite', async (req, reply) => {
    const me = await ctx.requireUser(req);
    const other = await target(me, paramUsername(req));
    const body = roomInviteBodySchema.parse(req.body);
    if (!(await areFriends(db, me.id, other.id))) throw new HttpError(403, 'NOT_FRIENDS');
    const code = roomCodeSchema.safeParse(body.code);
    if (!code.success) throw new HttpError(404, 'ROOM_NOT_FOUND');
    const [room] = await db
      .select()
      .from(rooms)
      .where(
        and(
          eq(rooms.code, code.data),
          eq(rooms.hostId, me.id),
          eq(rooms.status, 'open'),
          gt(rooms.expiresAt, new Date(ctx.now())),
        ),
      );
    if (!room) throw new HttpError(404, 'ROOM_NOT_FOUND');
    const [mine] = await db.select().from(users).where(eq(users.id, me.id));
    ctx.notify(other.id, { type: 'room_invite', from: social(mine!), code: room.code });
    return reply.status(204).send();
  });

  app.get('/blocks', async (req) => {
    const me = await ctx.requireUser(req);
    const rows = await db
      .select({ user: users, since: blocks.createdAt })
      .from(blocks)
      .innerJoin(users, eq(users.id, blocks.blockedId))
      .where(and(eq(blocks.blockerId, me.id), ne(users.status, 'deleted')))
      .orderBy(asc(sql`lower(${users.username})`));
    const list: BlockView[] = rows.map((r) => ({
      ...social(r.user),
      since: r.since.toISOString(),
    }));
    return { blocks: list };
  });

  // SPEC §34: blocking ends the friendship and pending requests, silently.
  app.post('/blocks', async (req, reply) => {
    const me = await ctx.requireUser(req);
    const body = usernameBodySchema.parse(req.body);
    const other = await target(me, body.username, true);
    const now = new Date(ctx.now());
    await db.transaction(async (tx) => {
      const added = await tx
        .insert(blocks)
        .values({ blockerId: me.id, blockedId: other.id, createdAt: now })
        .onConflictDoNothing()
        .returning();
      if (added.length === 0) return;
      await unfriend(tx, me.id, other.id);
      await dropRequestsBetween(tx, me.id, other.id);
      await tx
        .insert(securityEvents)
        .values({ userId: me.id, type: 'block', payload: { targetId: other.id }, createdAt: now });
    });
    return reply.status(204).send();
  });

  app.delete('/blocks/:username', async (req, reply) => {
    const me = await ctx.requireUser(req);
    const other = await target(me, paramUsername(req), true);
    const now = new Date(ctx.now());
    await db.transaction(async (tx) => {
      const gone = await tx
        .delete(blocks)
        .where(and(eq(blocks.blockerId, me.id), eq(blocks.blockedId, other.id)))
        .returning();
      if (gone.length === 0) return;
      await tx.insert(securityEvents).values({
        userId: me.id,
        type: 'unblock',
        payload: { targetId: other.id },
        createdAt: now,
      });
    });
    return reply.status(204).send();
  });
}
