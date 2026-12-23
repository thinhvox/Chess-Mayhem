import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { eq } from 'drizzle-orm';
import { RECOVERY_CODE_COUNT } from '@chess/shared';
import { recoveryCodes, users } from '../src/db/schema.js';
import { Client, createTestApp, type TestApp } from './helpers/app.js';

// PLAN-M5 M5.1: recovery codes, password, sessions, settings, export, deletion (real Postgres).
let t: TestApp;
beforeAll(async () => {
  t = await createTestApp();
});
afterAll(async () => {
  await t?.close();
});

let n = 0;
const PASSWORD = 'correct horse';
async function account(): Promise<{ c: Client; name: string; codes: string[] }> {
  const c = new Client(t.app);
  const name = `acc_${n++}`;
  const res = await c.register(name, PASSWORD);
  expect(res.status).toBe(201);
  return { c, name, codes: (res.body as { recoveryCodes: string[] }).recoveryCodes };
}
async function login(name: string, password: string): Promise<Client> {
  const c = new Client(t.app);
  const res = await c.post('/auth/login', { username: name, password });
  (c as unknown as { status: number }).status = res.status;
  return c;
}
const statusOf = (c: Client) => (c as unknown as { status: number }).status;

describe('recovery codes (Q-13)', () => {
  it('10 codes are shown once at registration; only hashes are stored', async () => {
    const { codes, name } = await account();
    expect(codes).toHaveLength(RECOVERY_CODE_COUNT);
    for (const c of codes) expect(c).toMatch(/^[2-9A-Z]{5}-[2-9A-Z]{5}$/);
    expect(new Set(codes).size).toBe(RECOVERY_CODE_COUNT);
    const [u] = await t.database.db.select().from(users).where(eq(users.username, name));
    const stored = await t.database.db
      .select()
      .from(recoveryCodes)
      .where(eq(recoveryCodes.userId, u!.id));
    expect(stored).toHaveLength(RECOVERY_CODE_COUNT);
    const joined = JSON.stringify(stored);
    for (const c of codes) expect(joined).not.toContain(c.replace('-', ''));
  });

  it('a code resets the password once, revokes every session, and is then used up', async () => {
    const { c, name, codes } = await account();
    const guest = new Client(t.app);
    const wrong = await guest.post('/auth/recover', {
      username: name,
      code: 'AAAAA-AAAAA',
      newPassword: 'a brand new pw',
    });
    expect(wrong).toMatchObject({ status: 401, body: { code: 'INVALID_CREDENTIALS' } });
    // Lower case and spaces are accepted.
    const code = codes[3]!.toLowerCase().replace('-', ' ');
    const ok = await guest.post('/auth/recover', {
      username: name,
      code,
      newPassword: 'a brand new pw',
    });
    expect(ok.status).toBe(200);
    expect((await guest.get('/me')).status).toBe(200); // logged in on the new session
    expect((await c.get('/me')).status).toBe(401); // the old session is gone
    expect(statusOf(await login(name, PASSWORD))).toBe(401);
    expect(statusOf(await login(name, 'a brand new pw'))).toBe(200);
    const again = await new Client(t.app).post('/auth/recover', {
      username: name,
      code: codes[3],
      newPassword: 'another new pw',
    });
    expect(again.status).toBe(401);
  });

  it('guessing codes locks the account like logins do', async () => {
    const { name } = await account();
    const guesser = new Client(t.app);
    for (let i = 0; i < 5; i++) {
      await guesser.post('/auth/recover', {
        username: name,
        code: `ZZZZZ-ZZZZ${i + 2}`,
        newPassword: 'whatever pw 1',
      });
    }
    const res = await guesser.post('/auth/recover', {
      username: name,
      code: 'ZZZZZ-ZZZZZ',
      newPassword: 'whatever pw 1',
    });
    expect(res).toMatchObject({ status: 429, body: { code: 'ACCOUNT_LOCKED' } });
  });

  it('new codes need the password and replace the old ones', async () => {
    const { c, name, codes } = await account();
    expect((await c.get('/account/recovery-codes')).body).toEqual({ remaining: 10 });
    expect((await c.post('/account/recovery-codes', { password: 'nope' })).status).toBe(401);
    const res = await c.post('/account/recovery-codes', { password: PASSWORD });
    const fresh = (res.body as { recoveryCodes: string[] }).recoveryCodes;
    expect(fresh).toHaveLength(10);
    const old = await new Client(t.app).post('/auth/recover', {
      username: name,
      code: codes[0],
      newPassword: 'another new pw',
    });
    expect(old.status).toBe(401);
  });
});

