import { and, desc, eq, gt, isNull, sql } from 'drizzle-orm';
import type { FastifyInstance, FastifyReply, FastifyRequest } from 'fastify';
import {
  loginBodySchema,
  recoverBodySchema,
  registerBodySchema,
  type UserView,
} from '@chess/shared';
import { loginAttempts, sessions, users } from '../db/schema.js';
import { HttpError } from '../http/errors.js';
import { hashIp } from '../http/ip.js';
import type { AppContext } from '../context.js';
import { burnVerifyTime, hashPassword, verifyPassword } from './password.js';
import { consumeRecoveryCode, issueRecoveryCodes } from './recovery.js';
import { SESSION_COOKIE, SESSION_TTL_MS, createSession, revokeSession } from './sessions.js';
import { isLocked } from '../moderation/sanctions.js';

/** Login lockout (ARCHITECTURE §8): failures within the window, per username and per IP. */
export const LOCK_WINDOW_MS = 15 * 60_000;
export const USER_MAX_FAILURES = 5;
export const IP_MAX_FAILURES = 30;

function isUniqueViolation(err: unknown): boolean {
  const e = err as { code?: string; cause?: { code?: string } };
  return e.code === '23505' || e.cause?.code === '23505';
}

export function registerAuthRoutes(app: FastifyInstance, ctx: AppContext): void {
  const { db } = ctx.database;
  const now = (): Date => new Date(ctx.now());

  const startSession = async (req: FastifyRequest, reply: FastifyReply, user: UserView) => {
    const token = await createSession(db, user.id, now(), {
      userAgent: req.headers['user-agent'] ?? null,
      ipHash: hashIp(req.ip, ctx.config.ipHashSalt),
    });
    reply.setCookie(SESSION_COOKIE, token, {
      httpOnly: true,
      secure: ctx.config.cookieSecure,
      sameSite: 'lax',
      path: '/',
      maxAge: SESSION_TTL_MS / 1000,
    });
  };

  app.post('/auth/register', { config: { rateLimit: ctx.limits.register } }, async (req, reply) => {
    const body = registerBodySchema.parse(req.body);
    const passwordHash = await hashPassword(body.password);
    let user: UserView;
    try {
      const rows = await db
        .insert(users)
        .values({ username: body.username, passwordHash, createdAt: now() })
        .returning({ id: users.id, username: users.username });
      user = rows[0]!;
    } catch (err) {
      if (isUniqueViolation(err)) throw new HttpError(409, 'USERNAME_TAKEN');
      throw err;
    }
    await startSession(req, reply, user);
    // Q-13: shown once; only their hashes are stored.
    const recoveryCodes = await issueRecoveryCodes(db, user.id, now());
    return reply.status(201).send({ user, recoveryCodes });
  });

  /** Brute-force guards shared by login and recovery (ARCHITECTURE §8). Throws when locked. */
  const checkLockout = async (name: string, ipHash: string, t: Date): Promise<void> => {
    const since = new Date(t.getTime() - LOCK_WINDOW_MS);

    // Per-IP brute force guard (many usernames from one address).
    const [ipFails] = await db
      .select({ n: sql<number>`count(*)::int` })
      .from(loginAttempts)
      .where(
        and(
          eq(loginAttempts.ipHash, ipHash),
          eq(loginAttempts.success, false),
          gt(loginAttempts.createdAt, since),
        ),
      );
    if ((ipFails?.n ?? 0) >= IP_MAX_FAILURES) {
      throw new HttpError(429, 'RATE_LIMITED', { seconds: LOCK_WINDOW_MS / 1000 });
    }

    // Per-username lockout: failures after the last success inside the window.
    const recent = await db
      .select({ success: loginAttempts.success, createdAt: loginAttempts.createdAt })
      .from(loginAttempts)
      .where(and(eq(loginAttempts.username, name), gt(loginAttempts.createdAt, since)))
      .orderBy(desc(loginAttempts.createdAt), desc(loginAttempts.id))
      .limit(USER_MAX_FAILURES);
    const failures = recent.findIndex((a) => a.success);
    const consecutive = failures === -1 ? recent.length : failures;
    if (consecutive >= USER_MAX_FAILURES) {
      const oldest = recent[USER_MAX_FAILURES - 1]!.createdAt.getTime();
      const minutes = Math.max(1, Math.ceil((oldest + LOCK_WINDOW_MS - t.getTime()) / 60_000));
      throw new HttpError(429, 'ACCOUNT_LOCKED', { minutes });
    }
  };

  /** An active person's account by username (computer accounts never log in). */
  const findAccount = async (name: string) => {
    const [found] = await db
      .select({
        id: users.id,
        username: users.username,
        passwordHash: users.passwordHash,
        role: users.role,
      })
      .from(users)
      .where(
        and(
          sql`lower(${users.username}) = ${name}`,
          eq(users.status, 'active'),
          isNull(users.botDifficulty),
        ),
      )
      .limit(1);
    return found;
  };

  app.post('/auth/login', { config: { rateLimit: ctx.limits.login } }, async (req, reply) => {
    const body = loginBodySchema.parse(req.body);
    const name = body.username.toLowerCase();
    const ipHash = hashIp(req.ip, ctx.config.ipHashSalt);
    const t = now();
    await checkLockout(name, ipHash, t);

    const found = await findAccount(name);
    let ok = false;
    if (found) ok = await verifyPassword(found.passwordHash, body.password);
    else await burnVerifyTime(body.password);
    await db.insert(loginAttempts).values({ username: name, ipHash, success: ok, createdAt: t });
    if (!found || !ok) throw new HttpError(401, 'INVALID_CREDENTIALS');
    ctx.checkMaintenanceLogin(found.role);

    // A suspended or banned player still logs in, to read the notice and appeal (PLAN-M7 F-04).
    const restricted = await isLocked(db, found.id, ctx.now());
    const user = {
      id: found.id,
      username: found.username,
      role: found.role,
      ...(restricted && { restricted }),
    };
    await startSession(req, reply, user);
    return { user };
  });

  // Q-13: a forgotten password is reset with a one-time recovery code; every session is revoked.
  app.post('/auth/recover', { config: { rateLimit: ctx.limits.login } }, async (req, reply) => {
    const body = recoverBodySchema.parse(req.body);
    const name = body.username.toLowerCase();
    const ipHash = hashIp(req.ip, ctx.config.ipHashSalt);
    const t = now();
    await checkLockout(name, ipHash, t);
    const found = await findAccount(name);
    const ok = found ? await consumeRecoveryCode(db, found.id, body.code, t) : false;
    await db.insert(loginAttempts).values({ username: name, ipHash, success: ok, createdAt: t });
    if (!found || !ok) throw new HttpError(401, 'INVALID_CREDENTIALS');
    const passwordHash = await hashPassword(body.newPassword);
    await db.update(users).set({ passwordHash }).where(eq(users.id, found.id));
    const revoked = await db
      .update(sessions)
      .set({ revokedAt: t })
      .where(and(eq(sessions.userId, found.id), isNull(sessions.revokedAt)))
      .returning({ id: sessions.id });
    for (const r of revoked) ctx.onLogout(r.id);
    const user = { id: found.id, username: found.username };
    await startSession(req, reply, user);
    return { user };
  });

  app.post('/auth/logout', async (req, reply) => {
    const user = await ctx.currentUser(req);
    if (user) {
      await revokeSession(db, user.sessionId, now());
      ctx.onLogout(user.sessionId);
    }
    reply.clearCookie(SESSION_COOKIE, { path: '/' });
    return reply.status(204).send();
  });

  app.get('/me', async (req) => {
    const user = await ctx.requireUser(req, { allowRestricted: true });
    const restricted = await isLocked(db, user.id, ctx.now());
    return {
      user: {
        id: user.id,
        username: user.username,
        role: user.role,
        ...(restricted && { restricted }),
      },
    };
  });
}
