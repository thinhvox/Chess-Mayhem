import { randomInt } from 'node:crypto';
import { eq } from 'drizzle-orm';
import type { FastifyInstance } from 'fastify';
import { z } from 'zod';
import { ENGINE_VERSION } from '@chess/engine';
import {
  REMATCH_TTL_MS,
  rematchBodySchema,
  type AvatarId,
  type RematchResult,
  type SocialUser,
} from '@chess/shared';
import { checkAiMatchLimit } from '../ai/routes.js';
import type { AppContext } from '../context.js';
import { matches, users } from '../db/schema.js';
import { HttpError } from '../http/errors.js';
import { BOT_IDS } from '../match/bots.js';
import { newLawConfig } from '../match/manager.js';
import { blockedBetween } from '../social/graph.js';

interface Offer {
  /** Who asked first. */
  readonly by: string;
  readonly at: number;
  /** Set as soon as both agreed: every later call gets the same match. */
  match: Promise<string> | null;
}

/**
 * Playing the same opponent again with the colours swapped and the same clock, laws and privacy.
 * Two people must both ask; a computer always agrees. Offers live in memory: after a restart of
 * the server the players simply ask again.
 */
export function registerRematchRoutes(app: FastifyInstance, ctx: AppContext): void {
  const { db } = ctx.database;
  const limit = { config: { rateLimit: ctx.limits.rooms } };
  const offers = new Map<string, Offer>();
  const bots: readonly string[] = Object.values(BOT_IDS);

  const create = async (old: typeof matches.$inferSelect): Promise<string> => {
    const [match] = await db
      .insert(matches)
      .values({
        mode: old.mode,
        whiteId: old.blackId,
        blackId: old.whiteId,
        timeControl: old.timeControl,
        engineVersion: ENGINE_VERSION,
        lawConfig: old.lawConfig ? newLawConfig(ctx.settings().disabledLaws) : null,
        // Secret until the match ends (D-014).
        rngSeed: randomInt(0, 2 ** 32),
        privacy: old.privacy,
        createdAt: new Date(ctx.now()),
      })
      .returning({ id: matches.id });
    // Start the match's timers now (first-move limit, D-018).
    await ctx.matches.get(match!.id);
    return match!.id;
  };

  app.post('/matches/:id/rematch', limit, async (req): Promise<RematchResult> => {
    const user = await ctx.requireUser(req);
    const params = z.object({ id: z.uuid() }).safeParse(req.params);
    if (!params.success) throw new HttpError(404, 'MATCH_NOT_FOUND');
    const { accept } = rematchBodySchema.parse(req.body);
    const id = params.data.id;
    const [old] = await db.select().from(matches).where(eq(matches.id, id));
    if (!old) throw new HttpError(404, 'MATCH_NOT_FOUND');
    if (old.whiteId !== user.id && old.blackId !== user.id) {
      throw new HttpError(403, 'NOT_A_PLAYER');
    }
    if (old.status === 'active') throw new HttpError(409, 'MATCH_NOT_FINISHED');
    const opponent = old.whiteId === user.id ? old.blackId : old.whiteId;
    const isBot = bots.includes(opponent);

    const now = ctx.now();
    for (const [key, o] of offers) if (now - o.at > REMATCH_TTL_MS) offers.delete(key);
    const offer = offers.get(id);

    if (!accept) {
      if (offer && !offer.match) {
        offers.delete(id);
        if (offer.by !== user.id) ctx.notify(offer.by, { type: 'rematch_declined', matchId: id });
      }
      return { status: 'declined' };
    }
    if (offer?.match) return { status: 'started', matchId: await offer.match };

    ctx.checkCanStartMatch();
    if (isBot) await checkAiMatchLimit(ctx, user.id);
    // A block looks the same as being away (E-05: the blocked player must not learn of it).
    else if (!ctx.isOnline(opponent) || (await blockedBetween(db, user.id, opponent))) {
      throw new HttpError(409, 'OPPONENT_OFFLINE');
    }

    // No awaits from here to the write below: two calls at once cannot both create a match.
    const latest = offers.get(id);
    if (latest?.match) return { status: 'started', matchId: await latest.match };
    if (!isBot && (!latest || latest.by === user.id)) {
      if (!latest) {
        offers.set(id, { by: user.id, at: now, match: null });
        const [me] = await db
          .select({ username: users.username, avatar: users.avatar })
          .from(users)
          .where(eq(users.id, user.id));
        const from: SocialUser = { username: me!.username, avatar: me!.avatar as AvatarId };
        ctx.notify(opponent, { type: 'rematch_offer', from, matchId: id });
      }
      return { status: 'offered' };
    }
    const agreed: Offer = latest ?? { by: user.id, at: now, match: null };
    const first = agreed.match === null;
    agreed.match ??= create(old).catch((err: unknown) => {
      offers.delete(id);
      throw err;
    });
    offers.set(id, agreed);
    const matchId = await agreed.match;
    if (first) {
      for (const p of isBot ? [user.id] : [user.id, opponent]) {
        ctx.notify(p, { type: 'rematch_started', matchId, previousId: id });
      }
    }
    return { status: 'started', matchId };
  });
}
