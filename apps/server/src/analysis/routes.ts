import { and, eq } from 'drizzle-orm';
import type { FastifyInstance, FastifyRequest } from 'fastify';
import { ENGINE_VERSION, type AnalysisLevel, type GameAnalysis } from '@chess/engine';
import { requestAnalysisBodySchema, type AnalysisView } from '@chess/shared';
import { z } from 'zod';
import type { AppContext, SessionUser } from '../context.js';
import { analyses, matches, users } from '../db/schema.js';
import { HttpError } from '../http/errors.js';

type MatchRow = typeof matches.$inferSelect;
type AnalysisRow = typeof analyses.$inferSelect;

const matchParam = z.object({ id: z.uuid() });
const levelParam = z.object({ id: z.uuid(), level: z.enum(['advanced', 'deep']) });

/** Post-match analysis, for the two players only (PLAN-M7 F-11). */
export function registerAnalysisRoutes(app: FastifyInstance, ctx: AppContext): void {
  const db = ctx.database.db;

  /** A finished match of mine; 404 for anyone else (nothing to reveal). */
  const myMatch = async (me: SessionUser, id: string): Promise<MatchRow> => {
    const [m] = await db.select().from(matches).where(eq(matches.id, id));
    if (!m || (m.whiteId !== me.id && m.blackId !== me.id)) {
      throw new HttpError(404, 'MATCH_NOT_FOUND');
    }
    return m;
  };

  const view = async (r: AnalysisRow): Promise<AnalysisView> => {
    let requestedBy: string | null = null;
    if (r.requestedBy) {
      const [u] = await db
        .select({ username: users.username })
        .from(users)
        .where(eq(users.id, r.requestedBy));
      requestedBy = u?.username ?? null;
    }
    return {
      level: r.level,
      status: r.status,
      progress: r.status === 'running' ? ctx.analysis.progress(r.id) : null,
      result: (r.result as GameAnalysis | null) ?? null,
      requestedBy,
      createdAt: r.createdAt.toISOString(),
      finishedAt: r.finishedAt?.toISOString() ?? null,
    };
  };

  app.get('/matches/:id/analysis', async (req) => {
    const me = await ctx.requireUser(req);
    const parsed = matchParam.safeParse(req.params);
    if (!parsed.success) throw new HttpError(404, 'MATCH_NOT_FOUND');
    const m = await myMatch(me, parsed.data.id);
    const rows = await db.select().from(analyses).where(eq(analyses.matchId, m.id));
    const order: AnalysisLevel[] = ['basic', 'advanced', 'deep'];
    rows.sort((a, b) => order.indexOf(a.level) - order.indexOf(b.level));
    return { analyses: await Promise.all(rows.map(view)) };
  });

  // A new request replaces the previous result of that level (only the latest is kept).
  app.post('/matches/:id/analysis', async (req, reply) => {
    const me = await ctx.requireUser(req);
    const parsed = matchParam.safeParse(req.params);
    if (!parsed.success) throw new HttpError(404, 'MATCH_NOT_FOUND');
    const { level } = requestAnalysisBodySchema.parse(req.body);
    const m = await myMatch(me, parsed.data.id);
    if (m.status !== 'finished') throw new HttpError(409, 'MATCH_NOT_FINISHED');
    const row = await db.transaction(async (tx) => {
      const [old] = await tx
        .select()
        .from(analyses)
        .where(and(eq(analyses.matchId, m.id), eq(analyses.level, level)))
        .for('update');
      if (old && (old.status === 'queued' || old.status === 'running')) {
        throw new HttpError(409, 'ANALYSIS_BUSY');
      }
      const values = {
        requestedBy: me.id,
        status: 'queued' as const,
        result: null,
        engineVersion: ENGINE_VERSION,
        createdAt: new Date(ctx.now()),
        finishedAt: null,
      };
      const [r] = old
        ? await tx.update(analyses).set(values).where(eq(analyses.id, old.id)).returning()
        : await tx
            .insert(analyses)
            .values({ ...values, matchId: m.id, level })
            .returning();
      return r!;
    });
    ctx.analysis.add(row.id);
    return reply.status(202).send({ analysis: await view(row) });
  });

  /** My request of this level (Basic belongs to nobody and is neither cancelled nor deleted). */
  const mine = async (req: FastifyRequest): Promise<AnalysisRow> => {
    const me = await ctx.requireUser(req);
    const parsed = levelParam.safeParse(req.params);
    if (!parsed.success) throw new HttpError(404, 'NOT_FOUND');
    const m = await myMatch(me, parsed.data.id);
    const [r] = await db
      .select()
      .from(analyses)
      .where(and(eq(analyses.matchId, m.id), eq(analyses.level, parsed.data.level)));
    if (!r || r.requestedBy !== me.id) throw new HttpError(404, 'NOT_FOUND');
    return r;
  };

  app.post('/matches/:id/analysis/:level/cancel', async (req) => {
    const r = await mine(req);
    if (r.status !== 'queued' && r.status !== 'running') throw new HttpError(404, 'NOT_FOUND');
    ctx.analysis.cancel(r.id);
    const [u] = await db
      .update(analyses)
      .set({ status: 'cancelled', finishedAt: new Date(ctx.now()) })
      .where(eq(analyses.id, r.id))
      .returning();
    return { analysis: await view(u!) };
  });

  app.delete('/matches/:id/analysis/:level', async (req, reply) => {
    const r = await mine(req);
    ctx.analysis.cancel(r.id);
    await db.delete(analyses).where(eq(analyses.id, r.id));
    return reply.status(204).send();
  });
}
