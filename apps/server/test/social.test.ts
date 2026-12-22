import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { eq } from 'drizzle-orm';
import {
  FRIEND_REQUEST_TTL_MS,
  PENDING_REQUEST_LIMIT,
  type BlockView,
  type FriendsView,
  type Notification,
  type ProfileView,
  type SocialUser,
} from '@chess/shared';
import { friendRequests, friendships, securityEvents, users } from '../src/db/schema.js';
import { pairOf } from '../src/social/graph.js';
import { Client, ORIGIN, createTestApp, type TestApp } from './helpers/app.js';
import { listen, openSocket } from './helpers/socket.js';

// PLAN-M6 M6.3: friends, requests, blocking, room invites and notifications (E-04, E-05, E-07).
let t: TestApp;
let url: string;
const sockets: { close(): void }[] = [];
beforeAll(async () => {
  t = await createTestApp();
  url = await listen(t);
});
afterAll(async () => {
  for (const s of sockets) s.close();
  await t?.close();
});

let n = 0;
interface Person {
  readonly c: Client;
  readonly name: string;
}
async function person(prefix = 'so'): Promise<Person> {
  const c = new Client(t.app);
  const name = `${prefix}_${n++}`;
  expect((await c.register(name)).status).toBe(201);
  return { c, name };
}
async function friends(p: Person): Promise<FriendsView> {
  const res = await p.c.get('/friends');
  expect(res.status).toBe(200);
  return res.body as FriendsView;
}
async function idOf(username: string): Promise<string> {
  const [row] = await t.database.db.select().from(users).where(eq(users.username, username));
  return row!.id;
}
const names = (list: readonly SocialUser[]) => list.map((u) => u.username);
async function befriend(a: Person, b: Person): Promise<void> {
  expect((await a.c.post('/friends/requests', { username: b.name })).body).toEqual({
    status: 'sent',
  });
  expect((await b.c.post('/friends/requests', { username: a.name })).body).toEqual({
    status: 'accepted',
  });
}
/** Opens a socket for the person and records every notification. */
async function inbox(p: Person): Promise<Notification[]> {
  const got: Notification[] = [];
  const cookie = [...p.c.cookies].map(([k, v]) => `${k}=${v}`).join('; ');
  const r = await openSocket(url, { cookie, origin: ORIGIN });
  if (!('socket' in r)) throw new Error(r.error);
  r.socket.on('notify', (x) => got.push(x));
  sockets.push(r.socket);
  return got;
}
const until = async (check: () => boolean): Promise<void> => {
  for (let i = 0; i < 100 && !check(); i++) await new Promise((r) => setTimeout(r, 10));
  expect(check()).toBe(true);
};

