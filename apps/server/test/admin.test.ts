import { execFile } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { promisify } from 'node:util';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { eq, sql } from 'drizzle-orm';
import { LAW_CATALOG } from '@chess/engine';
import type { AuditEntry, ChangelogEntry, StatusView, SystemConfig } from '@chess/shared';
import { loadConfig } from '../src/admin/config.js';
import { auditLog, matches, users } from '../src/db/schema.js';
import { Client, ORIGIN, createTestApp, type TestApp } from './helpers/app.js';
import { listen, openSocket, play, startMatch } from './helpers/socket.js';

// PLAN-M7 M7.1: roles, audit log, settings, maintenance, laws, changelog (real Postgres).
let t: TestApp;
let url: string;
beforeAll(async () => {
  t = await createTestApp();
  url = await listen(t);
});
afterAll(async () => {
  await t?.close();
});

let n = 0;
async function person(prefix = 'ad'): Promise<{ c: Client; name: string }> {
  const c = new Client(t.app);
  const name = `${prefix}_${n++}`;
  expect((await c.register(name)).status).toBe(201);
  return { c, name };
}

const serverDir = fileURLToPath(new URL('..', import.meta.url));
/** Runs the real CLI against the test database. */
async function grantCli(username: string): Promise<string> {
  const { stdout } = await promisify(execFile)(
    process.execPath,
    ['--import', 'tsx', 'src/admin/grant-cli.ts', username],
    { cwd: serverDir, env: { ...process.env, DATABASE_URL: t.database.url } },
  );
  return stdout;
}

let admin: { c: Client; name: string };
beforeAll(async () => {
  admin = await person('boss');
  expect(await grantCli(admin.name)).toContain('is now an Admin');
});

describe('roles (F-01)', () => {
  it('the CLI made an Admin (audited); /me shows the role; players get 403 on admin routes', async () => {
    expect(((await admin.c.get('/me')).body as { user: { role: string } }).user.role).toBe('admin');
    const p = await person();
    expect(((await p.c.get('/me')).body as { user: { role: string } }).user.role).toBe('player');
    expect((await p.c.get('/admin/settings')).status).toBe(403);
    expect((await p.c.patch('/admin/settings', { reportThreshold: 1 })).status).toBe(403);
    expect((await new Client(t.app).get('/admin/settings')).status).toBe(401);
    const rows = await t.database.db
      .select()
      .from(auditLog)
      .where(eq(auditLog.action, 'admin_granted_cli'));
    expect(rows).toHaveLength(1);
  });

  it('Moderators get only the permissions given; nobody becomes Admin through the API', async () => {
    const m = await person('mod');
    const res = await admin.c.request('PUT', `/admin/staff/${m.name}`, {
      role: 'moderator',
      permissions: ['reports'],
    });
    expect(res.body).toEqual({
      staff: { username: m.name, role: 'moderator', permissions: ['reports'] },
    });
    expect((await m.c.get('/admin/audit')).status).toBe(200);
    expect((await m.c.get('/admin/users?q=')).status).toBe(403); // no "restrict"
    expect((await m.c.get('/admin/settings')).status).toBe(403); // Admin only
    expect(
      (
        await m.c.request('PUT', `/admin/staff/${m.name}`, {
          role: 'moderator',
          permissions: ['restrict'],
        })
      ).status,
    ).toBe(403);
    expect(
      (await admin.c.request('PUT', `/admin/staff/${m.name}`, { role: 'admin', permissions: [] }))
        .status,
    ).toBe(400);
    const staff = (await admin.c.get('/admin/staff')).body as { staff: { username: string }[] };
    expect(staff.staff.map((s) => s.username)).toEqual(
      expect.arrayContaining([admin.name, m.name]),
    );
    // Back to player: permissions are gone.
    await admin.c.request('PUT', `/admin/staff/${m.name}`, {
      role: 'player',
      permissions: ['reports'],
    });
    expect((await m.c.get('/admin/audit')).status).toBe(403);
  });
});

describe('audit log (F-02)', () => {
  it('records staff actions and cannot be changed or deleted', async () => {
    await admin.c.patch('/admin/settings', { reportThreshold: 4 });
    const page = (await admin.c.get('/admin/audit')).body as { entries: AuditEntry[] };
    expect(page.entries[0]).toMatchObject({
      actor: admin.name,
      action: 'config_changed',
      payload: { reportThreshold: 4 },
    });
    await expect(t.database.db.execute(sql`update audit_log set action = 'x'`)).rejects.toThrow();
    await expect(t.database.db.execute(sql`delete from audit_log`)).rejects.toThrow();
  });
});

