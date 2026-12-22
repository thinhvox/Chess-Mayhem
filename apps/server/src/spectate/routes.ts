import { and, desc, eq, or } from 'drizzle-orm';
import type { FastifyInstance } from 'fastify';
import { Game, applyCommand, gameSnapshot, type GameCommand } from '@chess/engine';
import {
  SPECTATOR_TTL_MS,
  type LiveMatchView,
  type OpponentView,
  type SpectateView,
} from '@chess/shared';
import { z } from 'zod';
import type { AppContext, SessionUser } from '../context.js';
import { blocks, friendships, matches, users } from '../db/schema.js';
import { HttpError } from '../http/errors.js';
import { gameOptionsOf } from '../match/manager.js';
import { loadMatch, type LoadedMatch, type PlayerRow } from '../match/store.js';
import { areFriends, blockedBetween } from '../social/graph.js';

const matchParam = z.object({ matchId: z.uuid() });
/** A finished match stays watchable until its delayed end has been shown for this long. */
const AFTER_END_MS = 60_000;
const LIST_LIMIT = 50;

/** Who watches what (one server process, like the matchmaking queue). */
export class Spectators {
  private readonly byMatch = new Map<string, Map<string, number>>();
  private readonly byUser = new Map<string, string>();
  constructor(private readonly now: () => number) {}

  private viewersOf(matchId: string): Map<string, number> | undefined {
    const viewers = this.byMatch.get(matchId);
    if (!viewers) return undefined;
    const now = this.now();
    for (const [userId, seen] of viewers) {
      if (now - seen >= SPECTATOR_TTL_MS) {
        viewers.delete(userId);
        if (this.byUser.get(userId) === matchId) this.byUser.delete(userId);
      }
    }
    if (viewers.size === 0) this.byMatch.delete(matchId);
    return viewers.size > 0 ? viewers : undefined;
  }

  count(matchId: string): number {
    return this.viewersOf(matchId)?.size ?? 0;
  }

  /** Records that the user watches the match (leaving any other); false when it is full. */
  watch(userId: string, matchId: string, max: number): boolean {
    const viewers = this.viewersOf(matchId);
    if (!viewers?.has(userId) && (viewers?.size ?? 0) >= max) return false;
    const previous = this.byUser.get(userId);
    if (previous && previous !== matchId) this.leave(userId);
    const map = this.byMatch.get(matchId) ?? new Map<string, number>();
    map.set(userId, this.now());
    this.byMatch.set(matchId, map);
    this.byUser.set(userId, matchId);
    return true;
  }

  leave(userId: string): void {
    const matchId = this.byUser.get(userId);
    if (!matchId) return;
    this.byUser.delete(userId);
    const viewers = this.byMatch.get(matchId);
    viewers?.delete(userId);
    if (viewers?.size === 0) this.byMatch.delete(matchId);
  }
}

/** The game rebuilt up to the cutoff, kept while no newer event becomes visible. */
interface Rebuilt {
  readonly applied: number;
  readonly game: Game;
  /** Server time minus engine time at the last applied command (outages shift the clocks). */
  readonly offset: number;
  readonly cancelled: boolean;
}

/**
 * The match as it was `delay` ago (PLAN-M7 F-10): the same rebuild as a replay, cut at
 * `cutoff`, so moves, votes and laws are all equally late.
 */
export function rebuildUntil(loaded: LoadedMatch, cutoff: number, cached?: Rebuilt): Rebuilt {
  const visible = loaded.events.filter((e) => e.serverTime.getTime() <= cutoff);
  if (cached && cached.applied === visible.length) return cached;
  const game = new Game(gameOptionsOf(loaded.match));
  let offset = 0;
  let cancelled = false;
  for (const e of visible) {
    if (e.type === 'cancelled') cancelled = true;
    if (e.type !== 'cmd') continue;
    const cmd = (e.payload as { command: GameCommand }).command;
    const r = applyCommand(game, cmd);
    if (!r.ok) throw new Error(`Spectator rebuild of ${loaded.match.id} rejected ${cmd.type}`);
    offset = e.serverTime.getTime() - cmd.at;
  }
  return { applied: visible.length, game, offset, cancelled };
}

