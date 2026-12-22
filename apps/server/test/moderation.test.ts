import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { and, eq, sql } from 'drizzle-orm';
import type {
  AppealView,
  ChatMessage,
  FlaggedUser,
  ModPermission,
  Notification,
  ReportView,
  SanctionView,
} from '@chess/shared';
import { auditLog, users } from '../src/db/schema.js';
import { Client, ORIGIN, createTestApp, type TestApp } from './helpers/app.js';
import { Player, listen, openSocket } from './helpers/socket.js';

// PLAN-M7 M7.2: reports, sanctions, restricted accounts, appeals, message removal (real Postgres).
let t: TestApp;
let url: string;
const people: Player[] = [];
beforeAll(async () => {
  t = await createTestApp();
  url = await listen(t);
});
afterAll(async () => {
  for (const p of people) p.close();
  await t?.close();
});

type Person = Player & { notes: Notification[]; updates: ChatMessage[] };
let n = 0;
async function person(prefix = 'mo'): Promise<Person> {
  const p = (await Player.create(t, url, `${prefix}_${n++}`)) as Person;
  p.notes = [];
  p.updates = [];
  p.socket.on('notify', (x) => p.notes.push(x));
  p.socket.on('chat:update', (m) => p.updates.push(m));
  people.push(p);
  return p;
}
const until = async (check: () => boolean): Promise<void> => {
  for (let i = 0; i < 200 && !check(); i++) await new Promise((r) => setTimeout(r, 10));
  expect(check()).toBe(true);
};
async function befriend(a: Player, b: Player): Promise<void> {
  await a.http.post('/friends/requests', { username: b.name });
  expect((await b.http.post('/friends/requests', { username: a.name })).status).toBe(200);
}
async function mod(...permissions: ModPermission[]): Promise<Person> {
  const m = await person('mod');
  const res = await admin.http.request('PUT', `/admin/staff/${m.name}`, {
    role: 'moderator',
    permissions,
  });
  expect(res.status).toBe(200);
  return m;
}
async function audited(action: string, targetName: string): Promise<number> {
  const rows = await t.database.db
    .select({ id: auditLog.id })
    .from(auditLog)
    .innerJoin(users, eq(users.id, auditLog.targetId))
    .where(and(eq(auditLog.action, action), eq(users.username, targetName)));
  return rows.length;
}
const HOUR = 60 * 60 * 1000;
const DAY = 24 * HOUR;

let admin: Person;
beforeAll(async () => {
  admin = await person('boss');
  await t.database.db.update(users).set({ role: 'admin' }).where(eq(users.username, admin.name));
});

describe('reports (F-03)', () => {
  it('one open report per pair; no self reports; the match must be theirs', async () => {
    const [a, b] = [await person(), await person()];
    const report = { username: b.name, reason: 'abuse', note: ' rude ' };
    expect((await a.http.post('/reports', report)).status).toBe(201);
    expect((await a.http.post('/reports', report)).body).toEqual({ code: 'REPORT_EXISTS' });
    expect((await a.http.post('/reports', { ...report, username: a.name })).status).toBe(404);
    expect((await a.http.post('/reports', { ...report, username: 'nobody_here' })).status).toBe(
      404,
    );
    expect((await a.http.post('/reports', { ...report, reason: 'because' })).body).toEqual({
      code: 'VALIDATION_FAILED',
    });
    const c = await person();
    const res = await c.http.post('/reports', {
      ...report,
      matchId: '00000000-0000-4000-8000-000000000000',
    });
    expect(res.body).toEqual({ code: 'MATCH_NOT_FOUND' });
    // Players cannot read reports.
    expect((await b.http.get('/admin/reports')).status).toBe(403);
  });

  it('reaching the threshold alerts staff with "reports" once; flagged list; resolve is audited', async () => {
    await admin.http.patch('/admin/settings', { reportThreshold: 2 });
    const watcher = await mod('reports');
    const other = await mod('chat');
    const target = await person();
    const reporters = [await person(), await person(), await person()];
    for (const r of reporters) {
      expect(
        (await r.http.post('/reports', { username: target.name, reason: 'spam' })).status,
      ).toBe(201);
    }
    const alert = { type: 'staff_alert', username: target.name, openReports: 2 };
    await until(() => watcher.notes.length > 0 && admin.notes.length > 0);
    await new Promise((r) => setTimeout(r, 50));
    expect(watcher.notes.filter((x) => x.type === 'staff_alert')).toEqual([alert]);
    expect(admin.notes.filter((x) => x.type === 'staff_alert')).toEqual([alert]);
    expect(other.notes).toEqual([]);
    expect((await other.http.get('/admin/reports/flagged')).status).toBe(403);

    const flagged = (await watcher.http.get('/admin/reports/flagged')).body as {
      flagged: FlaggedUser[];
    };
    expect(flagged.flagged).toContainEqual({ username: target.name, openReports: 3 });
    const list = (await watcher.http.get('/admin/reports')).body as { reports: ReportView[] };
    const mine = list.reports.filter((r) => r.target === target.name);
    expect(mine.map((r) => r.reporter).sort()).toEqual(reporters.map((r) => r.name).sort());

    const id = mine[0]!.id;
    const done = await watcher.http.post(`/admin/reports/${id}/resolve`, {
      status: 'dismissed',
      note: 'not spam',
    });
    expect((done.body as { report: ReportView }).report).toMatchObject({
      status: 'dismissed',
      resolution: 'not spam',
    });
    expect(
      (await watcher.http.post(`/admin/reports/${id}/resolve`, { status: 'resolved' })).status,
    ).toBe(404);
    expect(await audited('report_dismissed', target.name)).toBe(1);
    const after = (await watcher.http.get('/admin/reports/flagged')).body as {
      flagged: FlaggedUser[];
    };
    expect(after.flagged).toContainEqual({ username: target.name, openReports: 2 });
    await admin.http.patch('/admin/settings', { reportThreshold: 3 });
  });
});

