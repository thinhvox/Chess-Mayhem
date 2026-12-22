import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { sql } from 'drizzle-orm';
import { runMigrations } from '../src/db/client.js';
import { LOCK_WINDOW_MS, USER_MAX_FAILURES } from '../src/auth/routes.js';
import { Client, createTestApp, type TestApp } from './helpers/app.js';

let t: TestApp;
beforeAll(async () => {
  t = await createTestApp({ register: { max: 3, timeWindow: 60_000 } });
});
afterAll(async () => {
  await t?.close();
});

const client = (): Client => new Client(t.app);

describe('database', () => {
  it('migrations create the tables and can be run again', async () => {
    await runMigrations(t.database);
    const rows = await t.database.db.execute<{ table_name: string }>(
      sql`select table_name from information_schema.tables where table_schema = 'public' order by 1`,
    );
    expect(rows.rows.map((r) => r.table_name)).toEqual([
      'analyses',
      'appeals',
      'audit_log',
      'blocks',
      'changelog',
      'friend_requests',
      'friendships',
      'login_attempts',
      'match_events',
      'matches',
      'message_edits',
      'messages',
      'moderator_permissions',
      'recovery_codes',
      'reports',
      'rooms',
      'sanctions',
      'security_events',
      'sessions',
      'system_settings',
      'users',
    ]);
  });

  it('users has no rating / ELO / XP / level column (CON-005)', async () => {
    const cols = await t.database.db.execute<{ column_name: string }>(
      sql`select column_name from information_schema.columns where table_name = 'users'`,
    );
    for (const c of cols.rows) expect(c.column_name).not.toMatch(/rating|elo|xp|level/i);
  });
});

describe('http basics', () => {
  it('GET /healthz checks the database', async () => {
    const res = await client().get('/healthz');
    expect(res).toMatchObject({ status: 200, body: { ok: true } });
  });

  it('unknown route → 404 NOT_FOUND; security headers are set', async () => {
    const res = await client().get('/nope');
    expect(res).toMatchObject({ status: 404, body: { code: 'NOT_FOUND' } });
    expect(res.headers['x-content-type-options']).toBe('nosniff');
    expect(res.headers['content-security-policy']).toBeDefined();
  });

  it('malformed JSON and oversized bodies are refused with a code', async () => {
    const c = client();
    const bad = await c.post('/auth/login', '{"username":', { 'content-type': 'application/json' });
    expect(bad).toMatchObject({ status: 400, body: { code: 'VALIDATION_FAILED' } });
    const big = await c.post('/auth/login', { username: 'a', password: 'x'.repeat(20_000) });
    expect(big).toMatchObject({ status: 413, body: { code: 'PAYLOAD_TOO_LARGE' } });
  });
});

describe('CSRF (Origin + double-submit token)', () => {
  it('refuses a POST without Origin, from a foreign Origin, or without the token', async () => {
    const c = client();
    await c.csrf();
    c.origin = undefined;
    expect((await c.register('csrf_a')).body).toEqual({ code: 'ORIGIN_REJECTED' });
    c.origin = 'https://evil.example';
    expect((await c.register('csrf_a')).status).toBe(403);
    c.origin = 'http://localhost:8080';
    const noToken = await c.post(
      '/auth/register',
      { username: 'csrf_a', password: 'correct horse' },
      { 'x-csrf-token': 'wrong-token-value-1234' },
    );
    expect(noToken).toMatchObject({ status: 403, body: { code: 'FORBIDDEN' } });
    expect((await c.register('csrf_a')).status).toBe(201);
  });
});