describe('friend requests (E-04)', () => {
  it('send, list both ways, accept with a notification; online dot follows the socket', async () => {
    const a = await person();
    const b = await person();
    const aInbox = await inbox(a);
    const bInbox = await inbox(b);
    expect((await a.c.post('/friends/requests', { username: b.name.toUpperCase() })).body).toEqual({
      status: 'sent',
    });
    await until(() => bInbox.length === 1);
    expect(bInbox[0]).toMatchObject({ type: 'friend_request', from: { username: a.name } });
    // Sending twice changes nothing.
    expect((await a.c.post('/friends/requests', { username: b.name })).body).toEqual({
      status: 'sent',
    });
    expect(names((await friends(a)).outgoing)).toEqual([b.name]);
    const incoming = (await friends(b)).incoming;
    expect(names(incoming)).toEqual([a.name]);
    const profile = (await a.c.get(`/users/${b.name}`)).body as { profile: ProfileView };
    expect(profile.profile.relation).toBe('request_out');

    expect(
      (await b.c.post(`/friends/requests/${incoming[0]!.id}/respond`, { accept: true })).status,
    ).toBe(204);
    await until(() => aInbox.length === 1);
    expect(aInbox[0]).toMatchObject({ type: 'friend_accepted', by: { username: b.name } });
    const fa = await friends(a);
    expect(fa.friends.map((f) => [f.username, f.online])).toEqual([[b.name, true]]);
    expect(fa.outgoing).toEqual([]);
    expect(
      ((await b.c.get(`/users/${a.name}`)).body as { profile: ProfileView }).profile.relation,
    ).toBe('friend');
    expect((await a.c.post('/friends/requests', { username: b.name })).status).toBe(409);

    const c = await person();
    await befriend(a, c);
    const list = (await friends(a)).friends;
    expect(list.find((f) => f.username === c.name)?.online).toBe(false);
  });

  it('asking someone who asked me accepts at once; decline and cancel delete the request', async () => {
    const a = await person();
    const b = await person();
    await befriend(a, b);
    expect(names((await friends(b)).friends)).toEqual([a.name]);

    const c = await person();
    await a.c.post('/friends/requests', { username: c.name });
    const req = (await friends(c)).incoming[0]!;
    // Only the recipient may answer, only the sender may cancel.
    expect((await a.c.post(`/friends/requests/${req.id}/respond`, { accept: true })).status).toBe(
      404,
    );
    expect((await c.c.del(`/friends/requests/${req.id}`)).status).toBe(404);
    expect((await c.c.post(`/friends/requests/${req.id}/respond`, { accept: false })).status).toBe(
      204,
    );
    expect((await friends(a)).outgoing).toEqual([]);
    expect(names((await friends(c)).friends)).toEqual([]);

    await a.c.post('/friends/requests', { username: c.name });
    const again = (await friends(a)).outgoing[0]!;
    expect((await a.c.del(`/friends/requests/${again.id}`)).status).toBe(204);
    expect((await friends(c)).incoming).toEqual([]);
  });

  it('unfriend; self, bots and unknown users are refused', async () => {
    const a = await person();
    const b = await person();
    await befriend(a, b);
    expect((await b.c.del(`/friends/${a.name}`)).status).toBe(204);
    expect((await friends(a)).friends).toEqual([]);
    expect((await b.c.del(`/friends/${a.name}`)).body).toEqual({ code: 'NOT_FRIENDS' });
    expect((await a.c.post('/friends/requests', { username: a.name })).body).toEqual({
      code: 'SELF_NOT_ALLOWED',
    });
    expect((await a.c.post('/friends/requests', { username: 'cpu_easy' })).status).toBe(404);
    expect((await a.c.post('/friends/requests', { username: 'nobody_here' })).status).toBe(404);
  });

  it('requests expire after 30 days and can then be sent again', async () => {
    const a = await person();
    const b = await person();
    await a.c.post('/friends/requests', { username: b.name });
    // Age the request in the database (moving the clock 30 days would also end the sessions).
    await t.database.db
      .update(friendRequests)
      .set({ expiresAt: new Date(t.clock.now() - 1) })
      .where(eq(friendRequests.toId, await idOf(b.name)));
    expect((await friends(b)).incoming).toEqual([]);
    expect((await friends(a)).outgoing).toEqual([]);
    expect((await a.c.post('/friends/requests', { username: b.name })).body).toEqual({
      status: 'sent',
    });
    expect(names((await friends(b)).incoming)).toEqual([a.name]);
  });

  it(`at most ${PENDING_REQUEST_LIMIT} pending requests sent; the friend limit is checked`, async () => {
    const a = await person();
    const [me] = await t.database.db.select().from(users).where(eq(users.username, a.name));
    // Fill the pending list directly (registering 50 users would hit the IP limit).
    const now = t.clock.now();
    const fakes = await t.database.db
      .insert(users)
      .values(
        Array.from({ length: PENDING_REQUEST_LIMIT + 200 }, (_, i) => ({
          username: `fake_${n}_${i}`,
          passwordHash: '!',
          createdAt: new Date(now),
        })),
      )
      .returning({ id: users.id });
    n++;
    await t.database.db.insert(friendRequests).values(
      fakes.slice(0, PENDING_REQUEST_LIMIT).map((f) => ({
        fromId: me!.id,
        toId: f.id,
        createdAt: new Date(now),
        expiresAt: new Date(now + FRIEND_REQUEST_TTL_MS),
      })),
    );
    const b = await person();
    expect((await a.c.post('/friends/requests', { username: b.name })).body).toEqual({
      code: 'FRIEND_REQUEST_LIMIT',
      params: { max: PENDING_REQUEST_LIMIT },
    });
    // b has 200 friends: accepting a's request is refused.
    await t.database.db.delete(friendRequests).where(eq(friendRequests.fromId, me!.id));
    const [bRow] = await t.database.db.select().from(users).where(eq(users.username, b.name));
    await t.database.db.insert(friendships).values(
      fakes.slice(PENDING_REQUEST_LIMIT).map((f) => ({
        ...pairOf(bRow!.id, f.id),
        createdAt: new Date(now),
      })),
    );
    await a.c.post('/friends/requests', { username: b.name });
    const req = (await friends(b)).incoming[0]!;
    expect((await b.c.post(`/friends/requests/${req.id}/respond`, { accept: true })).body).toEqual({
      code: 'FRIEND_LIMIT',
      params: { max: 200 },
    });
  });
});

describe('search', () => {
  it('prefix, case-insensitive, at most 10, without me, bots or LIKE wildcards', async () => {
    const a = await person('sx');
    await person('sx');
    await person('sx');
    const res = await a.c.get('/users/search?q=SX_');
    const found = names((res.body as { users: SocialUser[] }).users);
    expect(found.length).toBe(2);
    expect(found).not.toContain(a.name);
    expect(found.every((u) => u.startsWith('sx_'))).toBe(true);
    // "_" is a literal, not a wildcard: "s_" must not match "sx_…".
    expect(((await a.c.get('/users/search?q=s_')).body as { users: SocialUser[] }).users).toEqual(
      [],
    );
    expect(((await a.c.get('/users/search?q=cpu')).body as { users: SocialUser[] }).users).toEqual(
      [],
    );
    expect((await a.c.get('/users/search?q=s')).status).toBe(400);
    expect((await new Client(t.app).get('/users/search?q=sx')).status).toBe(401);
  });
});

