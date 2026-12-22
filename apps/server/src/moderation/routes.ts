import { and, count, desc, eq, inArray, isNull, or, sql } from 'drizzle-orm';
import type { FastifyInstance, FastifyRequest } from 'fastify';
import {
  APPEAL_WINDOW_DAYS,
  appealBodySchema,
  appealDeadlineBodySchema,
  decideAppealBodySchema,
  liftSanctionBodySchema,
  reportBodySchema,
  resolveReportBodySchema,
  sanctionBodySchema,
  type AppealView,
  type FlaggedUser,
  type ModPermission,
  type ReportReason,
  type ReportView,
  type SanctionType,
  type SanctionView,
} from '@chess/shared';
import { z } from 'zod';
import { audit } from '../admin/audit.js';
import type { AppContext, SessionUser } from '../context.js';
import {
  appeals,
  matches,
  messages,
  moderatorPermissions,
  reports,
  sanctions,
  users,
} from '../db/schema.js';
import { HttpError } from '../http/errors.js';
import { LOCKING, inForce, type SanctionRow } from './sanctions.js';

type UserRow = typeof users.$inferSelect;
type ReportRow = typeof reports.$inferSelect;
type AppealRow = typeof appeals.$inferSelect;

const idParam = z.object({ id: z.uuid() });
const usernameParam = z.object({ username: z.string().min(1).max(64) });
const statusQuery = z.object({
  status: z.enum(['open', 'resolved', 'dismissed', 'accepted', 'rejected']).default('open'),
});
const LIST_LIMIT = 100;
const DAY_MS = 24 * 60 * 60 * 1000;
const HOUR_MS = 60 * 60 * 1000;

/** Who may give or lift each sanction (PLAN-M7 F-01, F-04); null = Admins only. */
const PERMISSION_FOR: Record<SanctionType, ModPermission | null> = {
  warning: 'chat',
  chat_mute: 'chat',
  suspension: 'restrict',
  ban: null,
};

const uniqueViolation = (err: unknown): boolean =>
  (err as { code?: string }).code === '23505' ||
  (err as { cause?: { code?: string } }).cause?.code === '23505';