describe('sanctions (F-04)', () => {
  it('permissions by type; staff cannot be sanctioned by their equals; duration rules', async () => {
    const chatMod = await mod('chat');
    const p = await person();
    const give = (who: Player, body: object) => who.http.post('/admin/sanctions', body);
    expect(
      (await give(chatMod, { username: p.name, type: 'suspension', reason: 'x', hours: 1 })).status,
    ).toBe(403);
    expect((await give(chatMod, { username: p.name, type: 'ban', reason: 'x' })).status).toBe(403);
    expect((await give(chatMod, { username: p.name, type: 'chat_mute', reason: 'x' })).status).toBe(
      400,
    );
    expect(
      (await give(chatMod, { username: p.name, type: 'warning', reason: 'x', hours: 2 })).status,
    ).toBe(400);
    const other = await mod('chat');
    expect(
      (await give(chatMod, { username: other.name, type: 'warning', reason: 'x' })).status,
    ).toBe(403);
    expect((await give(admin, { username: admin.name, type: 'warning', reason: 'x' })).status).toBe(
      404,
    );
    // An Admin may warn a Moderator.
    expect((await give(admin, { username: other.name, type: 'warning', reason: 'x' })).status).toBe(
      201,
    );
    const w = await give(chatMod, { username: p.name, type: 'warning', reason: 'language' });
    expect(w.status).toBe(201);
    expect((w.body as { sanction: SanctionView }).sanction).toMatchObject({
      type: 'warning',
      active: false,
      endsAt: null,
    });
    await until(() => p.notes.some((x) => x.type === 'sanction'));
    expect(p.notes).toContainEqual({ type: 'sanction', sanction: 'warning' });
    // A warning does not restrict anything.
    expect((await p.http.get('/friends')).status).toBe(200);
    expect(await audited('sanction_given', p.name)).toBe(1);
  });

  it('a chat mute stops sending and editing until it ends; reading still works', async () => {
    const [a, b] = [await person(), await person()];
    await befriend(a, b);
    const first = await a.http.post('/chat/messages', { to: b.name, text: 'hi' });
    expect(first.status).toBe(201);
    const msg = (first.body as { message: ChatMessage }).message;
    const chatMod = await mod('chat');
    const res = await chatMod.http.post('/admin/sanctions', {
      username: a.name,
      type: 'chat_mute',
      reason: 'spam',
      hours: 1,
    });
    expect((res.body as { sanction: SanctionView }).sanction.active).toBe(true);
    expect((await a.http.post('/chat/messages', { to: b.name, text: 'x' })).body).toEqual({
      code: 'CHAT_RESTRICTED',
    });
    expect((await a.http.patch(`/chat/messages/${msg.id}`, { text: 'y' })).body).toEqual({
      code: 'CHAT_RESTRICTED',
    });
    expect((await a.http.get(`/chat/direct/${b.name}`)).status).toBe(200);
    expect((await b.http.post('/chat/messages', { to: a.name, text: 'ok' })).status).toBe(201);
    t.clock.advance(HOUR + 1000);
    expect((await a.http.post('/chat/messages', { to: b.name, text: 'back' })).status).toBe(201);
  });

  it('a suspension closes the sockets and locks every route but /me, the notice and appeals', async () => {
    const p = await person();
    const restrictMod = await mod('restrict');
    const res = await restrictMod.http.post('/admin/sanctions', {
      username: p.name,
      type: 'suspension',
      reason: 'cheating',
      hours: 48,
    });
    expect(res.status).toBe(201);
    await until(() => p.disconnected);
    expect((await p.http.get('/me')).body).toMatchObject({
      user: { username: p.name, restricted: true },
    });
    expect((await p.http.get('/friends')).body).toEqual({ code: 'ACCOUNT_RESTRICTED' });
    expect((await p.http.post('/ai-matches', {})).body).toEqual({ code: 'ACCOUNT_RESTRICTED' });
    const sid = p.http.cookies.get('sid')!;
    expect(await openSocket(url, { origin: ORIGIN, cookie: `sid=${sid}` })).toEqual({
      error: 'ACCOUNT_RESTRICTED',
    });
    // Logging in again still works and says so (the web then shows only the notice).
    const again = new Client(t.app);
    const login = await again.post('/auth/login', { username: p.name, password: 'correct horse' });
    expect(login.body).toMatchObject({ user: { username: p.name, restricted: true } });
    const notice = (await p.http.get('/me/restrictions')).body as { sanctions: SanctionView[] };
    expect(notice.sanctions).toHaveLength(1);
    expect(notice.sanctions[0]).toMatchObject({
      type: 'suspension',
      active: true,
      reason: 'cheating',
    });
    // Lifting (same permission) gives everything back.
    const id = notice.sanctions[0]!.id;
    const chatOnly = await mod('chat');
    expect((await chatOnly.http.post(`/admin/sanctions/${id}/lift`, { reason: '' })).status).toBe(
      403,
    );
    expect(
      (await restrictMod.http.post(`/admin/sanctions/${id}/lift`, { reason: 'mistake' })).status,
    ).toBe(200);
    expect((await p.http.get('/friends')).status).toBe(200);
    expect((await p.http.get('/me')).body).toEqual({
      user: { id: expect.any(String), username: p.name, role: 'player' },
    });
    expect(await audited('sanction_lifted', p.name)).toBe(1);
  });

  it('a suspension ends by itself; a ban is for Admins only and has no end', async () => {
    const p = await person();
    const restrictMod = await mod('restrict');
    await restrictMod.http.post('/admin/sanctions', {
      username: p.name,
      type: 'suspension',
      reason: 'x',
      hours: 1,
    });
    expect((await p.http.get('/friends')).status).toBe(403);
    t.clock.advance(HOUR + 1000);
    expect((await p.http.get('/friends')).status).toBe(200);
    expect(
      (
        await restrictMod.http.post('/admin/sanctions', {
          username: p.name,
          type: 'ban',
          reason: 'x',
        })
      ).status,
    ).toBe(403);
    expect(
      (await admin.http.post('/admin/sanctions', { username: p.name, type: 'ban', reason: 'x' }))
        .status,
    ).toBe(201);
    t.clock.advance(2 * DAY);
    expect((await p.http.get('/friends')).body).toEqual({ code: 'ACCOUNT_RESTRICTED' });
    const list = (await restrictMod.http.get(`/admin/users/${p.name}/sanctions`)).body as {
      sanctions: SanctionView[];
    };
    expect(list.sanctions.map((s) => [s.type, s.active])).toEqual([
      ['ban', true],
      ['suspension', false],
    ]);
  });
});

