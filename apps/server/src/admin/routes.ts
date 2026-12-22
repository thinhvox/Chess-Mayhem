import { and, desc, eq, inArray, isNull, sql } from 'drizzle-orm';
import type { FastifyInstance } from 'fastify';
import { ENGINE_VERSION, LAW_CATALOG } from '@chess/engine';
import {
  AUDIT_PAGE_SIZE,
  changelogBodySchema,
  lawTogglePatchSchema,
  staffPatchSchema,
  systemConfigPatchSchema,
  type AdminUserView,
  type AuditEntry,
  type ChangelogEntry,
  type ModPermission,
  type StaffView,
  type StatusView,
} from '@chess/shared';
import { z } from 'zod';
import type { AppContext } from '../context.js';
import { auditLog, changelog, moderatorPermissions, users } from '../db/schema.js';
import { HttpError } from '../http/errors.js';
import { audit } from './audit.js';

/** Version of the application (the server package). */
export const APP_VERSION = '0.7.0';
const MIN_ENABLED_LAWS = 4;

const idParam = z.object({ id: z.uuid() });
const lawParam = z.object({ id: z.string().regex(/^L-\d{3}$/) });
const usernameParam = z.object({ username: z.string().min(1).max(64) });
const pageQuery = z.object({ page: z.coerce.number().int().min(1).max(10_000).default(1) });
const searchQuery = z.object({ q: z.string().max(64).default('') });

type ChangelogRow = typeof changelog.$inferSelect;
const entryView = (r: ChangelogRow): ChangelogEntry => ({
  id: r.id,
  version: r.version,
  title: { vi: r.titleVi, en: r.titleEn },
  body: { vi: r.bodyVi, en: r.bodyEn },
  createdAt: r.createdAt.toISOString(),
  updatedAt: r.updatedAt.toISOString(),
});