describe('password and sessions (FR-303, FR-306)', () => {
  it('changing the password needs the current one and logs out the other devices', async () => {
    const { c, name } = await account();
    const other = await login(name, PASSWORD);
    expect(
      (await c.post('/account/password', { currentPassword: 'wrong', newPassword: 'new pass 123' }))
        .status,
    ).toBe(401);
    expect(
      (await c.post('/account/password', { currentPassword: PASSWORD, newPassword: 'short' }))
        .status,
    ).toBe(400);
    const ok = await c.post('/account/password', {
      currentPassword: PASSWORD,
      newPassword: 'new pass 123',
    });
    expect(ok.status).toBe(204);
    expect((await c.get('/me')).status).toBe(200);
    expect((await other.get('/me')).status).toBe(401);
    expect(statusOf(await login(name, 'new pass 123'))).toBe(200);
  });

  it('lists my sessions and revokes one, all others, never someone else’s', async () => {
    const { c, name } = await account();
    const phone = await login(name, PASSWORD);
    const tablet = await login(name, PASSWORD);
    const list = (await c.get('/account/sessions')).body as {
      sessions: Array<{ id: string; current: boolean }>;
    };
    expect(list.sessions).toHaveLength(3);
    expect(list.sessions.filter((s) => s.current)).toHaveLength(1);
    const phoneSessions = (await phone.get('/account/sessions')).body as typeof list;
    const phoneId = phoneSessions.sessions.find((s) => s.current)!.id;
    expect((await c.del(`/account/sessions/${phoneId}`)).status).toBe(204);
    expect((await phone.get('/me')).status).toBe(401);
    // Another user cannot revoke my session.
    const stranger = await account();
    const myId = list.sessions.find((s) => s.current)!.id;
    expect((await stranger.c.del(`/account/sessions/${myId}`)).status).toBe(404);
    expect((await c.del('/account/sessions/not-a-hash')).status).toBe(400);
    expect((await c.post('/account/sessions/revoke-others')).body).toEqual({ revoked: 1 });
    expect((await tablet.get('/me')).status).toBe(401);
    expect((await c.get('/me')).status).toBe(200);
  });
});

describe('settings, export, deletion (FR-307, FR-311, FR-312)', () => {
  it('avatar from the library and history visibility, private by default', async () => {
    const { c } = await account();
    expect((await c.get('/account/settings')).body).toEqual({
      settings: {
        avatar: 'n-green',
        historyVisibility: 'private',
        boardTheme: 'blue',
        pieceStyle: 'classic',
      },
    });
    expect((await c.patch('/account/settings', { avatar: 'http://evil/x.png' })).status).toBe(400);
    expect((await c.patch('/account/settings', {})).status).toBe(400);
    const res = await c.patch('/account/settings', {
      avatar: 'q-blue',
      historyVisibility: 'public',
    });
    expect(res.body).toMatchObject({
      settings: { avatar: 'q-blue', historyVisibility: 'public' },
    });
    expect((await c.patch('/account/settings', { boardTheme: 'neon' })).status).toBe(400);
    const look = await c.patch('/account/settings', { boardTheme: 'wood', pieceStyle: 'modern' });
    expect(look.body).toEqual({
      settings: {
        avatar: 'q-blue',
        historyVisibility: 'public',
        boardTheme: 'wood',
        pieceStyle: 'modern',
      },
    });
    // CSRF applies to PATCH/DELETE too.
    c.cookies.delete('csrf');
    const noToken = await c.request(
      'PATCH',
      '/account/settings',
      { avatar: 'k-blue' },
      {
        'x-csrf-token': 'forged',
      },
    );
    expect(noToken.status).toBe(403);
  });

  it('exports my data as JSON, without secrets', async () => {
    const { c, name } = await account();
    const res = await c.get('/account/export');
    expect(res.status).toBe(200);
    expect(String(res.headers['content-disposition'])).toContain('attachment');
    const body = res.body as { account: { username: string }; recoveryCodesRemaining: number };
    expect(body.account.username).toBe(name);
    expect(body.recoveryCodesRemaining).toBe(10);
    const text = JSON.stringify(res.body);
    expect(text).not.toMatch(/argon2|password|code_?hash|ipHash/i);
  });

  it('deleting needs the password, anonymises the account and frees the name', async () => {
    const { c, name } = await account();
    const [before] = await t.database.db.select().from(users).where(eq(users.username, name));
    expect((await c.post('/account/delete', { password: 'nope' })).status).toBe(401);
    expect((await c.post('/account/delete', { password: PASSWORD })).status).toBe(204);
    expect((await c.get('/me')).status).toBe(401);
    expect(statusOf(await login(name, PASSWORD))).toBe(401);
    const [after] = await t.database.db.select().from(users).where(eq(users.id, before!.id));
    expect(after).toMatchObject({ status: 'deleted', passwordHash: '!' });
    expect(after!.username).toMatch(/^deleted_[0-9a-f]{12}$/);
    const codes = await t.database.db
      .select()
      .from(recoveryCodes)
      .where(eq(recoveryCodes.userId, before!.id));
    expect(codes).toHaveLength(0);
    expect((await new Client(t.app).register(name)).status).toBe(201);
  });
});

describe('revoking a session disconnects its sockets (FR-306)', () => {
  it('a device logged out remotely loses its live connection at once', async () => {
    const { listen, openSocket } = await import('./helpers/socket.js');
    const { ORIGIN } = await import('./helpers/app.js');
    const url = await listen(t);
    const { c, name } = await account();
    const other = await login(name, PASSWORD);
    const r = await openSocket(url, { origin: ORIGIN, cookie: `sid=${other.cookies.get('sid')}` });
    if ('error' in r) throw new Error(r.error);
    const gone = new Promise<string>((resolve) => r.socket.once('disconnect', resolve));
    const list = (await c.get('/account/sessions')).body as {
      sessions: Array<{ id: string; current: boolean }>;
    };
    const target = list.sessions.find((s) => !s.current)!;
    expect((await c.del(`/account/sessions/${target.id}`)).status).toBe(204);
    expect(await gone).toBe('io server disconnect');
    expect((await other.get('/me')).status).toBe(401);
    r.socket.close();
  });
});