describe('appeals (F-05)', () => {
  it('one appeal per sanction; only an Admin decides; accepting lifts the sanction', async () => {
    const p = await person();
    const restrictMod = await mod('restrict');
    const given = await restrictMod.http.post('/admin/sanctions', {
      username: p.name,
      type: 'suspension',
      reason: 'x',
      hours: 24 * 30,
    });
    const sanctionId = (given.body as { sanction: SanctionView }).sanction.id;
    const sent = await p.http.post('/appeals', { sanctionId, text: ' I did not cheat ' });
    expect(sent.status).toBe(201);
    expect((sent.body as { appeal: AppealView }).appeal).toMatchObject({
      status: 'open',
      text: 'I did not cheat',
    });
    expect((await p.http.post('/appeals', { sanctionId, text: 'again' })).body).toEqual({
      code: 'APPEAL_EXISTS',
    });
    // Someone else's sanction is not found.
    const q = await person();
    expect((await q.http.post('/appeals', { sanctionId, text: 'x' })).status).toBe(404);

    expect((await restrictMod.http.get('/admin/appeals')).status).toBe(403);
    const open = (await admin.http.get('/admin/appeals')).body as { appeals: AppealView[] };
    const appeal = open.appeals.find((a) => a.sanctionId === sanctionId)!;
    expect(appeal.username).toBe(p.name);
    expect(
      (await restrictMod.http.post(`/admin/appeals/${appeal.id}/decide`, { accept: true })).status,
    ).toBe(403);
    const decided = await admin.http.post(`/admin/appeals/${appeal.id}/decide`, {
      accept: true,
      note: 'fair',
    });
    expect((decided.body as { appeal: AppealView }).appeal).toMatchObject({
      status: 'accepted',
      decision: 'fair',
    });
    expect(
      (await admin.http.post(`/admin/appeals/${appeal.id}/decide`, { accept: false })).status,
    ).toBe(404);
    expect((await p.http.get('/friends')).status).toBe(200);
    const notice = (await p.http.get('/me/restrictions')).body as { sanctions: SanctionView[] };
    expect(notice.sanctions[0]).toMatchObject({ active: false, appeal: { status: 'accepted' } });
    expect(await audited('appeal_accepted', p.name)).toBe(1);
  });

  it('closes after 14 days unless the Admin sets a later deadline; rejecting keeps it', async () => {
    const p = await person();
    const given = await admin.http.post('/admin/sanctions', {
      username: p.name,
      type: 'ban',
      reason: 'x',
    });
    const sanctionId = (given.body as { sanction: SanctionView }).sanction.id;
    t.clock.advance(15 * DAY);
    expect((await p.http.post('/appeals', { sanctionId, text: 'late' })).body).toEqual({
      code: 'APPEAL_CLOSED',
    });
    const deadline = new Date(t.clock.now() + DAY).toISOString();
    const restrictMod = await mod('restrict');
    expect(
      (await restrictMod.http.patch(`/admin/sanctions/${sanctionId}/appeal-deadline`, { deadline }))
        .status,
    ).toBe(403);
    expect(
      (await admin.http.patch(`/admin/sanctions/${sanctionId}/appeal-deadline`, { deadline }))
        .status,
    ).toBe(200);
    const sent = await p.http.post('/appeals', { sanctionId, text: 'please' });
    const id = (sent.body as { appeal: AppealView }).appeal.id;
    await admin.http.post(`/admin/appeals/${id}/decide`, { accept: false });
    expect((await p.http.get('/friends')).status).toBe(403);
    expect(await audited('appeal_rejected', p.name)).toBe(1);
  });
});

