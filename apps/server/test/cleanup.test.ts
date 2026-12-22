import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { eq, inArray } from 'drizzle-orm';
import { ENGINE_VERSION } from '@chess/engine';
import { CLEANUP_EVERY_MS, runCleanup, startCleanup } from '../src/admin/cleanup.js';
import { analyses, auditLog, matches, messages, reports, users } from '../src/db/schema.js';
import { Client, createTestApp, type TestApp } from './helpers/app.js';

// PLAN-M7 M7.5: hourly cleanup by retention settings; reported players' messages are kept.
let t: TestApp;
beforeAll(async () => {
  t = await createTestApp();
});
afterAll(async () => {
  await t?.close();
});

const DAY = 24 * 60 * 60 * 1000;
let n = 0;
async function user(): Promise<string> {
  const name = `cl_${n++}`;
  expect((await new Client(t.app).register(name)).status).toBe(201);
  const [u] = await t.database.db.select().from(users).where(eq(users.username, name));
  return u!.id;
}
async function message(from: string, to: string, ageDays: number, matchId: string | null = null) {
  const [m] = await t.database.db
    .insert(messages)
    .values({
      senderId: from,
      recipientId: to,
      matchId,
      body: 'x',
      createdAt: new Date(t.clock.now() - ageDays * DAY),
    })
    .returning({ id: messages.id });
  return m!.id;
}
const exists = async (ids: string[]): Promise<boolean[]> => {
  const rows = await t.database.db
    .select({ id: messages.id })
    .from(messages)
    .where(inArray(messages.id, ids));
  return ids.map((id) => rows.some((r) => r.id === id));
};
const settings = (patch: Record<string, number>) => t.ctx.updateSettings(adminId, patch);
let adminId: string;
beforeAll(async () => {
  adminId = await user();
});

describe('cleanup (F-12)', () => {
  it('keeps everything with retention 0; then deletes old messages by kind', async () => {
    const [a, b] = [await user(), await user()];
    const [match] = await t.database.db
      .insert(matches)
      .values({
        mode: 'friend',
        whiteId: a,
        blackId: b,
        timeControl: { initialMs: 60_000, incrementMs: 0 },
        engineVersion: ENGINE_VERSION,
        rngSeed: 1,
        status: 'finished',
        createdAt: new Date(t.clock.now() - 30 * DAY),
      })
      .returning({ id: matches.id });
    const oldDirect = await message(a, b, 10);
    const newDirect = await message(b, a, 1);
    const oldMatch = await message(a, b, 10, match!.id);
    expect(await runCleanup(t.ctx)).toEqual({ directMessages: 0, matchMessages: 0, analyses: 0 });
    expect(await exists([oldDirect, newDirect, oldMatch])).toEqual([true, true, true]);

    await settings({ directChatRetentionDays: 7 });
    const counts = await runCleanup(t.ctx);
    expect(counts.directMessages).toBeGreaterThanOrEqual(1);
    expect(await exists([oldDirect, newDirect, oldMatch])).toEqual([false, true, true]);
    await settings({ matchChatRetentionDays: 7 });
    await runCleanup(t.ctx);
    expect(await exists([oldMatch])).toEqual([false]);
    const [row] = await t.database.db
      .select()
      .from(auditLog)
      .where(eq(auditLog.action, 'cleanup'))
      .limit(1);
    expect(row!.actorId).toBeNull();
    expect(row!.payload).toHaveProperty('directMessages');
  });

  it('keeps messages to and from a player with an open report until it is closed', async () => {
    const [a, b, c] = [await user(), await user(), await user()];
    await settings({ directChatRetentionDays: 7 });
    const fromReported = await message(a, b, 10);
    const toReported = await message(c, a, 10);
    const other = await message(b, c, 10);
    const [r] = await t.database.db
      .insert(reports)
      .values({ reporterId: b, targetId: a, reason: 'abuse', createdAt: new Date(t.clock.now()) })
      .returning();
    await runCleanup(t.ctx);
    expect(await exists([fromReported, toReported, other])).toEqual([true, true, false]);
    await t.database.db.update(reports).set({ status: 'resolved' }).where(eq(reports.id, r!.id));
    await runCleanup(t.ctx);
    expect(await exists([fromReported, toReported])).toEqual([false, false]);
  });

  it('deletes finished analyses older than the setting, never running ones', async () => {
    const [a, b] = [await user(), await user()];
    const [match] = await t.database.db
      .insert(matches)
      .values({
        mode: 'friend',
        whiteId: a,
        blackId: b,
        timeControl: { initialMs: 60_000, incrementMs: 0 },
        engineVersion: ENGINE_VERSION,
        rngSeed: 1,
        status: 'finished',
        createdAt: new Date(t.clock.now() - 200 * DAY),
      })
      .returning({ id: matches.id });
    const at = (days: number) => new Date(t.clock.now() - days * DAY);
    const rows = await t.database.db
      .insert(analyses)
      .values([
        {
          matchId: match!.id,
          level: 'basic',
          status: 'done',
          engineVersion: ENGINE_VERSION,
          createdAt: at(100),
          finishedAt: at(100),
        },
        {
          matchId: match!.id,
          level: 'advanced',
          status: 'running',
          engineVersion: ENGINE_VERSION,
          createdAt: at(100),
        },
        {
          matchId: match!.id,
          level: 'deep',
          status: 'done',
          engineVersion: ENGINE_VERSION,
          createdAt: at(10),
          finishedAt: at(10),
        },
      ])
      .returning({ id: analyses.id, level: analyses.level });
    expect((await runCleanup(t.ctx)).analyses).toBe(1); // default 90 days
    const left = await t.database.db
      .select({ level: analyses.level })
      .from(analyses)
      .where(
        inArray(
          analyses.id,
          rows.map((r) => r.id),
        ),
      );
    expect(left.map((l) => l.level).sort()).toEqual(['advanced', 'deep']);
  });

  it('runs at start and then every hour on the server clock', async () => {
    const [a, b] = [await user(), await user()];
    await settings({ directChatRetentionDays: 7 });
    const first = await message(a, b, 10);
    const stop = startCleanup(t.ctx, (err) => {
      throw err;
    });
    const wait = async (id: string) => {
      for (let i = 0; i < 100 && (await exists([id]))[0]; i++) {
        await new Promise((r) => setTimeout(r, 20));
      }
    };
    await wait(first);
    expect(await exists([first])).toEqual([false]);
    const second = await message(a, b, 10);
    await new Promise((r) => setTimeout(r, 100));
    expect(await exists([second])).toEqual([true]);
    t.clock.advance(CLEANUP_EVERY_MS);
    await wait(second);
    expect(await exists([second])).toEqual([false]);
    stop();
  });
});
