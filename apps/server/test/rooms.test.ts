import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { sql } from 'drizzle-orm';
import { ROOM_TTL_MS } from '@chess/shared';
import { Client, createTestApp, type TestApp } from './helpers/app.js';

let t: TestApp;
beforeAll(async () => {
  t = await createTestApp({ rooms: { max: 8, timeWindow: 60_000 } });
});
afterAll(async () => {
  await t?.close();
});

let n = 0;
async function user(): Promise<Client> {
  const c = new Client(t.app);
  expect((await c.register(`room_user_${n++}`)).status).toBe(201);
  return c;
}

const body = (over: object = {}) => ({
  timeControl: { initialMs: 300_000, incrementMs: 3_000 },
  colorPref: 'black',
  laws: true,
  ...over,
});

type RoomRes = { room: { code: string; status: string; matchId: string | null } };

describe('rooms', () => {
  it('needs a session', async () => {
    const c = new Client(t.app);
    expect((await c.post('/rooms', body())).body).toEqual({ code: 'UNAUTHORIZED' });
  });

  it('creates a room with an unambiguous 8-character code', async () => {
    const host = await user();
    const res = await host.post('/rooms', body());
    expect(res.status).toBe(201);
    const room = (res.body as RoomRes).room;
    expect(room.code).toMatch(/^[23456789ABCDEFGHJKMNPQRSTVWXYZ]{8}$/);
    expect(room).toMatchObject({ status: 'open', matchId: null, colorPref: 'black', laws: true });
  });

  it('validates the body', async () => {
    const host = await user();
    const bad = await host.post('/rooms', body({ timeControl: { initialMs: 1, incrementMs: 0 } }));
    expect(bad).toMatchObject({ status: 400, body: { code: 'VALIDATION_FAILED' } });
  });

  it('joining creates the match with the colours the host chose; the seed stays secret', async () => {
    const host = await user();
    const guest = await user();
    const { room } = (await host.post('/rooms', body())).body as RoomRes;
    // Codes are case-insensitive for people typing them.
    const res = await guest.post(`/rooms/${room.code.toLowerCase()}/join`);
    expect(res.status).toBe(200);
    const joined = (res.body as RoomRes).room;
    expect(joined.status).toBe('started');
    expect(JSON.stringify(res.body)).not.toMatch(/seed/i);
    const match = await host.get(`/matches/${joined.matchId}`);
    expect(match.status).toBe(200);
    const m = (match.body as { match: Record<string, unknown> }).match;
    expect(m).toMatchObject({ status: 'active', laws: true, result: null });
    expect((m.black as { username: string }).username).toMatch(/^room_user_/);
    expect(m.black).toEqual({ id: expect.any(String), username: expect.any(String) });
    expect(JSON.stringify(m)).not.toMatch(/seed/i);
    const me = (await host.get('/me')).body as { user: { id: string } };
    expect((m.black as { id: string }).id).toBe(me.user.id); // colorPref 'black'
  });

  it('refuses the host, a third player, unknown and expired codes', async () => {
    const host = await user();
    const { room } = (await host.post('/rooms', body())).body as RoomRes;
    expect((await host.post(`/rooms/${room.code}/join`)).body).toEqual({ code: 'ROOM_OWN' });
    await (await user()).post(`/rooms/${room.code}/join`);
    const third = await user();
    expect(await third.post(`/rooms/${room.code}/join`)).toMatchObject({
      status: 409,
      body: { code: 'ROOM_FULL' },
    });
    expect((await third.post('/rooms/ZZZZZZZZ/join')).body).toEqual({ code: 'ROOM_NOT_FOUND' });
    expect((await third.post('/rooms/bad-code!/join')).body).toEqual({ code: 'ROOM_NOT_FOUND' });

    const late = (await host.post('/rooms', body())).body as RoomRes;
    t.clock.advance(ROOM_TTL_MS);
    expect(await third.post(`/rooms/${late.room.code}/join`)).toMatchObject({
      status: 410,
      body: { code: 'ROOM_EXPIRED' },
    });
  });

  it('two guests joining at the same moment: exactly one gets the room', async () => {
    const host = await user();
    const { room } = (await host.post('/rooms', body())).body as RoomRes;
    const [a, b] = await Promise.all([user(), user()]);
    const results = await Promise.all([a, b].map((c) => c.post(`/rooms/${room.code}/join`)));
    expect(results.map((r) => r.status).sort()).toEqual([200, 409]);
    const count = await t.database.db.execute<{ n: number }>(
      sql`select count(*)::int as n from matches m join rooms r on r.match_id = m.id where r.code = ${room.code}`,
    );
    expect(count.rows[0]!.n).toBe(1);
  });

  it('a non-player cannot read a match', async () => {
    const host = await user();
    const { room } = (await host.post('/rooms', body())).body as RoomRes;
    const joined = (await (await user()).post(`/rooms/${room.code}/join`)).body as RoomRes;
    const outsider = await user();
    expect((await outsider.get(`/matches/${joined.room.matchId}`)).body).toEqual({
      code: 'NOT_A_PLAYER',
    });
  });

  it('guessing room codes is rate limited', async () => {
    const guesser = await user();
    const statuses: number[] = [];
    for (let i = 0; i < 10; i++) statuses.push((await guesser.get('/rooms/ABCDEFGH')).status);
    expect(statuses.slice(0, 8).every((s) => s === 404)).toBe(true);
    expect(statuses.at(-1)).toBe(429);
  });
});
