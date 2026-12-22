import { and, count, desc, eq, inArray, isNull, or, sql } from 'drizzle-orm';
import { alias } from 'drizzle-orm/pg-core';
import type { FastifyInstance } from 'fastify';
import {
  HISTORY_PAGE_SIZE,
  historyQuerySchema,
  type AvatarId,
  type MatchHistoryItem,
  type MatchHistoryPage,
  type ProfileView,
  type RecordCounts,
} from '@chess/shared';
import { z } from 'zod';
import type { AppContext, SessionUser } from '../context.js';
import { matchEvents, matches, users } from '../db/schema.js';
import { HttpError } from '../http/errors.js';
import { buildReplay } from '../match/replay.js';
import { loadMatch } from '../match/store.js';
import { blockedBetween, relationOf } from '../social/graph.js';

const usernameParam = z.object({ username: z.string().min(1).max(64) });
const matchParam = z.object({ id: z.uuid() });

/** Profiles, match history and replays (PLAN-M5 M5.2, C-04, C-05, C-09). */
export function registerProfileRoutes(app: FastifyInstance, ctx: AppContext): void {
  const db = ctx.database.db;

  /** An active person (not a computer opponent, not deleted), by case-insensitive username. */
  const findPerson = async (raw: unknown, viewer: SessionUser) => {
    const parsed = usernameParam.safeParse(raw);
    if (!parsed.success) throw new HttpError(404, 'NOT_FOUND');
    const [row] = await db
      .select()
      .from(users)
      .where(
        and(
          sql`lower(${users.username}) = ${parsed.data.username.toLowerCase()}`,
          isNull(users.botDifficulty),
          eq(users.status, 'active'),
        ),
      );
    if (!row) throw new HttpError(404, 'NOT_FOUND');
    // PLAN-M6 E-05: blocked users do not see each other's profile or history.
    if (row.id !== viewer.id && (await blockedBetween(db, viewer.id, row.id))) {
      throw new HttpError(404, 'NOT_FOUND');
    }
    return row;
  };

  const canSeeHistory = (viewer: SessionUser, owner: { id: string; historyVisibility: string }) =>
    viewer.id === owner.id || owner.historyVisibility === 'public';

  app.get('/users/:username', async (req) => {
    const viewer = await ctx.requireUser(req);
    const user = await findPerson(req.params, viewer);
    const rows = await db
      .select({
        whiteId: matches.whiteId,
        result: matches.result,
        mode: matches.mode,
      })
      .from(matches)
      .where(
        and(
          eq(matches.status, 'finished'),
          or(eq(matches.whiteId, user.id), eq(matches.blackId, user.id)),
        ),
      );
    const tally = (): { wins: number; losses: number; draws: number } => ({
      wins: 0,
      losses: 0,
      draws: 0,
    });
    const vsPeople = tally();
    const vsComputer = tally();
    for (const r of rows) {
      const bucket = r.mode === 'ai' ? vsComputer : vsPeople;
      if (r.result === '1/2-1/2') bucket.draws++;
      else if ((r.result === '1-0') === (r.whiteId === user.id)) bucket.wins++;
      else bucket.losses++;
    }
    const profile: ProfileView = {
      username: user.username,
      avatar: user.avatar as AvatarId,
      joinedAt: user.createdAt.toISOString(),
      historyPublic: user.historyVisibility === 'public',
      stats: { vsPeople: vsPeople as RecordCounts, vsComputer: vsComputer as RecordCounts },
      relation: await relationOf(db, viewer.id, user.id, ctx.now()),
    };
    return { profile };
  });

  app.get('/users/:username/matches', async (req) => {
    const viewer = await ctx.requireUser(req);
    const user = await findPerson(req.params, viewer);
    if (!canSeeHistory(viewer, user)) throw new HttpError(403, 'FORBIDDEN');
    const query = historyQuerySchema.safeParse(req.query);
    if (!query.success) throw new HttpError(400, 'VALIDATION_FAILED');
    const page = query.data.page;
    const opponent = alias(users, 'opponent');
    const mine = and(
      inArray(matches.status, ['finished', 'cancelled']),
      or(eq(matches.whiteId, user.id), eq(matches.blackId, user.id)),
    );
    const moveCount = sql<number>`(
      select count(*)::int from ${matchEvents}
      where ${matchEvents.matchId} = ${matches.id}
        and ${matchEvents.type} = 'cmd'
        and ${matchEvents.payload} -> 'command' ->> 'type' = 'move'
    )`;
    const [rows, [total]] = await Promise.all([
      db
        .select({
          match: matches,
          opponent: { username: opponent.username, bot: opponent.botDifficulty },
          moves: moveCount,
        })
        .from(matches)
        .innerJoin(
          opponent,
          sql`${opponent.id} = case when ${matches.whiteId} = ${user.id} then ${matches.blackId} else ${matches.whiteId} end`,
        )
        .where(mine)
        .orderBy(desc(matches.createdAt), desc(matches.id))
        .limit(HISTORY_PAGE_SIZE)
        .offset((page - 1) * HISTORY_PAGE_SIZE),
      db.select({ n: count() }).from(matches).where(mine),
    ]);
    const items: MatchHistoryItem[] = rows.map(({ match: m, opponent: o, moves }) => ({
      id: m.id,
      mode: m.mode,
      color: m.whiteId === user.id ? 'w' : 'b',
      opponent: o,
      status: m.status === 'cancelled' ? 'cancelled' : 'finished',
      result: m.result,
      endReason: m.endReason,
      laws: m.lawConfig !== null,
      timeControl: m.timeControl,
      moves,
      startedAt: m.createdAt.toISOString(),
      endedAt: m.endedAt?.toISOString() ?? null,
    }));
    const body: MatchHistoryPage = {
      items,
      page,
      pageSize: HISTORY_PAGE_SIZE,
      total: total?.n ?? 0,
    };
    return body;
  });

  app.get('/matches/:id/replay', async (req) => {
    const viewer = await ctx.requireUser(req);
    const parsed = matchParam.safeParse(req.params);
    if (!parsed.success) throw new HttpError(404, 'MATCH_NOT_FOUND');
    const [m] = await db.select().from(matches).where(eq(matches.id, parsed.data.id));
    if (!m) throw new HttpError(404, 'MATCH_NOT_FOUND');
    const isPlayer = m.whiteId === viewer.id || m.blackId === viewer.id;
    if (!isPlayer) {
      // Others may watch only if a (person) player made their history public; otherwise the
      // match does not exist for them.
      const open = await db
        .select({ id: users.id })
        .from(users)
        .where(
          and(
            inArray(users.id, [m.whiteId, m.blackId]),
            eq(users.historyVisibility, 'public'),
            eq(users.status, 'active'),
            isNull(users.botDifficulty),
          ),
        );
      const visible = [];
      for (const o of open) if (!(await blockedBetween(db, viewer.id, o.id))) visible.push(o);
      if (visible.length === 0) throw new HttpError(404, 'MATCH_NOT_FOUND');
    }
    if (m.status === 'active') throw new HttpError(409, 'MATCH_NOT_FINISHED');
    const loaded = await loadMatch(db, m.id);
    if (!loaded) throw new HttpError(404, 'MATCH_NOT_FOUND');
    return { replay: buildReplay(loaded) };
  });
}
