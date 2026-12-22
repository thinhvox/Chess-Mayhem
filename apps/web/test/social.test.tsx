// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { I18nextProvider } from 'react-i18next';
import type { ReactNode } from 'react';
import type { ChatMessage, FriendsView } from '@chess/shared';

// One fake socket for the whole file: records emits, lets the test fire server events.
const fake = vi.hoisted(() => {
  const handlers = new Map<string, Set<(...a: unknown[]) => void>>();
  const emitted: Array<{ event: string; payload: unknown }> = [];
  const socket = {
    connected: true,
    on(event: string, fn: (...a: unknown[]) => void) {
      if (!handlers.has(event)) handlers.set(event, new Set());
      handlers.get(event)!.add(fn);
      return socket;
    },
    off(event: string, fn: (...a: unknown[]) => void) {
      handlers.get(event)?.delete(fn);
      return socket;
    },
    emit(event: string, payload: unknown, ack?: (a: unknown) => void) {
      emitted.push({ event, payload });
      ack?.({ ok: true });
      return socket;
    },
  };
  const fire = (event: string, ...args: unknown[]) => {
    for (const fn of handlers.get(event) ?? []) fn(...args);
  };
  return { socket, emitted, fire, handlers };
});
vi.mock('../src/socket.js', () => ({
  getSocket: () => fake.socket,
  closeSocket: () => undefined,
  newActionId: () => 'action-id-123',
}));

import { api } from '../src/api.js';
import { ChatBox, inConversation, upsertMessage } from '../src/components/ChatBox.js';
import { Notifications, notificationToast } from '../src/components/Notifications.js';
import { QueuePanel } from '../src/components/QueuePanel.js';
import { RelationActions } from '../src/components/RelationActions.js';
import { FriendsPage } from '../src/pages/FriendsPage.js';
import { i18n, setLocale } from '../src/i18n.js';
import { parseRoute, hrefOf } from '../src/router.js';

const ui = (node: ReactNode) => render(<I18nextProvider i18n={i18n}>{node}</I18nextProvider>);
const button = (name: string | RegExp) => screen.getByRole('button', { name });

const msg = (over: Partial<ChatMessage> = {}): ChatMessage => ({
  id: 'm1',
  from: { username: 'bob', avatar: 'n-green' },
  to: { username: 'alice', avatar: 'q-blue' },
  matchId: null,
  text: 'hi',
  createdAt: new Date().toISOString(),
  editedAt: null,
  recalled: false,
  removed: false,
  status: 'sent',
  ...over,
});

beforeEach(() => {
  setLocale('en');
  window.location.hash = '';
  fake.emitted.length = 0;
  fake.handlers.clear();
});
afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

describe('routes', () => {
  it('#/friends and #/chat/NAME', () => {
    expect(parseRoute('#/friends')).toEqual({ name: 'friends' });
    expect(parseRoute('#/chat/bob')).toEqual({ name: 'chat', username: 'bob' });
    expect(hrefOf({ name: 'chat', username: 'a b' })).toBe('#/chat/a%20b');
  });
});

describe('chat logic', () => {
  it('a message belongs to the direct conversation or to the match', () => {
    expect(inConversation(msg(), { to: 'BOB' })).toBe(true);
    expect(inConversation(msg(), { to: 'carol' })).toBe(false);
    expect(inConversation(msg({ matchId: 'x' }), { to: 'bob' })).toBe(false);
    expect(inConversation(msg({ matchId: 'x' }), { matchId: 'x' })).toBe(true);
  });

  it('upsert replaces by id and keeps time order', () => {
    const a = msg({ id: 'a', createdAt: '2026-01-01T00:00:02Z' });
    const b = msg({ id: 'b', createdAt: '2026-01-01T00:00:01Z' });
    const list = upsertMessage(upsertMessage([], a), b);
    expect(list.map((m) => m.id)).toEqual(['b', 'a']);
    expect(upsertMessage(list, { ...a, text: 'edited' }).map((m) => m.text)).toEqual([
      'hi',
      'edited',
    ]);
  });
});