/** Watching matches in progress, with a delay (PLAN-M7 F-10). */
export function registerSpectateRoutes(app: FastifyInstance, ctx: AppContext): Spectators {
  const db = ctx.database.db;
  const spectators = new Spectators(ctx.now);
  const cache = new Map<string, Rebuilt>();
  const delayMs = () => ctx.settings().spectatorDelaySec * 1000;

  /** The match if I may watch it; 404 otherwise (privacy and blocks are not revealed). */
  const watchable = async (me: SessionUser, matchId: string): Promise<LoadedMatch> => {
    const loaded = await loadMatch(db, matchId);
    const notFound = new HttpError(404, 'MATCH_NOT_FOUND');
    if (!loaded) throw notFound;
    const m = loaded.match;
    // Players see the real game; they do not watch their own match.
    if (m.whiteId === me.id || m.blackId === me.id) throw new HttpError(403, 'FORBIDDEN');
    const ended = m.endedAt && m.endedAt.getTime() + delayMs() + AFTER_END_MS <= ctx.now();
    if (m.status !== 'active' && (ended || !m.endedAt)) throw notFound;
    if (m.privacy === 'private') throw notFound;
    if (
      m.privacy === 'friends' &&
      !(await areFriends(db, me.id, m.whiteId)) &&
      !(await areFriends(db, me.id, m.blackId))
    ) {
      throw notFound;
    }
    if (
      (await blockedBetween(db, me.id, m.whiteId)) ||
      (await blockedBetween(db, me.id, m.blackId))
    ) {
      throw notFound;
    }
    return loaded;
  };

  const opponent = (p: PlayerRow): OpponentView => ({ username: p.username, bot: p.bot });

  app.get('/spectate', async (req) => {
    const me = await ctx.requireUser(req);
    const live = await db
      .select()
      .from(matches)
      .where(
        and(
          eq(matches.status, 'active'),
          or(eq(matches.privacy, 'public'), eq(matches.privacy, 'friends')),
        ),
      )
      .orderBy(desc(matches.createdAt))
      .limit(500);
    const friendRows = await db
      .select()
      .from(friendships)
      .where(or(eq(friendships.userLow, me.id), eq(friendships.userHigh, me.id)));
    const friends = new Set(friendRows.map((f) => (f.userLow === me.id ? f.userHigh : f.userLow)));
    const blockRows = await db
      .select()
      .from(blocks)
      .where(or(eq(blocks.blockerId, me.id), eq(blocks.blockedId, me.id)));
    const blocked = new Set(
      blockRows.map((b) => (b.blockerId === me.id ? b.blockedId : b.blockerId)),
    );
    const shown = live
      .filter((m) => {
        const players = [m.whiteId, m.blackId];
        if (players.includes(me.id) || players.some((p) => blocked.has(p))) return false;
        return m.privacy === 'public' || players.some((p) => friends.has(p));
      })
      .slice(0, LIST_LIMIT);
    const ids = [...new Set(shown.flatMap((m) => [m.whiteId, m.blackId]))];
    const people = ids.length
      ? await db
          .select({ id: users.id, username: users.username, bot: users.botDifficulty })
          .from(users)
          .where(or(...ids.map((id) => eq(users.id, id))))
      : [];
    const byId = new Map(people.map((p) => [p.id, opponent(p)]));
    const list: LiveMatchView[] = shown.map((m) => ({
      id: m.id,
      mode: m.mode,
      white: byId.get(m.whiteId)!,
      black: byId.get(m.blackId)!,
      timeControl: m.timeControl,
      laws: m.lawConfig !== null,
      privacy: m.privacy,
      createdAt: m.createdAt.toISOString(),
      viewers: spectators.count(m.id),
    }));
    return { matches: list };
  });

  app.get('/spectate/:matchId', async (req) => {
    const me = await ctx.requireUser(req);
    const parsed = matchParam.safeParse(req.params);
    if (!parsed.success) throw new HttpError(404, 'MATCH_NOT_FOUND');
    const loaded = await watchable(me, parsed.data.matchId);
    const m = loaded.match;
    if (!spectators.watch(me.id, m.id, ctx.settings().maxSpectators)) {
      throw new HttpError(409, 'SPECTATORS_FULL', { max: ctx.settings().maxSpectators });
    }
    const now = ctx.now();
    const cutoff = now - delayMs();
    const rebuilt = rebuildUntil(loaded, cutoff, cache.get(m.id));
    cache.set(m.id, rebuilt);
    const engineNow = Math.max(cutoff - rebuilt.offset, m.createdAt.getTime());
    const snap = gameSnapshot(rebuilt.game, engineNow);
    // Deadlines move to the server clock of now, so the client counts them down as usual.
    const shift = (t: number | null) => (t === null ? null : t + (now - engineNow));
    const game = {
      ...snap,
      legalMoves: [],
      nextDeadline: shift(snap.nextDeadline),
      clock: snap.clock && {
        ...snap.clock,
        firstMoveDeadline: shift(snap.clock.firstMoveDeadline),
      },
      laws: snap.laws && {
        ...snap.laws,
        // Each player's vote stays private to viewers.
        vote: snap.laws.vote && {
          ...snap.laws.vote,
          deadline: shift(snap.laws.vote.deadline)!,
          votes: {},
        },
      },
    };
    const view: SpectateView = {
      id: m.id,
      mode: m.mode,
      white: opponent(loaded.white),
      black: opponent(loaded.black),
      timeControl: m.timeControl,
      delaySec: ctx.settings().spectatorDelaySec,
      serverNow: now,
      status: rebuilt.cancelled ? 'cancelled' : snap.status === 'over' ? 'finished' : 'active',
      viewers: spectators.count(m.id),
      game,
    };
    if (m.status !== 'active' && cutoff > (m.endedAt?.getTime() ?? 0)) cache.delete(m.id);
    return view;
  });

  app.delete('/spectate', async (req, reply) => {
    const me = await ctx.requireUser(req);
    spectators.leave(me.id);
    return reply.status(204).send();
  });

  return spectators;
}