describe('blocking (E-05, SPEC §34)', () => {
  it('ends friendship and requests, hides profile/search/requests both ways, silently, logged', async () => {
    const a = await person('bl');
    const b = await person('bl');
    const bInbox = await inbox(b);
    await befriend(a, b);
    const c = await person('bl');
    await c.c.post('/friends/requests', { username: a.name });
    await until(() => bInbox.length === 1); // the friend request
    bInbox.length = 0; // from here on b must hear nothing

    expect((await a.c.post('/blocks', { username: b.name })).status).toBe(204);
    expect((await a.c.post('/blocks', { username: b.name })).status).toBe(204); // idempotent
    expect((await friends(a)).friends).toEqual([]);
    expect((await friends(b)).friends).toEqual([]);
    expect(
      ((await a.c.get('/blocks')).body as { blocks: BlockView[] }).blocks.map((x) => x.username),
    ).toEqual([b.name]);
    expect(((await b.c.get('/blocks')).body as { blocks: BlockView[] }).blocks).toEqual([]);

    for (const [x, y] of [
      [a, b],
      [b, a],
    ] as const) {
      expect((await x.c.get(`/users/${y.name}`)).status).toBe(404);
      expect((await x.c.get(`/users/${y.name}/matches`)).status).toBe(404);
      expect((await x.c.post('/friends/requests', { username: y.name })).status).toBe(404);
      const found = (await x.c.get(`/users/search?q=${y.name}`)).body as { users: SocialUser[] };
      expect(found.users).toEqual([]);
    }
    expect(bInbox).toEqual([]);
    // Other relations are untouched.
    expect(names((await friends(a)).incoming)).toEqual([c.name]);

    const [aRow] = await t.database.db.select().from(users).where(eq(users.username, a.name));
    const events = await t.database.db
      .select()
      .from(securityEvents)
      .where(eq(securityEvents.userId, aRow!.id));
    expect(events.map((e) => e.type)).toEqual(['block']);

    // Unblocking does not restore the friendship.
    expect((await a.c.del(`/blocks/${b.name}`)).status).toBe(204);
    expect((await friends(a)).friends).toEqual([]);
    expect((await a.c.get(`/users/${b.name}`)).status).toBe(200);
    const after = await t.database.db
      .select()
      .from(securityEvents)
      .where(eq(securityEvents.userId, aRow!.id));
    expect(after.map((e) => e.type).sort()).toEqual(['block', 'unblock']);
  });

  it('a blocked user cannot join the room of the one who blocked them', async () => {
    const host = await person('bl');
    const guest = await person('bl');
    await host.c.post('/blocks', { username: guest.name });
    const room = (
      await host.c.post('/rooms', {
        timeControl: { initialMs: 300_000, incrementMs: 0 },
        colorPref: 'white',
        laws: false,
      })
    ).body as { room: { code: string } };
    expect((await guest.c.post(`/rooms/${room.room.code}/join`)).body).toEqual({
      code: 'ROOM_NOT_FOUND',
    });
    await host.c.del(`/blocks/${guest.name}`);
    expect((await guest.c.post(`/rooms/${room.room.code}/join`)).status).toBe(200);
  });

  it('deleting an account erases its friends, requests and blocks', async () => {
    const a = await person('bl');
    const b = await person('bl');
    await befriend(a, b);
    await a.c.post('/blocks', { username: (await person('bl')).name });
    expect((await a.c.post('/account/delete', { password: 'correct horse' })).status).toBe(204);
    expect((await friends(b)).friends).toEqual([]);
    const [aRow] = await t.database.db.select().from(users).where(eq(users.status, 'deleted'));
    expect(aRow).toBeDefined();
    const left = await t.database.db.select().from(friendships);
    expect(left.some((f) => f.userLow === aRow!.id || f.userHigh === aRow!.id)).toBe(false);
  });
});

describe('room invites (E-04, E-07)', () => {
  it('only to a friend, only for my own open room; the friend gets a notification', async () => {
    const host = await person('ri');
    const friend = await person('ri');
    const stranger = await person('ri');
    await befriend(host, friend);
    const fInbox = await inbox(friend);
    const room = (
      await host.c.post('/rooms', {
        timeControl: { initialMs: 300_000, incrementMs: 0 },
        colorPref: 'random',
        laws: true,
      })
    ).body as { room: { code: string } };
    const code = room.room.code;
    expect((await host.c.post(`/friends/${friend.name}/invite`, { code })).status).toBe(204);
    await until(() => fInbox.length === 1);
    expect(fInbox[0]).toEqual({
      type: 'room_invite',
      from: { username: host.name, avatar: 'n-green' },
      code,
    });
    expect((await host.c.post(`/friends/${stranger.name}/invite`, { code })).body).toEqual({
      code: 'NOT_FRIENDS',
    });
    // Someone else's room.
    expect((await friend.c.post(`/friends/${host.name}/invite`, { code })).body).toEqual({
      code: 'ROOM_NOT_FOUND',
    });
    expect((await host.c.post(`/friends/${friend.name}/invite`, { code: 'ZZZZZZZZ' })).status).toBe(
      404,
    );
  });
});
