import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { eq } from 'drizzle-orm';
import {
  CHAT_EDIT_WINDOW_MS,
  CHAT_PAGE_SIZE,
  CHAT_RATE,
  CHAT_RECALL_WINDOW_MS,
  type ChatMessage,
  type ChatPage,
} from '@chess/shared';
import { messageEdits, messages, users } from '../src/db/schema.js';
import { createTestApp, type TestApp } from './helpers/app.js';
import { Player, listen, startMatch } from './helpers/socket.js';

// PLAN-M6 M6.5: chat in a match and between friends (E-06).
let t: TestApp;
let url: string;
const players: Player[] = [];
beforeAll(async () => {
  t = await createTestApp();
  url = await listen(t);
});
afterAll(async () => {
  for (const p of players) p.close();
  await t?.close();
});

type Chatter = Player & { got: ChatMessage[]; updates: ChatMessage[]; typing: unknown[] };
function track(p: Player): Chatter {
  const c = p as Chatter;
  c.got = [];
  c.updates = [];
  c.typing = [];
  p.socket.on('chat:message', (m) => c.got.push(m));
  p.socket.on('chat:update', (m) => c.updates.push(m));
  p.socket.on('chat:typing', (x) => c.typing.push(x));
  players.push(p);
  return c;
}
let n = 0;
async function chatter(): Promise<Chatter> {
  return track(await Player.create(t, url, `ch_${n++}`));
}
async function befriend(a: Player, b: Player): Promise<void> {
  await a.http.post('/friends/requests', { username: b.name });
  expect((await b.http.post('/friends/requests', { username: a.name })).body).toEqual({
    status: 'accepted',
  });
}
const until = async (check: () => boolean): Promise<void> => {
  for (let i = 0; i < 200 && !check(); i++) await new Promise((r) => setTimeout(r, 10));
  expect(check()).toBe(true);
};
async function send(p: Player, body: object): Promise<ChatMessage> {
  const res = await p.http.post('/chat/messages', body);
  expect(res.status).toBe(201);
  return (res.body as { message: ChatMessage }).message;
}
/** Lets the limiter window pass (5 messages per 5 s). */
const pause = () => t.clock.advance(CHAT_RATE.windowMs);

describe('match chat', () => {
  it('only the two players; realtime to both; bots and outsiders refused', async () => {
    const [w, b] = await startMatch(t, url, [`ch_${n++}`, `ch_${n++}`], { laws: false });
    const cw = track(w);
    const cb = track(b);
    const m = await send(w, { matchId: w.matchId, text: '  chúc may mắn 🍀  ' });
    expect(m).toMatchObject({ text: 'chúc may mắn 🍀', matchId: w.matchId, status: 'delivered' });
    await until(() => cb.got.length === 1 && cw.got.length === 1);
    expect(cb.got[0]!.id).toBe(m.id);
    const history = (await b.http.get(`/chat/match/${w.matchId}`)).body as ChatPage;
    expect(history.messages.map((x) => x.text)).toEqual(['chúc may mắn 🍀']);

    const outsider = await chatter();
    expect(
      (await outsider.http.post('/chat/messages', { matchId: w.matchId, text: 'hi' })).status,
    ).toBe(404);
    expect((await outsider.http.get(`/chat/match/${w.matchId}`)).status).toBe(404);

    // Typing goes to the opponent only.
    expect(await w.emit('chat:typing', { matchId: w.matchId })).toEqual({ ok: true });
    await until(() => cb.typing.length === 1);
    expect(cb.typing[0]).toEqual({ from: w.name, matchId: w.matchId });
    expect(cw.typing).toEqual([]);
    expect(await outsider.emit('chat:typing', { matchId: w.matchId })).toMatchObject({ ok: false });
  });

  it('no chat with a computer opponent', async () => {
    const p = await chatter();
    const res = await p.http.post('/ai-matches', {
      level: 'easy',
      timeControl: { initialMs: 300_000, incrementMs: 0 },
      colorPref: 'white',
      laws: false,
    });
    expect(res.status).toBe(201);
    const { matchId } = res.body as { matchId: string };
    expect((await p.http.post('/chat/messages', { matchId, text: 'hello' })).body).toEqual({
      code: 'FORBIDDEN',
    });
  });
});

