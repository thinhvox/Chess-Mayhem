import { randomInt } from 'node:crypto';
import { and, count, eq, inArray, or } from 'drizzle-orm';
import type { FastifyInstance } from 'fastify';
import { ENGINE_VERSION } from '@chess/engine';
import { MAX_ACTIVE_AI_MATCHES, createAiMatchBodySchema } from '@chess/shared';
import type { AppContext } from '../context.js';
import { matches } from '../db/schema.js';
import { HttpError } from '../http/errors.js';
import { newLawConfig } from '../match/manager.js';
import { BOT_IDS } from '../match/bots.js';

/** Matches against the computer (PLAN-M4 A-05): created and started at once, no waiting room. */
export function registerAiRoutes(app: FastifyInstance, ctx: AppContext): void {
  const db = ctx.database.db;
  const limit = { config: { rateLimit: ctx.limits.rooms } };

  app.post('/ai-matches', limit, async (req, reply) => {
    const user = await ctx.requireUser(req);
    ctx.checkCanStartMatch();
    const body = createAiMatchBodySchema.parse(req.body);
    const now = ctx.now();
    const botId = BOT_IDS[body.level];
    await checkAiMatchLimit(ctx, user.id);
    const userWhite =
      body.colorPref === 'white' ? true : body.colorPref === 'black' ? false : randomInt(2) === 0;
    const [match] = await db
      .insert(matches)
      .values({
        mode: 'ai',
        whiteId: userWhite ? user.id : botId,
        blackId: userWhite ? botId : user.id,
        timeControl: body.timeControl,
        engineVersion: ENGINE_VERSION,
        lawConfig: body.laws ? newLawConfig(ctx.settings().disabledLaws) : null,
        rngSeed: randomInt(0, 2 ** 32),
        privacy: 'public',
        createdAt: new Date(now),
      })
      .returning({ id: matches.id });
    // Starts the timers, and the computer's first move if it plays White.
    await ctx.matches.get(match!.id);
    return reply.status(201).send({ matchId: match!.id });
  });
}

/** 409 TOO_MANY_MATCHES when the player already has the most unfinished matches allowed. */
export async function checkAiMatchLimit(ctx: AppContext, userId: string): Promise<void> {
  const botIds = Object.values(BOT_IDS);
  const [active] = await ctx.database.db
    .select({ n: count() })
    .from(matches)
    .where(
      and(
        eq(matches.status, 'active'),
        eq(matches.mode, 'ai'),
        or(
          and(eq(matches.whiteId, userId), inArray(matches.blackId, botIds)),
          and(eq(matches.blackId, userId), inArray(matches.whiteId, botIds)),
        ),
      ),
    );
  if (active!.n >= MAX_ACTIVE_AI_MATCHES) {
    throw new HttpError(409, 'TOO_MANY_MATCHES', { max: MAX_ACTIVE_AI_MATCHES });
  }
}