describe('settings and maintenance (F-06, F-07)', () => {
  it('settings are validated and stored', async () => {
    expect((await admin.c.patch('/admin/settings', { spectatorDelaySec: 999 })).status).toBe(400);
    const res = await admin.c.patch('/admin/settings', {
      spectatorDelaySec: 10,
      directChatRetentionDays: 30,
    });
    expect((res.body as { settings: SystemConfig }).settings).toMatchObject({
      spectatorDelaySec: 10,
      directChatRetentionDays: 30,
    });
    expect(await loadConfig(t.database.db)).toMatchObject({
      spectatorDelaySec: 10,
      directChatRetentionDays: 30,
    });
  });

  it('normal: no new matches; full: only Admins log in, others are refused (also sockets)', async () => {
    const p = await person();
    await admin.c.patch('/admin/settings', {
      maintenance: { mode: 'normal', notice: 'back at 10:00' },
    });
    const status = (await new Client(t.app).get('/status')).body as StatusView;
    expect(status.maintenance).toEqual({ mode: 'normal', notice: 'back at 10:00' });
    const room = {
      timeControl: { initialMs: 300_000, incrementMs: 0 },
      colorPref: 'white',
      laws: false,
    };
    expect((await p.c.post('/rooms', room)).body).toEqual({
      code: 'MAINTENANCE',
      params: { notice: 'back at 10:00' },
    });
    expect((await p.c.post('/ai-matches', { ...room, level: 'easy' })).status).toBe(503);
    expect((await p.c.get('/me')).status).toBe(200);

    await admin.c.patch('/admin/settings', { maintenance: { mode: 'full', notice: '' } });
    expect((await p.c.get('/me')).status).toBe(503);
    const fresh = new Client(t.app);
    expect(
      (await fresh.post('/auth/login', { username: p.name, password: 'correct horse' })).status,
    ).toBe(503);
    expect((await admin.c.get('/me')).status).toBe(200);
    const cookie = [...p.c.cookies].map(([k, v]) => `${k}=${v}`).join('; ');
    expect(await openSocket(url, { cookie, origin: ORIGIN })).toEqual({ error: 'MAINTENANCE' });

    await admin.c.patch('/admin/settings', { maintenance: { mode: 'off', notice: '' } });
    expect((await p.c.post('/rooms', room)).status).toBe(201);
  });
});

describe('laws (F-08)', () => {
  it('disabled laws are left out of new matches; at least 4 stay enabled', async () => {
    expect((await admin.c.patch('/admin/laws/L-001', { enabled: false })).body).toEqual({
      law: { id: 'L-001', enabled: false },
    });
    const host = await person();
    const guest = await person();
    const created = await host.c.post('/rooms', {
      timeControl: { initialMs: 300_000, incrementMs: 0 },
      colorPref: 'white',
      laws: true,
    });
    const code = (created.body as { room: { code: string } }).room.code;
    const joined = await guest.c.post(`/rooms/${code}/join`);
    const matchId = (joined.body as { room: { matchId: string } }).room.matchId;
    const [m] = await t.database.db.select().from(matches).where(eq(matches.id, matchId));
    const ids = (m!.lawConfig as { catalogIds: string[] }).catalogIds;
    expect(ids).not.toContain('L-001');
    expect(ids).toHaveLength(LAW_CATALOG.length - 1);

    for (const l of LAW_CATALOG.slice(1, LAW_CATALOG.length - 4)) {
      expect((await admin.c.patch(`/admin/laws/${l.id}`, { enabled: false })).status).toBe(200);
    }
    const last = LAW_CATALOG[LAW_CATALOG.length - 4]!.id;
    expect((await admin.c.patch(`/admin/laws/${last}`, { enabled: false })).body).toEqual({
      code: 'TOO_FEW_LAWS',
    });
    const list = (await admin.c.get('/admin/laws')).body as { laws: { enabled: boolean }[] };
    expect(list.laws.filter((l) => l.enabled)).toHaveLength(4);
    for (const l of LAW_CATALOG) await admin.c.patch(`/admin/laws/${l.id}`, { enabled: true });
    expect((await admin.c.patch('/admin/laws/L-999', { enabled: true })).status).toBe(404);
  });
});

describe('changelog (F-09)', () => {
  it('Admin creates, edits and deletes entries; everyone reads them', async () => {
    const body = {
      version: '0.7.0',
      title: { vi: 'Bảo trì', en: 'Maintenance' },
      body: { vi: 'Nội dung', en: 'Text' },
    };
    const created = await admin.c.post('/admin/changelog', body);
    expect(created.status).toBe(201);
    const entry = (created.body as { entry: ChangelogEntry }).entry;
    const p = await person();
    expect((await p.c.post('/admin/changelog', body)).status).toBe(403);
    await admin.c.patch(`/admin/changelog/${entry.id}`, { ...body, version: '0.7.1' });
    const list = (await new Client(t.app).get('/changelog')).body as { entries: ChangelogEntry[] };
    expect(list.entries.map((e) => [e.version, e.title.en])).toEqual([['0.7.1', 'Maintenance']]);
    expect((await admin.c.del(`/admin/changelog/${entry.id}`)).status).toBe(204);
    expect(((await p.c.get('/changelog')).body as { entries: unknown[] }).entries).toEqual([]);
  });

  it('staff user search shows role and status', async () => {
    const res = await admin.c.get(`/admin/users?q=${admin.name}`);
    expect((res.body as { users: unknown[] }).users).toEqual([
      expect.objectContaining({
        username: admin.name,
        role: 'admin',
        status: 'active',
        bot: false,
      }),
    ]);
    const [row] = await t.database.db.select().from(users).where(eq(users.username, admin.name));
    expect(row!.role).toBe('admin');
  });
});

describe('maintenance and matches in progress (F-07)', () => {
  it('a match already started goes on during maintenance', async () => {
    const [w, b] = await startMatch(t, url, [`mw_${n++}`, `mb_${n++}`], { laws: false });
    try {
      await play(t, w, b, ['e2e4']);
      await admin.c.patch('/admin/settings', { maintenance: { mode: 'normal', notice: 'x' } });
      await play(t, w, b, ['e7e5', 'g1f3']);
      expect(w.moves.map((m) => m.uci)).toEqual(['e2e4', 'e7e5', 'g1f3']);
      expect(w.state.status).toBe('active');
    } finally {
      await admin.c.patch('/admin/settings', { maintenance: { mode: 'off', notice: '' } });
      w.close();
      b.close();
    }
  });
});
