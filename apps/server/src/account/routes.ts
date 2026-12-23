import { randomBytes } from 'node:crypto';
import { and, desc, eq, isNull, ne, or } from 'drizzle-orm';
import type { FastifyInstance } from 'fastify';
import {
  changePasswordBodySchema,
  passwordConfirmBodySchema,
  settingsPatchSchema,
  type AccountSettings,
  type SessionView,
} from '@chess/shared';
import { z } from 'zod';
import { hashPassword, verifyPassword } from '../auth/password.js';
import { issueRecoveryCodes, remainingRecoveryCodes } from '../auth/recovery.js';
import { SESSION_COOKIE } from '../auth/sessions.js';
import type { AppContext, SessionUser } from '../context.js';
import { matches, recoveryCodes, sessions, users } from '../db/schema.js';
import { HttpError } from '../http/errors.js';
import { eraseSocial } from '../social/graph.js';

/** Account management (PLAN-M5 M5.1): password, sessions, recovery codes, settings, data, deletion. */
export function registerAccountRoutes(app: FastifyInstance, ctx: AppContext): void {
  const db = ctx.database.db;
  const now = (): Date => new Date(ctx.now());
  const sensitive = { config: { rateLimit: ctx.limits.login } };

  const requirePassword = async (user: SessionUser, password: string): Promise<void> => {
    const [row] = await db
      .select({ hash: users.passwordHash })
      .from(users)
      .where(eq(users.id, user.id));
    if (!row || !(await verifyPassword(row.hash, password))) {
      throw new HttpError(401, 'INVALID_CREDENTIALS');
    }
  };

  /** Revokes the user's sessions except `keep`; their sockets are disconnected. */
  const revokeSessions = async (userId: string, keep: string | null): Promise<number> => {
    const rows = await db
      .update(sessions)
      .set({ revokedAt: now() })
      .where(
        and(
          eq(sessions.userId, userId),
          isNull(sessions.revokedAt),
          keep ? ne(sessions.id, keep) : undefined,
        ),
      )
      .returning({ id: sessions.id });
    for (const r of rows) ctx.onLogout(r.id);
    return rows.length;
  };

  app.post('/account/password', sensitive, async (req, reply) => {
    const user = await ctx.requireUser(req);
    const body = changePasswordBodySchema.parse(req.body);
    await requirePassword(user, body.currentPassword);
    const passwordHash = await hashPassword(body.newPassword);
    await db.update(users).set({ passwordHash }).where(eq(users.id, user.id));
    await revokeSessions(user.id, user.sessionId);
    return reply.status(204).send();
  });

  app.get('/account/sessions', async (req) => {
    const user = await ctx.requireUser(req);
    const rows = await db
      .select()
      .from(sessions)
      .where(and(eq(sessions.userId, user.id), isNull(sessions.revokedAt)))
      .orderBy(desc(sessions.lastSeenAt));
    const t = ctx.now();
    const list: SessionView[] = rows
      .filter((r) => r.expiresAt.getTime() > t)
      .map((r) => ({
        id: r.id,
        createdAt: r.createdAt.getTime(),
        lastSeenAt: r.lastSeenAt.getTime(),
        userAgent: r.userAgent,
        current: r.id === user.sessionId,
      }));
    return { sessions: list };
  });

  app.delete('/account/sessions/:id', async (req, reply) => {
    const user = await ctx.requireUser(req);
    const { id } = z.object({ id: z.string().regex(/^[0-9a-f]{64}$/) }).parse(req.params);
    const rows = await db
      .update(sessions)
      .set({ revokedAt: now() })
      .where(and(eq(sessions.id, id), eq(sessions.userId, user.id), isNull(sessions.revokedAt)))
      .returning({ id: sessions.id });
    if (rows.length === 0) throw new HttpError(404, 'NOT_FOUND');
    ctx.onLogout(id);
    if (id === user.sessionId) reply.clearCookie(SESSION_COOKIE, { path: '/' });
    return reply.status(204).send();
  });

  app.post('/account/sessions/revoke-others', async (req) => {
    const user = await ctx.requireUser(req);
    return { revoked: await revokeSessions(user.id, user.sessionId) };
  });

  app.get('/account/recovery-codes', async (req) => {
    const user = await ctx.requireUser(req);
    return { remaining: await remainingRecoveryCodes(db, user.id) };
  });

  app.post('/account/recovery-codes', sensitive, async (req) => {
    const user = await ctx.requireUser(req);
    const body = passwordConfirmBodySchema.parse(req.body);
    await requirePassword(user, body.password);
    return { recoveryCodes: await issueRecoveryCodes(db, user.id, now()) };
  });

  const settingsOf = async (userId: string): Promise<AccountSettings> => {
    const [row] = await db
      .select({
        avatar: users.avatar,
        historyVisibility: users.historyVisibility,
        boardTheme: users.boardTheme,
        pieceStyle: users.pieceStyle,
      })
      .from(users)
      .where(eq(users.id, userId));
    return row as AccountSettings;
  };

  app.get('/account/settings', async (req) => {
    const user = await ctx.requireUser(req);
    return { settings: await settingsOf(user.id) };
  });

  app.patch('/account/settings', async (req) => {
    const user = await ctx.requireUser(req);
    const body = settingsPatchSchema.parse(req.body);
    await db
      .update(users)
      .set({
        ...(body.avatar && { avatar: body.avatar }),
        ...(body.historyVisibility && { historyVisibility: body.historyVisibility }),
        ...(body.boardTheme && { boardTheme: body.boardTheme }),
        ...(body.pieceStyle && { pieceStyle: body.pieceStyle }),
      })
      .where(eq(users.id, user.id));
    return { settings: await settingsOf(user.id) };
  });

  // FR-307 / PLAN-M5 C-08: everything stored about the user, as a JSON download.
  app.get('/account/export', async (req, reply) => {
    const user = await ctx.requireUser(req);
    const [account] = await db
      .select({
        id: users.id,
        username: users.username,
        createdAt: users.createdAt,
        avatar: users.avatar,
        historyVisibility: users.historyVisibility,
        boardTheme: users.boardTheme,
        pieceStyle: users.pieceStyle,
      })
      .from(users)
      .where(eq(users.id, user.id));
    const mySessions = await db
      .select({
        createdAt: sessions.createdAt,
        lastSeenAt: sessions.lastSeenAt,
        expiresAt: sessions.expiresAt,
        revokedAt: sessions.revokedAt,
        userAgent: sessions.userAgent,
      })
      .from(sessions)
      .where(eq(sessions.userId, user.id));
    const myMatches = await db
      .select({
        id: matches.id,
        mode: matches.mode,
        whiteId: matches.whiteId,
        blackId: matches.blackId,
        timeControl: matches.timeControl,
        status: matches.status,
        result: matches.result,
        endReason: matches.endReason,
        createdAt: matches.createdAt,
        endedAt: matches.endedAt,
      })
      .from(matches)
      .where(or(eq(matches.whiteId, user.id), eq(matches.blackId, user.id)));
    reply.header('content-disposition', 'attachment; filename="chess-mayhem-data.json"');
    return {
      exportedAt: now().toISOString(),
      account,
      recoveryCodesRemaining: await remainingRecoveryCodes(db, user.id),
      sessions: mySessions,
      matches: myMatches,
    };
  });

  // PLAN-M5 C-07: anonymised, not erased, so opponents keep their match history.
  app.post('/account/delete', sensitive, async (req, reply) => {
    const user = await ctx.requireUser(req);
    const body = passwordConfirmBodySchema.parse(req.body);
    await requirePassword(user, body.password);
    await db.transaction(async (tx) => {
      await tx
        .update(users)
        .set({
          username: `deleted_${randomBytes(6).toString('hex')}`,
          passwordHash: '!',
          status: 'deleted',
          avatar: 'n-green',
          historyVisibility: 'private',
        })
        .where(eq(users.id, user.id));
      await tx.delete(recoveryCodes).where(eq(recoveryCodes.userId, user.id));
      await eraseSocial(tx, user.id);
    });
    await revokeSessions(user.id, null);
    reply.clearCookie(SESSION_COOKIE, { path: '/' });
    return reply.status(204).send();
  });
}
