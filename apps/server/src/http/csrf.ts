import { randomBytes, timingSafeEqual } from 'node:crypto';
import type { FastifyInstance } from 'fastify';
import type { Config } from '../config.js';
import { HttpError } from './errors.js';

export const CSRF_COOKIE = 'csrf';
export const CSRF_HEADER = 'x-csrf-token';
const SAFE = new Set(['GET', 'HEAD', 'OPTIONS']);

function sameToken(a: string, b: string): boolean {
  const x = Buffer.from(a);
  const y = Buffer.from(b);
  return x.length === y.length && timingSafeEqual(x, y);
}

/**
 * CSRF protection for every state-changing request (ARCHITECTURE §8): the Origin header must be
 * an allowed origin, and the X-CSRF-Token header must equal the `csrf` cookie (double submit).
 * `GET /csrf` hands out the token.
 */
export function registerCsrf(app: FastifyInstance, config: Config): void {
  app.addHook('onRequest', async (req) => {
    if (SAFE.has(req.method)) return;
    const origin = req.headers.origin;
    if (!origin || !config.appOrigins.includes(origin)) throw new HttpError(403, 'ORIGIN_REJECTED');
    const cookie = req.cookies[CSRF_COOKIE];
    const header = req.headers[CSRF_HEADER];
    if (!cookie || typeof header !== 'string' || !sameToken(cookie, header)) {
      throw new HttpError(403, 'FORBIDDEN');
    }
  });

  app.get('/csrf', async (req, reply) => {
    const token = req.cookies[CSRF_COOKIE] ?? randomBytes(24).toString('base64url');
    reply.setCookie(CSRF_COOKIE, token, {
      httpOnly: false, // the web client reads it and echoes it in the header
      secure: config.cookieSecure,
      sameSite: 'lax',
      path: '/',
    });
    return { token };
  });
}