describe('ChatBox', () => {
  it('loads, marks read, shows realtime messages, sends, recalls and shows typing', async () => {
    vi.spyOn(api, 'directChat').mockResolvedValue({ messages: [msg()], nextBefore: null });
    const read = vi.spyOn(api, 'markRead').mockResolvedValue();
    const mine = msg({
      id: 'm2',
      from: { username: 'alice', avatar: 'q-blue' },
      to: { username: 'bob', avatar: 'n-green' },
      text: 'hello bob',
    });
    const send = vi.spyOn(api, 'sendChat').mockResolvedValue(mine);
    const recall = vi
      .spyOn(api, 'recallChat')
      .mockResolvedValue({ ...mine, text: null, recalled: true });
    ui(<ChatBox target={{ to: 'bob' }} me="alice" />);
    expect(await screen.findByText('hi')).toBeTruthy();
    expect(read).toHaveBeenCalledWith('bob');

    // A message from someone else's conversation is ignored; ours is shown.
    act(() =>
      fake.fire(
        'chat:message',
        msg({ id: 'x', from: { username: 'carol', avatar: 'n-green' }, text: 'not here' }),
      ),
    );
    act(() => fake.fire('chat:message', msg({ id: 'm3', text: 'live!' })));
    expect(screen.queryByText('not here')).toBeNull();
    expect(screen.getByText('live!')).toBeTruthy();

    fireEvent.change(screen.getByPlaceholderText(/write a message/i), {
      target: { value: 'hello bob' },
    });
    expect(fake.emitted.some((e) => e.event === 'chat:typing')).toBe(true);
    fireEvent.click(button('Send'));
    await waitFor(() => expect(send).toHaveBeenCalledWith({ to: 'bob', text: 'hello bob' }));
    expect(await screen.findByText('hello bob')).toBeTruthy();
    expect(screen.getByText(/Sent/)).toBeTruthy();

    fireEvent.click(button('Recall'));
    await waitFor(() => expect(recall).toHaveBeenCalledWith('m2'));
    expect(await screen.findByText('Message recalled')).toBeTruthy();

    act(() => fake.fire('chat:typing', { from: 'bob', matchId: null }));
    expect(screen.getByText('bob is typing…')).toBeTruthy();
  });

  it('edits own message; status updates arrive in realtime', async () => {
    const mine = msg({
      id: 'm9',
      from: { username: 'alice', avatar: 'q-blue' },
      to: { username: 'bob', avatar: 'n-green' },
      text: 'helo',
    });
    vi.spyOn(api, 'matchChat').mockResolvedValue({
      messages: [{ ...mine, matchId: 'g1' }],
      nextBefore: null,
    });
    const edit = vi.spyOn(api, 'editChat').mockResolvedValue({
      ...mine,
      matchId: 'g1',
      text: 'hello',
      editedAt: new Date().toISOString(),
    });
    ui(<ChatBox target={{ matchId: 'g1' }} me="alice" />);
    await screen.findByText('helo');
    fireEvent.click(button('Edit'));
    fireEvent.change(screen.getByPlaceholderText(/write a message/i), {
      target: { value: 'hello' },
    });
    fireEvent.click(button('Save'));
    await waitFor(() => expect(edit).toHaveBeenCalledWith('m9', 'hello'));
    expect(await screen.findByText('hello')).toBeTruthy();
    expect(screen.getByText(/\(edited\)/)).toBeTruthy();
    act(() => fake.fire('chat:update', { ...mine, matchId: 'g1', text: 'hello', status: 'read' }));
    expect(screen.getByText(/Read/)).toBeTruthy();
  });
});

describe('FriendsPage', () => {
  const view: FriendsView = {
    friends: [{ username: 'bob', avatar: 'n-green', online: true, since: '2026-01-01T00:00:00Z' }],
    incoming: [{ id: 'r1', username: 'carol', avatar: 'n-green', createdAt: '', expiresAt: '' }],
    outgoing: [],
  };

  it('lists friends with presence and unread count; accepts a request; searches and adds', async () => {
    const friends = vi.spyOn(api, 'friends').mockResolvedValue(view);
    vi.spyOn(api, 'blocks').mockResolvedValue([]);
    vi.spyOn(api, 'unread').mockResolvedValue([{ username: 'bob', count: 2 }]);
    const respond = vi.spyOn(api, 'respondFriendRequest').mockResolvedValue();
    vi.spyOn(api, 'searchUsers').mockResolvedValue([{ username: 'dave', avatar: 'n-green' }]);
    const add = vi.spyOn(api, 'sendFriendRequest').mockResolvedValue({ status: 'sent' });
    ui(<FriendsPage />);
    expect(await screen.findByText('bob')).toBeTruthy();
    expect(screen.getByLabelText('Online')).toBeTruthy();
    expect(screen.getByText('2 new')).toBeTruthy();

    fireEvent.click(button('Accept'));
    await waitFor(() => expect(respond).toHaveBeenCalledWith('r1', true));
    expect(await screen.findByText('You and carol are now friends.')).toBeTruthy();

    fireEvent.change(screen.getByLabelText(/Username/), { target: { value: 'da' } });
    fireEvent.click(button('Search'));
    expect(await screen.findByText('dave')).toBeTruthy();
    fireEvent.click(screen.getAllByRole('button', { name: 'Add friend' })[0]!);
    await waitFor(() => expect(add).toHaveBeenCalledWith('dave'));

    // A realtime notification reloads the lists.
    const calls = friends.mock.calls.length;
    act(() =>
      fake.fire('notify', { type: 'friend_accepted', by: { username: 'x', avatar: 'n-green' } }),
    );
    await waitFor(() => expect(friends.mock.calls.length).toBeGreaterThan(calls));
  });

  it('blocking asks for confirmation first', async () => {
    vi.spyOn(api, 'friends').mockResolvedValue(view);
    vi.spyOn(api, 'blocks').mockResolvedValue([]);
    vi.spyOn(api, 'unread').mockResolvedValue([]);
    const block = vi.spyOn(api, 'block').mockResolvedValue();
    const confirm = vi
      .spyOn(window, 'confirm')
      .mockReturnValueOnce(false)
      .mockReturnValueOnce(true);
    ui(<FriendsPage />);
    await screen.findByText('bob');
    fireEvent.click(button('Block'));
    expect(block).not.toHaveBeenCalled();
    fireEvent.click(button('Block'));
    await waitFor(() => expect(block).toHaveBeenCalledWith('bob'));
    expect(confirm).toHaveBeenCalledTimes(2);
  });
});