describe('direct messages', () => {
  it('friends only; sent → delivered → read with updates to the sender; unread counts', async () => {
    const a = await chatter();
    const b = await chatter();
    expect((await a.http.post('/chat/messages', { to: b.name, text: 'hi' })).body).toEqual({
      code: 'NOT_FRIENDS',
    });
    await befriend(a, b);
    b.close(); // offline: the message is only "sent"
    const m = await send(a, { to: b.name, text: 'xin chào' });
    expect(m.status).toBe('sent');
    pause();
    const m2 = await send(a, { to: b.name, text: 'second' });
    const unread = (await b.http.get('/chat/unread')).body as { unread: unknown[] };
    expect(unread.unread).toEqual([{ username: a.name, count: 2 }]);

    // b opens the conversation: delivered; the sender hears about it.
    const page = (await b.http.get(`/chat/direct/${a.name}`)).body as ChatPage;
    expect(page.messages.map((x) => [x.text, x.from.username])).toEqual([
      ['xin chào', a.name],
      ['second', a.name],
    ]);
    await until(() => a.updates.filter((u) => u.status === 'delivered').length === 2);
    expect((await b.http.post(`/chat/direct/${a.name}/read`)).status).toBe(204);
    await until(() => a.updates.some((u) => u.id === m2.id && u.status === 'read'));
    expect(((await b.http.get('/chat/unread')).body as { unread: unknown[] }).unread).toEqual([]);
  });

  it('edit within 15 minutes (history kept), recall within 2 minutes (text hidden)', async () => {
    const a = await chatter();
    const b = await chatter();
    await befriend(a, b);
    pause();
    const m = await send(a, { to: b.name, text: 'helo' });
    const edited = await a.http.patch(`/chat/messages/${m.id}`, { text: 'hello' });
    expect((edited.body as { message: ChatMessage }).message).toMatchObject({ text: 'hello' });
    expect((edited.body as { message: ChatMessage }).message.editedAt).not.toBeNull();
    await until(() => b.updates.some((u) => u.id === m.id && u.text === 'hello'));
    const edits = await t.database.db
      .select()
      .from(messageEdits)
      .where(eq(messageEdits.messageId, m.id));
    expect(edits.map((e) => e.body)).toEqual(['helo']);
    // Only the sender may edit or recall.
    expect((await b.http.patch(`/chat/messages/${m.id}`, { text: 'x' })).status).toBe(404);
    expect((await b.http.post(`/chat/messages/${m.id}/recall`)).status).toBe(404);

    const r = await send(a, { to: b.name, text: 'oops' });
    const recalled = await a.http.post(`/chat/messages/${r.id}/recall`);
    expect((recalled.body as { message: ChatMessage }).message).toMatchObject({
      text: null,
      recalled: true,
    });
    const page = (await b.http.get(`/chat/direct/${a.name}`)).body as ChatPage;
    expect(JSON.stringify(page)).not.toContain('oops');
    const [row] = await t.database.db.select().from(messages).where(eq(messages.id, r.id));
    expect(row!.body).toBe('oops'); // kept internally
    expect((await a.http.patch(`/chat/messages/${r.id}`, { text: 'x' })).body).toEqual({
      code: 'CHAT_RECALLED',
    });

    const late = await send(a, { to: b.name, text: 'late' });
    t.clock.advance(CHAT_RECALL_WINDOW_MS + 1);
    expect((await a.http.post(`/chat/messages/${late.id}/recall`)).body).toEqual({
      code: 'CHAT_RECALL_EXPIRED',
      params: { minutes: 2 },
    });
    t.clock.advance(CHAT_EDIT_WINDOW_MS);
    expect((await a.http.patch(`/chat/messages/${late.id}`, { text: 'x' })).body).toEqual({
      code: 'CHAT_EDIT_EXPIRED',
      params: { minutes: 15 },
    });
  });

  it('5 messages per 5 seconds; empty or too long text refused', async () => {
    const a = await chatter();
    const b = await chatter();
    await befriend(a, b);
    pause();
    for (let i = 0; i < CHAT_RATE.max; i++) await send(a, { to: b.name, text: `m${i}` });
    const limited = await a.http.post('/chat/messages', { to: b.name, text: 'one more' });
    expect(limited.status).toBe(429);
    expect((limited.body as { code: string }).code).toBe('RATE_LIMITED');
    pause();
    await send(a, { to: b.name, text: 'ok again' });
    expect((await a.http.post('/chat/messages', { to: b.name, text: '   ' })).status).toBe(400);
    expect(
      (await a.http.post('/chat/messages', { to: b.name, text: 'x'.repeat(501) })).status,
    ).toBe(400);
  });

  it('pages of 50, newest page first; blocked people cannot read or write', async () => {
    const a = await chatter();
    const b = await chatter();
    await befriend(a, b);
    const [aRow, bRow] = await Promise.all(
      [a.name, b.name].map(async (u) => {
        const [r] = await t.database.db.select().from(users).where(eq(users.username, u));
        return r!;
      }),
    );
    const base = t.clock.now();
    await t.database.db.insert(messages).values(
      Array.from({ length: CHAT_PAGE_SIZE + 5 }, (_, i) => ({
        senderId: aRow!.id,
        recipientId: bRow!.id,
        body: `n${i}`,
        createdAt: new Date(base + i),
      })),
    );
    const first = (await b.http.get(`/chat/direct/${a.name}`)).body as ChatPage;
    expect(first.messages).toHaveLength(CHAT_PAGE_SIZE);
    expect(first.messages[0]!.text).toBe('n5');
    expect(first.messages.at(-1)!.text).toBe(`n${CHAT_PAGE_SIZE + 4}`);
    const older = (await b.http.get(`/chat/direct/${a.name}?before=${first.nextBefore}`))
      .body as ChatPage;
    expect(older.messages.map((m) => m.text)).toEqual(['n0', 'n1', 'n2', 'n3', 'n4']);
    expect(older.nextBefore).toBeNull();

    await b.http.post('/blocks', { username: a.name });
    pause();
    expect((await a.http.post('/chat/messages', { to: b.name, text: 'hi' })).status).toBe(404);
    expect((await a.http.get(`/chat/direct/${b.name}`)).status).toBe(404);
    expect(await a.emit('chat:typing', { to: b.name })).toMatchObject({ ok: false });
  });
});