describe('register / me / logout', () => {
  it('registers, sets an HttpOnly session cookie and stores only an Argon2id hash', async () => {
    const c = client();
    const res = await c.register('Alice_1', 'my secret pass');
    expect(res.status).toBe(201);
    expect(res.body).toMatchObject({ user: { username: 'Alice_1' } });
    const setCookie = String(res.headers['set-cookie']);
    expect(setCookie).toMatch(/sid=[^;]+;.*HttpOnly/i);
    expect(setCookie).toMatch(/SameSite=Lax/i);
    const me = await c.get('/me');
    expect(me).toMatchObject({ status: 200, body: { user: { username: 'Alice_1' } } });
    const rows = await t.database.db.execute<{ password_hash: string }>(
      sql`select password_hash from users where username = 'Alice_1'`,
    );
    expect(rows.rows[0]!.password_hash).toMatch(/^\$argon2id\$v=19\$m=19456,t=2,p=1\$/);
    const sessions = await t.database.db.execute<{ id: string }>(sql`select id from sessions`);
    expect(sessions.rows.map((s) => s.id)).not.toContain(c.cookies.get('sid'));
  });

  it('usernames are unique regardless of case', async () => {
    await client().register('Bob_dup');
    const res = await client().register('bob_DUP');
    expect(res).toMatchObject({ status: 409, body: { code: 'USERNAME_TAKEN' } });
  });

  it('validates the body (rules, unknown fields)', async () => {
    const c = client();
    expect((await c.register('ab')).body).toEqual({ code: 'VALIDATION_FAILED' });
    expect((await c.register('okname', 'short')).status).toBe(400);
    const extra = await c.post('/auth/register', {
      username: 'okname',
      password: 'correct horse',
      role: 'admin',
    });
    expect(extra.status).toBe(400);
  });

  it('GET /me without or with a forged session → 401', async () => {
    const c = client();
    expect(await c.get('/me')).toMatchObject({ status: 401, body: { code: 'UNAUTHORIZED' } });
    c.cookies.set('sid', 'forged-token');
    expect((await c.get('/me')).status).toBe(401);
  });

  it('logout revokes the session on the server, not only in the browser', async () => {
    const c = client();
    await c.register('carol_1');
    const sid = c.cookies.get('sid')!;
    expect((await c.post('/auth/logout')).status).toBe(204);
    expect(c.cookies.has('sid')).toBe(false);
    c.cookies.set('sid', sid); // a stolen copy of the cookie
    expect((await c.get('/me')).status).toBe(401);
  });

  it('sessions expire after 30 days', async () => {
    const c = client();
    await c.register('dave_1');
    t.clock.time += 31 * 24 * 60 * 60_000;
    expect((await c.get('/me')).status).toBe(401);
  });

  it('register is rate limited per IP', async () => {
    const c = client();
    for (let i = 0; i < 3; i++) expect((await c.register(`rl_user_${i}`)).status).toBe(201);
    const res = await c.register('rl_user_x');
    expect(res.status).toBe(429);
    expect(res.body).toMatchObject({
      code: 'RATE_LIMITED',
      params: { seconds: expect.any(Number) },
    });
  });
});

describe('login', () => {
  it('logs in with any letter case and rotates to a new session token', async () => {
    const a = client();
    await a.register('Erin_1', 'erin password');
    const first = a.cookies.get('sid');
    const b = client();
    const res = await b.post('/auth/login', { username: 'erin_1', password: 'erin password' });
    expect(res).toMatchObject({ status: 200, body: { user: { username: 'Erin_1' } } });
    expect(b.cookies.get('sid')).toBeDefined();
    expect(b.cookies.get('sid')).not.toBe(first);
  });

  it('wrong password and unknown user give the same answer', async () => {
    await client().register('frank_1', 'frank password');
    const c = client();
    const wrong = await c.post('/auth/login', { username: 'frank_1', password: 'nope nope' });
    const unknown = await c.post('/auth/login', { username: 'nobody_x', password: 'nope nope' });
    expect(wrong).toMatchObject({ status: 401, body: { code: 'INVALID_CREDENTIALS' } });
    expect(unknown).toMatchObject({ status: 401, body: { code: 'INVALID_CREDENTIALS' } });
  });

  it(`locks the account after ${USER_MAX_FAILURES} failures, even for the right password`, async () => {
    await client().register('gina_1', 'gina password');
    const attacker = client();
    for (let i = 0; i < USER_MAX_FAILURES; i++) {
      t.clock.time += 1_000;
      await attacker.post('/auth/login', { username: 'gina_1', password: `guess ${i}xx` });
    }
    const owner = client();
    const locked = await owner.post('/auth/login', {
      username: 'gina_1',
      password: 'gina password',
    });
    expect(locked).toMatchObject({ status: 429, body: { code: 'ACCOUNT_LOCKED' } });
    expect((locked.body as { params: { minutes: number } }).params.minutes).toBe(15);
    t.clock.time += LOCK_WINDOW_MS;
    const ok = await owner.post('/auth/login', { username: 'gina_1', password: 'gina password' });
    expect(ok.status).toBe(200);
  });

  it('never logs passwords or session tokens', async () => {
    const c = client();
    await c.register('henry_1', 'super-secret-pw-123');
    await c.post('/auth/login', { username: 'henry_1', password: 'super-secret-pw-123' });
    const all = t.logs.join('\n');
    expect(all.length).toBeGreaterThan(0);
    expect(all).not.toContain('super-secret-pw-123');
    expect(all).not.toContain(c.cookies.get('sid')!);
  });
});