/** Admin settings, maintenance, laws, changelog, staff and audit log (PLAN-M7 M7.1). */
export function registerAdminRoutes(app: FastifyInstance, ctx: AppContext): void {
  const db = ctx.database.db;

  // Public: maintenance notice and versions (shown to everyone, logged in or not).
  app.get('/status', async () => {
    const body: StatusView = {
      maintenance: ctx.settings().maintenance,
      engineVersion: ENGINE_VERSION,
      appVersion: APP_VERSION,
    };
    return body;
  });

  app.get('/changelog', async () => {
    const rows = await db.select().from(changelog).orderBy(desc(changelog.createdAt));
    return { entries: rows.map(entryView) };
  });

  app.get('/admin/settings', async (req) => {
    await ctx.requireStaff(req);
    return { settings: ctx.settings() };
  });

  app.patch('/admin/settings', async (req) => {
    const me = await ctx.requireStaff(req);
    const patch = systemConfigPatchSchema.parse(req.body);
    return { settings: await ctx.updateSettings(me.id, patch) };
  });

  app.get('/admin/laws', async (req) => {
    await ctx.requireStaff(req);
    const disabled = new Set(ctx.settings().disabledLaws);
    return {
      laws: LAW_CATALOG.map((l) => ({ id: l.id, rarity: l.rarity, enabled: !disabled.has(l.id) })),
    };
  });

  // F-08: only new matches are affected (their catalog is pinned when they are created).
  app.patch('/admin/laws/:id', async (req) => {
    const me = await ctx.requireStaff(req);
    const parsed = lawParam.safeParse(req.params);
    if (!parsed.success || !LAW_CATALOG.some((l) => l.id === parsed.data.id)) {
      throw new HttpError(404, 'NOT_FOUND');
    }
    const { enabled } = lawTogglePatchSchema.parse(req.body);
    const id = parsed.data.id;
    const disabled = new Set(ctx.settings().disabledLaws);
    if (enabled) disabled.delete(id);
    else disabled.add(id);
    if (LAW_CATALOG.length - disabled.size < MIN_ENABLED_LAWS) {
      throw new HttpError(409, 'TOO_FEW_LAWS');
    }
    const next = await ctx.updateSettings(me.id, { disabledLaws: [...disabled].sort() });
    return { law: { id, enabled: !next.disabledLaws.includes(id) } };
  });

  app.post('/admin/changelog', async (req, reply) => {
    const me = await ctx.requireStaff(req);
    const body = changelogBodySchema.parse(req.body);
    const now = new Date(ctx.now());
    const [row] = await db
      .insert(changelog)
      .values({
        version: body.version,
        titleVi: body.title.vi,
        titleEn: body.title.en,
        bodyVi: body.body.vi,
        bodyEn: body.body.en,
        createdAt: now,
        updatedAt: now,
      })
      .returning();
    await audit(db, {
      actorId: me.id,
      action: 'changelog_created',
      payload: { id: row!.id, version: body.version },
      at: ctx.now(),
    });
    return reply.status(201).send({ entry: entryView(row!) });
  });

  app.patch('/admin/changelog/:id', async (req) => {
    const me = await ctx.requireStaff(req);
    const parsed = idParam.safeParse(req.params);
    if (!parsed.success) throw new HttpError(404, 'NOT_FOUND');
    const body = changelogBodySchema.parse(req.body);
    const [row] = await db
      .update(changelog)
      .set({
        version: body.version,
        titleVi: body.title.vi,
        titleEn: body.title.en,
        bodyVi: body.body.vi,
        bodyEn: body.body.en,
        updatedAt: new Date(ctx.now()),
      })
      .where(eq(changelog.id, parsed.data.id))
      .returning();
    if (!row) throw new HttpError(404, 'NOT_FOUND');
    await audit(db, {
      actorId: me.id,
      action: 'changelog_updated',
      payload: { id: row.id, version: body.version },
      at: ctx.now(),
    });
    return { entry: entryView(row) };
  });

  app.delete('/admin/changelog/:id', async (req, reply) => {
    const me = await ctx.requireStaff(req);
    const parsed = idParam.safeParse(req.params);
    if (!parsed.success) throw new HttpError(404, 'NOT_FOUND');
    const gone = await db.delete(changelog).where(eq(changelog.id, parsed.data.id)).returning();
    if (gone.length === 0) throw new HttpError(404, 'NOT_FOUND');
    await audit(db, {
      actorId: me.id,
      action: 'changelog_deleted',
      payload: { id: parsed.data.id, version: gone[0]!.version },
      at: ctx.now(),
    });
    return reply.status(204).send();
  });

  // Users, for staff (Moderators with any permission may look people up).
  app.get('/admin/users', async (req) => {
    await ctx.requireStaff(req, 'restrict');
    const { q } = searchQuery.parse(req.query);
    const like = `${q.toLowerCase().replace(/[\\%_]/g, (c) => `\\${c}`)}%`;
    const rows = await db
      .select()
      .from(users)
      .where(sql`lower(${users.username}) like ${like} escape '\\'`)
      .orderBy(sql`lower(${users.username})`)
      .limit(50);
    const list: AdminUserView[] = rows.map((u) => ({
      username: u.username,
      role: u.role,
      status: u.status,
      createdAt: u.createdAt.toISOString(),
      bot: u.botDifficulty !== null,
    }));
    return { users: list };
  });

  /** Only Admins manage staff. */
  const requireAdmin = async (req: Parameters<typeof ctx.requireStaff>[0]) => {
    const me = await ctx.requireStaff(req);
    if (me.role !== 'admin') throw new HttpError(403, 'FORBIDDEN');
    return me;
  };

  app.get('/admin/staff', async (req) => {
    await requireAdmin(req);
    const staff = await db
      .select({ id: users.id, username: users.username, role: users.role })
      .from(users)
      .where(inArray(users.role, ['moderator', 'admin']))
      .orderBy(sql`lower(${users.username})`);
    const perms = staff.length
      ? await db
          .select()
          .from(moderatorPermissions)
          .where(
            inArray(
              moderatorPermissions.userId,
              staff.map((s) => s.id),
            ),
          )
      : [];
    const list: StaffView[] = staff.map((s) => ({
      username: s.username,
      role: s.role,
      permissions: perms
        .filter((p) => p.userId === s.id)
        .map((p) => p.permission as ModPermission)
        .sort(),
    }));
    return { staff: list };
  });

  // F-01: an Admin makes a player a Moderator (with chosen permissions) or a player again.
  // Admin rights are only granted on the server (admin:grant), never here.
  app.put('/admin/staff/:username', async (req) => {
    const me = await requireAdmin(req);
    const parsed = usernameParam.safeParse(req.params);
    if (!parsed.success) throw new HttpError(404, 'NOT_FOUND');
    const body = staffPatchSchema.parse(req.body);
    const [target] = await db
      .select()
      .from(users)
      .where(
        and(
          sql`lower(${users.username}) = ${parsed.data.username.toLowerCase()}`,
          eq(users.status, 'active'),
          isNull(users.botDifficulty),
        ),
      );
    if (!target) throw new HttpError(404, 'NOT_FOUND');
    if (target.role === 'admin') throw new HttpError(409, 'FORBIDDEN');
    const permissions = body.role === 'moderator' ? [...new Set(body.permissions)].sort() : [];
    await db.transaction(async (tx) => {
      await tx.update(users).set({ role: body.role }).where(eq(users.id, target.id));
      await tx.delete(moderatorPermissions).where(eq(moderatorPermissions.userId, target.id));
      if (permissions.length > 0) {
        await tx
          .insert(moderatorPermissions)
          .values(permissions.map((permission) => ({ userId: target.id, permission })));
      }
      await audit(tx, {
        actorId: me.id,
        action: 'staff_changed',
        targetId: target.id,
        payload: { role: body.role, permissions },
        at: ctx.now(),
      });
    });
    const view: StaffView = { username: target.username, role: body.role, permissions };
    return { staff: view };
  });

  app.get('/admin/audit', async (req) => {
    await ctx.requireStaff(req, 'reports');
    const { page } = pageQuery.parse(req.query);
    const actor = sql<
      string | null
    >`(select ${users.username} from ${users} where ${users.id} = ${auditLog.actorId})`;
    const target = sql<
      string | null
    >`(select ${users.username} from ${users} where ${users.id} = ${auditLog.targetId})`;
    const rows = await db
      .select({ row: auditLog, actor, target })
      .from(auditLog)
      .orderBy(desc(auditLog.id))
      .limit(AUDIT_PAGE_SIZE)
      .offset((page - 1) * AUDIT_PAGE_SIZE);
    const entries: AuditEntry[] = rows.map(({ row, actor: a, target: t }) => ({
      id: row.id,
      actor: a,
      action: row.action,
      target: t,
      payload: row.payload,
      createdAt: row.createdAt.toISOString(),
    }));
    return { entries, page, pageSize: AUDIT_PAGE_SIZE };
  });
}