/** Reports, sanctions, appeals (PLAN-M7 F-03, F-04, F-05). */
export function registerModerationRoutes(app: FastifyInstance, ctx: AppContext): void {
  const db = ctx.database.db;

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

  const namesOf = async (ids: (string | null)[]): Promise<Map<string, string>> => {
    const list = [...new Set(ids.filter((x): x is string => x !== null))];
    if (list.length === 0) return new Map();
    const rows = await db
      .select({ id: users.id, username: users.username })
      .from(users)
      .where(inArray(users.id, list));
    return new Map(rows.map((r) => [r.id, r.username]));
  };

  const appealView = (a: AppealRow, username: string): AppealView => ({
    id: a.id,
    sanctionId: a.sanctionId,
    username,
    text: a.text,
    status: a.status,
    createdAt: a.createdAt.toISOString(),
    decision: a.decision,
  });

  const sanctionViews = async (rows: SanctionRow[]): Promise<SanctionView[]> => {
    if (rows.length === 0) return [];
    const names = await namesOf(rows.map((s) => s.userId));
    const appealRows = await db
      .select()
      .from(appeals)
      .where(
        inArray(
          appeals.sanctionId,
          rows.map((s) => s.id),
        ),
      );
    const now = ctx.now();
    return rows.map((s) => {
      const a = appealRows.find((x) => x.sanctionId === s.id);
      const username = names.get(s.userId) ?? '';
      return {
        id: s.id,
        username,
        type: s.type,
        reason: s.reason,
        createdAt: s.createdAt.toISOString(),
        endsAt: s.endsAt?.toISOString() ?? null,
        liftedAt: s.liftedAt?.toISOString() ?? null,
        active: inForce(s, now),
        appealDeadline: s.appealDeadline.toISOString(),
        appeal: a ? appealView(a, username) : null,
      };
    });
  };

  const reportViews = async (rows: ReportRow[]): Promise<ReportView[]> => {
    const names = await namesOf(rows.flatMap((r) => [r.reporterId, r.targetId]));
    return rows.map((r) => ({
      id: r.id,
      reporter: names.get(r.reporterId) ?? '',
      target: names.get(r.targetId) ?? '',
      reason: r.reason as ReportReason,
      note: r.note,
      matchId: r.matchId,
      status: r.status,
      createdAt: r.createdAt.toISOString(),
      resolution: r.resolution,
    }));
  };

  /** Admins and every Moderator holding `permission`. */
  const staffWith = async (permission: ModPermission): Promise<string[]> => {
    const admins = await db
      .select({ id: users.id })
      .from(users)
      .where(and(eq(users.role, 'admin'), eq(users.status, 'active')));
    const mods = await db
      .select({ id: users.id })
      .from(users)
      .innerJoin(moderatorPermissions, eq(moderatorPermissions.userId, users.id))
      .where(
        and(
          eq(users.role, 'moderator'),
          eq(users.status, 'active'),
          eq(moderatorPermissions.permission, permission),
        ),
      );
    return [...new Set([...admins, ...mods].map((r) => r.id))];
  };

  const openReportsAbout = async (targetId: string): Promise<number> => {
    const [row] = await db
      .select({ n: count() })
      .from(reports)
      .where(and(eq(reports.targetId, targetId), eq(reports.status, 'open')));
    return row?.n ?? 0;
  };

  const requireAdmin = async (req: FastifyRequest): Promise<SessionUser> => {
    const me = await ctx.requireStaff(req);
    if (me.role !== 'admin') throw new HttpError(403, 'FORBIDDEN');
    return me;
  };

  /** Staff holding at least one of the permissions. */
  const requireAnyStaff = async (
    req: FastifyRequest,
    permissions: readonly ModPermission[],
  ): Promise<SessionUser> => {
    for (const p of permissions) {
      try {
        return await ctx.requireStaff(req, p);
      } catch (err) {
        if (!(err instanceof HttpError) || err.code !== 'FORBIDDEN') throw err;
      }
    }
    throw new HttpError(403, 'FORBIDDEN');
  };

  const requireFor = async (req: FastifyRequest, type: SanctionType): Promise<SessionUser> => {
    const permission = PERMISSION_FOR[type];
    return permission ? ctx.requireStaff(req, permission) : requireAdmin(req);
  };

  // ---------- Players ----------

  // F-03: no automatic punishment; reaching the threshold only alerts the staff.
  app.post('/reports', async (req, reply) => {
    const me = await ctx.requireUser(req);
    const body = reportBodySchema.parse(req.body);
    const target = await findPerson(body.username);
    if (!target || target.id === me.id) throw new HttpError(404, 'NOT_FOUND');
    if (body.matchId) {
      const [m] = await db.select().from(matches).where(eq(matches.id, body.matchId));
      const players = m ? [m.whiteId, m.blackId] : [];
      if (!players.includes(me.id) || !players.includes(target.id)) {
        throw new HttpError(404, 'MATCH_NOT_FOUND');
      }
    }
    try {
      await db.insert(reports).values({
        reporterId: me.id,
        targetId: target.id,
        matchId: body.matchId ?? null,
        reason: body.reason,
        note: body.note?.trim() || null,
        createdAt: new Date(ctx.now()),
      });
    } catch (err) {
      if (uniqueViolation(err)) throw new HttpError(409, 'REPORT_EXISTS');
      throw err;
    }
    const open = await openReportsAbout(target.id);
    if (open === ctx.settings().reportThreshold) {
      for (const id of await staffWith('reports')) {
        ctx.notify(id, { type: 'staff_alert', username: target.username, openReports: open });
      }
    }
    return reply.status(201).send({ ok: true });
  });

  // F-04: the notice a restricted account still sees (with past warnings and appeals).
  app.get('/me/restrictions', async (req) => {
    const me = await ctx.requireUser(req, { allowRestricted: true });
    const rows = await db
      .select()
      .from(sanctions)
      .where(eq(sanctions.userId, me.id))
      .orderBy(desc(sanctions.createdAt));
    return { sanctions: await sanctionViews(rows) };
  });

  // F-05: one appeal per sanction, before its deadline.
  app.post('/appeals', async (req, reply) => {
    const me = await ctx.requireUser(req, { allowRestricted: true });
    const body = appealBodySchema.parse(req.body);
    const [s] = await db.select().from(sanctions).where(eq(sanctions.id, body.sanctionId));
    if (!s || s.userId !== me.id) throw new HttpError(404, 'NOT_FOUND');
    if (s.liftedAt !== null || s.appealDeadline.getTime() < ctx.now()) {
      throw new HttpError(409, 'APPEAL_CLOSED');
    }
    try {
      const [a] = await db
        .insert(appeals)
        .values({
          sanctionId: s.id,
          userId: me.id,
          text: body.text.trim(),
          createdAt: new Date(ctx.now()),
        })
        .returning();
      return reply.status(201).send({ appeal: appealView(a!, me.username) });
    } catch (err) {
      if (uniqueViolation(err)) throw new HttpError(409, 'APPEAL_EXISTS');
      throw err;
    }
  });

  // ---------- Staff: reports ----------

  app.get('/admin/reports', async (req) => {
    await ctx.requireStaff(req, 'reports');
    const { status } = statusQuery.parse(req.query);
    if (status !== 'open' && status !== 'resolved' && status !== 'dismissed') {
      throw new HttpError(400, 'VALIDATION_FAILED');
    }
    const rows = await db
      .select()
      .from(reports)
      .where(eq(reports.status, status))
      .orderBy(desc(reports.createdAt))
      .limit(LIST_LIMIT);
    return { reports: await reportViews(rows) };
  });

  // F-03: players with at least `reportThreshold` open reports ("needs review").
  app.get('/admin/reports/flagged', async (req) => {
    await ctx.requireStaff(req, 'reports');
    const n = count();
    const rows = await db
      .select({ username: users.username, openReports: n })
      .from(reports)
      .innerJoin(users, eq(users.id, reports.targetId))
      .where(eq(reports.status, 'open'))
      .groupBy(users.username)
      .having(sql`count(*) >= ${ctx.settings().reportThreshold}`)
      .orderBy(desc(n), users.username);
    const flagged: FlaggedUser[] = rows;
    return { flagged };
  });

  const openReport = async (req: FastifyRequest): Promise<ReportRow> => {
    const parsed = idParam.safeParse(req.params);
    if (!parsed.success) throw new HttpError(404, 'NOT_FOUND');
    const [r] = await db.select().from(reports).where(eq(reports.id, parsed.data.id));
    if (!r) throw new HttpError(404, 'NOT_FOUND');
    return r;
  };

  app.post('/admin/reports/:id/resolve', async (req) => {
    const me = await ctx.requireStaff(req, 'reports');
    const r = await openReport(req);
    const body = resolveReportBodySchema.parse(req.body);
    if (r.status !== 'open') throw new HttpError(404, 'NOT_FOUND');
    const [updated] = await db.transaction(async (tx) => {
      const rows = await tx
        .update(reports)
        .set({
          status: body.status,
          resolvedBy: me.id,
          resolvedAt: new Date(ctx.now()),
          resolution: body.note?.trim() || null,
        })
        .where(and(eq(reports.id, r.id), eq(reports.status, 'open')))
        .returning();
      if (rows.length === 0) throw new HttpError(404, 'NOT_FOUND');
      await audit(tx, {
        actorId: me.id,
        action: 'report_' + body.status,
        targetId: r.targetId,
        payload: { reportId: r.id },
        at: ctx.now(),
      });
      return rows;
    });
    const [view] = await reportViews([updated!]);
    return { report: view };
  });

  // Evidence: messages between the reporter and the reported player (staff see removed and
  // recalled text). Reading them is audited.
  app.get('/admin/reports/:id/messages', async (req) => {
    const me = await ctx.requireStaff(req, 'reports');
    const r = await openReport(req);
    const between = or(
      and(eq(messages.senderId, r.reporterId), eq(messages.recipientId, r.targetId)),
      and(eq(messages.senderId, r.targetId), eq(messages.recipientId, r.reporterId)),
    );
    const rows = await db
      .select()
      .from(messages)
      .where(r.matchId ? and(between, eq(messages.matchId, r.matchId)) : between)
      .orderBy(desc(messages.createdAt))
      .limit(LIST_LIMIT);
    await audit(db, {
      actorId: me.id,
      action: 'messages_viewed',
      targetId: r.targetId,
      payload: { reportId: r.id, count: rows.length },
      at: ctx.now(),
    });
    const names = await namesOf([r.reporterId, r.targetId]);
    return {
      messages: rows.reverse().map((m) => ({
        id: m.id,
        from: names.get(m.senderId) ?? '',
        matchId: m.matchId,
        text: m.body,
        createdAt: m.createdAt.toISOString(),
        recalled: m.recalledAt !== null,
        removed: m.removedAt !== null,
      })),
    };
  });

  // ---------- Staff: sanctions ----------

  app.post('/admin/sanctions', async (req, reply) => {
    const body = sanctionBodySchema.parse(req.body);
    const me = await requireFor(req, body.type);
    const timed = body.type === 'chat_mute' || body.type === 'suspension';
    if (timed !== (body.hours !== undefined)) throw new HttpError(400, 'VALIDATION_FAILED');
    const target = await findPerson(body.username);
    if (!target || target.id === me.id) throw new HttpError(404, 'NOT_FOUND');
    // Staff are never sanctioned by their equals; only an Admin may sanction a Moderator.
    if (target.role === 'admin' || (target.role === 'moderator' && me.role !== 'admin')) {
      throw new HttpError(403, 'FORBIDDEN');
    }
    const now = ctx.now();
    const row = await db.transaction(async (tx) => {
      const [s] = await tx
        .insert(sanctions)
        .values({
          userId: target.id,
          type: body.type,
          reason: body.reason.trim(),
          createdBy: me.id,
          createdAt: new Date(now),
          endsAt: body.hours !== undefined ? new Date(now + body.hours * HOUR_MS) : null,
          appealDeadline: new Date(now + APPEAL_WINDOW_DAYS * DAY_MS),
        })
        .returning();
      await audit(tx, {
        actorId: me.id,
        action: 'sanction_given',
        targetId: target.id,
        payload: { sanctionId: s!.id, type: body.type, hours: body.hours ?? null },
        at: now,
      });
      return s!;
    });
    ctx.notify(target.id, { type: 'sanction', sanction: body.type });
    if (LOCKING.includes(body.type)) ctx.disconnectUser(target.id);
    const [view] = await sanctionViews([row]);
    return reply.status(201).send({ sanction: view });
  });

  const findSanction = async (req: FastifyRequest): Promise<SanctionRow> => {
    const parsed = idParam.safeParse(req.params);
    if (!parsed.success) throw new HttpError(404, 'NOT_FOUND');
    const [s] = await db.select().from(sanctions).where(eq(sanctions.id, parsed.data.id));
    if (!s) throw new HttpError(404, 'NOT_FOUND');
    return s;
  };

  const lift = async (s: SanctionRow, actorId: string, reason: string, action: string) =>
    db.transaction(async (tx) => {
      const [u] = await tx
        .update(sanctions)
        .set({ liftedAt: new Date(ctx.now()), liftedBy: actorId, liftReason: reason || null })
        .where(and(eq(sanctions.id, s.id), isNull(sanctions.liftedAt)))
        .returning();
      if (!u) throw new HttpError(404, 'NOT_FOUND');
      await audit(tx, {
        actorId,
        action,
        targetId: s.userId,
        payload: { sanctionId: s.id, type: s.type },
        at: ctx.now(),
      });
      return u;
    });

  app.post('/admin/sanctions/:id/lift', async (req) => {
    await ctx.requireUser(req);
    const s = await findSanction(req);
    const me = await requireFor(req, s.type);
    const body = liftSanctionBodySchema.parse(req.body);
    const lifted = await lift(s, me.id, body.reason.trim(), 'sanction_lifted');
    const [view] = await sanctionViews([lifted]);
    return { sanction: view };
  });

  // F-05: the Admin may give more time to appeal.
  app.patch('/admin/sanctions/:id/appeal-deadline', async (req) => {
    const me = await requireAdmin(req);
    const s = await findSanction(req);
    const body = appealDeadlineBodySchema.parse(req.body);
    const deadline = new Date(body.deadline);
    const [u] = await db.transaction(async (tx) => {
      const rows = await tx
        .update(sanctions)
        .set({ appealDeadline: deadline })
        .where(eq(sanctions.id, s.id))
        .returning();
      await audit(tx, {
        actorId: me.id,
        action: 'appeal_deadline_changed',
        targetId: s.userId,
        payload: { sanctionId: s.id, deadline: deadline.toISOString() },
        at: ctx.now(),
      });
      return rows;
    });
    const [view] = await sanctionViews([u!]);
    return { sanction: view };
  });

  app.get('/admin/users/:username/sanctions', async (req) => {
    await requireAnyStaff(req, ['chat', 'restrict', 'reports']);
    const parsed = usernameParam.safeParse(req.params);
    if (!parsed.success) throw new HttpError(404, 'NOT_FOUND');
    const target = await findPerson(parsed.data.username);
    if (!target) throw new HttpError(404, 'NOT_FOUND');
    const rows = await db
      .select()
      .from(sanctions)
      .where(eq(sanctions.userId, target.id))
      .orderBy(desc(sanctions.createdAt));
    return { sanctions: await sanctionViews(rows) };
  });

  // ---------- Admin: appeals ----------

  app.get('/admin/appeals', async (req) => {
    await requireAdmin(req);
    const { status } = statusQuery.parse(req.query);
    if (status !== 'open' && status !== 'accepted' && status !== 'rejected') {
      throw new HttpError(400, 'VALIDATION_FAILED');
    }
    const rows = await db
      .select()
      .from(appeals)
      .where(eq(appeals.status, status))
      .orderBy(desc(appeals.createdAt))
      .limit(LIST_LIMIT);
    const names = await namesOf(rows.map((a) => a.userId));
    return { appeals: rows.map((a) => appealView(a, names.get(a.userId) ?? '')) };
  });

  // F-05: only an Admin decides; accepting lifts the sanction.
  app.post('/admin/appeals/:id/decide', async (req) => {
    const me = await requireAdmin(req);
    const parsed = idParam.safeParse(req.params);
    if (!parsed.success) throw new HttpError(404, 'NOT_FOUND');
    const body = decideAppealBodySchema.parse(req.body);
    const [a] = await db.select().from(appeals).where(eq(appeals.id, parsed.data.id));
    if (!a || a.status !== 'open') throw new HttpError(404, 'NOT_FOUND');
    const note = body.note?.trim() || null;
    const [updated] = await db
      .update(appeals)
      .set({
        status: body.accept ? 'accepted' : 'rejected',
        decidedBy: me.id,
        decidedAt: new Date(ctx.now()),
        decision: note,
      })
      .where(and(eq(appeals.id, a.id), eq(appeals.status, 'open')))
      .returning();
    if (!updated) throw new HttpError(404, 'NOT_FOUND');
    const [s] = await db.select().from(sanctions).where(eq(sanctions.id, a.sanctionId));
    if (body.accept && s && s.liftedAt === null) {
      await lift(s, me.id, note ?? 'appeal', 'appeal_accepted');
    } else {
      await audit(db, {
        actorId: me.id,
        action: body.accept ? 'appeal_accepted' : 'appeal_rejected',
        targetId: a.userId,
        payload: { appealId: a.id, sanctionId: a.sanctionId },
        at: ctx.now(),
      });
    }
    const names = await namesOf([a.userId]);
    return { appeal: appealView(updated, names.get(a.userId) ?? '') };
  });
}