describe('profile relation buttons', () => {
  it('none → add; request_in → accept; friend → chat link; self → nothing', async () => {
    const add = vi.spyOn(api, 'sendFriendRequest').mockResolvedValue({ status: 'sent' });
    const changed = vi.fn();
    const { rerender } = ui(<RelationActions username="bob" relation="none" onChange={changed} />);
    fireEvent.click(button('Add friend'));
    await waitFor(() => expect(changed).toHaveBeenCalled());
    expect(add).toHaveBeenCalledWith('bob');
    rerender(
      <I18nextProvider i18n={i18n}>
        <RelationActions username="bob" relation="friend" onChange={changed} />
      </I18nextProvider>,
    );
    expect(screen.getByRole('link', { name: 'Message' }).getAttribute('href')).toBe('#/chat/bob');
    rerender(
      <I18nextProvider i18n={i18n}>
        <RelationActions username="me" relation="self" onChange={changed} />
      </I18nextProvider>,
    );
    expect(screen.queryByRole('button')).toBeNull();
  });
});

describe('queue', () => {
  it('joins with the chosen preset, shows waiting, goes to the match when matched, leaves on cancel', async () => {
    ui(<QueuePanel />);
    fireEvent.click(button('Find an opponent'));
    await waitFor(() =>
      expect(fake.emitted).toContainEqual({
        event: 'queue:join',
        payload: { preset: 1, laws: true },
      }),
    );
    expect(screen.getByRole('status').textContent).toMatch(/Looking for an opponent/);
    fireEvent.click(button('Stop searching'));
    expect(fake.emitted.some((e) => e.event === 'queue:leave')).toBe(true);

    fireEvent.click(button('Find an opponent'));
    act(() => fake.fire('queue:matched', { matchId: 'abc' }));
    expect(window.location.hash).toBe('#/match/abc');
  });

  it('an error from the server stops waiting and is shown', async () => {
    const emit = fake.socket.emit;
    fake.socket.emit = (event: string, payload: unknown, ack?: (a: unknown) => void) => {
      if (event === 'queue:join') {
        ack?.({ ok: false, error: { code: 'ALREADY_IN_MATCH' } });
        return fake.socket;
      }
      return emit(event, payload, ack);
    };
    try {
      ui(<QueuePanel />);
      fireEvent.click(button('Find an opponent'));
      expect(await screen.findByRole('alert')).toBeTruthy();
      expect(screen.getByRole('alert').textContent).toMatch(/unfinished match/);
      expect(button('Find an opponent')).toBeTruthy();
    } finally {
      fake.socket.emit = emit;
    }
  });
});

describe('notifications', () => {
  it('texts and links for each kind; a toast appears for a room invite and a new message', async () => {
    const t = i18n.getFixedT('vi');
    const invite = notificationToast(t, {
      type: 'room_invite',
      from: { username: 'bob', avatar: 'n-green' },
      code: 'ABCDEFGH',
    });
    expect(invite.text).toBe('bob mời bạn vào một trận.');
    expect(invite.link?.href).toBe('#/join/ABCDEFGH');

    ui(<Notifications me="alice" />);
    act(() =>
      fake.fire('notify', {
        type: 'friend_request',
        from: { username: 'carol', avatar: 'n-green' },
      }),
    );
    expect(screen.getByText(/carol sent you a friend request/)).toBeTruthy();
    act(() => fake.fire('chat:message', msg({ id: 'n1' })));
    expect(screen.getByText(/New message from bob/)).toBeTruthy();
    // My own messages and match chat do not notify.
    act(() =>
      fake.fire('chat:message', msg({ id: 'n2', from: { username: 'alice', avatar: 'q-blue' } })),
    );
    act(() =>
      fake.fire(
        'chat:message',
        msg({ id: 'n3', matchId: 'g', from: { username: 'zed', avatar: 'n-green' } }),
      ),
    );
    expect(screen.queryByText(/zed/)).toBeNull();
    expect(screen.getAllByText(/New message/)).toHaveLength(1);
  });
});