describe('message removal and evidence (F-04, F-03)', () => {
  it('a chat Moderator hides a message for both; staff still read it from the report (audited)', async () => {
    const [a, b] = [await person(), await person()];
    await befriend(a, b);
    const sent = await a.http.post('/chat/messages', { to: b.name, text: 'nasty words' });
    const msg = (sent.body as { message: ChatMessage }).message;
    expect(msg.removed).toBe(false);
    const reportsOnly = await mod('reports');
    expect((await reportsOnly.http.request('DELETE', `/admin/messages/${msg.id}`)).status).toBe(
      403,
    );
    const chatMod = await mod('chat');
    const res = await chatMod.http.request('DELETE', `/admin/messages/${msg.id}`);
    expect((res.body as { message: ChatMessage }).message).toMatchObject({
      removed: true,
      text: null,
    });
    expect((await chatMod.http.request('DELETE', `/admin/messages/${msg.id}`)).status).toBe(404);
    await until(() => b.updates.some((m) => m.id === msg.id && m.removed));
    const page = (await b.http.get(`/chat/direct/${a.name}`)).body as { messages: ChatMessage[] };
    expect(page.messages.find((m) => m.id === msg.id)).toMatchObject({ removed: true, text: null });
    expect((await a.http.patch(`/chat/messages/${msg.id}`, { text: 'nice' })).status).toBe(404);
    expect(await audited('message_removed', a.name)).toBe(1);

    await b.http.post('/reports', { username: a.name, reason: 'abuse' });
    const list = (await reportsOnly.http.get('/admin/reports')).body as { reports: ReportView[] };
    const report = list.reports.find((r) => r.target === a.name)!;
    const evidence = (await reportsOnly.http.get(`/admin/reports/${report.id}/messages`)).body as {
      messages: { text: string; removed: boolean; from: string }[];
    };
    expect(evidence.messages).toContainEqual(
      expect.objectContaining({ text: 'nasty words', removed: true, from: a.name }),
    );
    expect(await audited('messages_viewed', a.name)).toBe(1);
    // Only staff with "reports" read evidence.
    expect((await chatMod.http.get(`/admin/reports/${report.id}/messages`)).status).toBe(403);
    expect(
      (
        await t.database.db.execute(
          sql`select count(*)::int as n from messages where id = ${msg.id} and removed_by is not null`,
        )
      ).rows[0],
    ).toEqual({ n: 1 });
  });
});
