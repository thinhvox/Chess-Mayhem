import {
  API_PREFIX,
  type AccountSettings,
  type BlockView,
  type ChatMessage,
  type ChatPage,
  type FriendRequestResult,
  type FriendsView,
  type SendChatBody,
  type SocialUser,
  type UnreadCount,
  type MatchHistoryPage,
  type ProfileView,
  type ReplayView,
  type SessionView,
  type SettingsPatch,
  isErrorCode,
  type CreateAiMatchBody,
  type CreateRoomBody,
  type ErrorCode,
  type MatchSummary,
  type RoomView,
  type UserView,
} from '@chess/shared';

/** A failed request: `code` is translated with `errors.<code>`. */
export class ApiFailure extends Error {
  constructor(
    readonly code: ErrorCode | 'NETWORK',
    readonly params: Record<string, string | number> = {},
  ) {
    super(code);
  }
}

let csrfToken: string | null = null;

async function csrf(): Promise<string> {
  csrfToken ??= ((await send('GET', '/csrf')) as { token: string }).token;
  return csrfToken;
}

type Method = 'GET' | 'POST' | 'PATCH' | 'DELETE';

async function send(method: Method, path: string, body?: unknown): Promise<unknown> {
  const headers: Record<string, string> = {};
  if (method !== 'GET') headers['x-csrf-token'] = await csrf();
  if (body !== undefined) headers['content-type'] = 'application/json';
  let res: Response;
  try {
    res = await fetch(`${API_PREFIX}${path}`, {
      method,
      headers,
      credentials: 'same-origin',
      ...(body !== undefined && { body: JSON.stringify(body) }),
    });
  } catch {
    throw new ApiFailure('NETWORK');
  }
  if (res.status === 204) return undefined;
  const data = (await res.json().catch(() => ({}))) as {
    code?: string;
    params?: Record<string, string | number>;
  };
  if (!res.ok) {
    if (data.code === 'FORBIDDEN') csrfToken = null; // token lost (cookie cleared): fetch again
    throw new ApiFailure(
      data.code && isErrorCode(data.code) ? data.code : 'INTERNAL_ERROR',
      data.params,
    );
  }
  return data;
}

export const api = {
  async me(): Promise<UserView | null> {
    try {
      return ((await send('GET', '/me')) as { user: UserView }).user;
    } catch (err) {
      if (err instanceof ApiFailure && err.code === 'UNAUTHORIZED') return null;
      throw err;
    }
  },
  /** The recovery codes are returned once, at registration (PLAN-M5 C-01). */
  async register(
    username: string,
    password: string,
  ): Promise<{ user: UserView; recoveryCodes: string[] }> {
    return (await send('POST', '/auth/register', { username, password })) as {
      user: UserView;
      recoveryCodes: string[];
    };
  },
  async recover(username: string, code: string, newPassword: string): Promise<UserView> {
    return (
      (await send('POST', '/auth/recover', { username, code, newPassword })) as {
        user: UserView;
      }
    ).user;
  },
  async login(username: string, password: string): Promise<UserView> {
    return ((await send('POST', '/auth/login', { username, password })) as { user: UserView }).user;
  },
  async logout(): Promise<void> {
    await send('POST', '/auth/logout');
  },
  async createRoom(body: CreateRoomBody): Promise<RoomView> {
    return ((await send('POST', '/rooms', body)) as { room: RoomView }).room;
  },
  async createAiMatch(body: CreateAiMatchBody): Promise<string> {
    return ((await send('POST', '/ai-matches', body)) as { matchId: string }).matchId;
  },
  async room(code: string): Promise<RoomView> {
    return ((await send('GET', `/rooms/${encodeURIComponent(code)}`)) as { room: RoomView }).room;
  },
  async joinRoom(code: string): Promise<RoomView> {
    return ((await send('POST', `/rooms/${encodeURIComponent(code)}/join`)) as { room: RoomView })
      .room;
  },
  async changePassword(currentPassword: string, newPassword: string): Promise<void> {
    await send('POST', '/account/password', { currentPassword, newPassword });
  },
  async sessions(): Promise<SessionView[]> {
    return ((await send('GET', '/account/sessions')) as { sessions: SessionView[] }).sessions;
  },
  async revokeSession(id: string): Promise<void> {
    await send('DELETE', `/account/sessions/${encodeURIComponent(id)}`);
  },
  async revokeOtherSessions(): Promise<void> {
    await send('POST', '/account/sessions/revoke-others');
  },
  async recoveryCodesLeft(): Promise<number> {
    return ((await send('GET', '/account/recovery-codes')) as { remaining: number }).remaining;
  },
  async newRecoveryCodes(password: string): Promise<string[]> {
    return (
      (await send('POST', '/account/recovery-codes', { password })) as {
        recoveryCodes: string[];
      }
    ).recoveryCodes;
  },
  async settings(): Promise<AccountSettings> {
    return ((await send('GET', '/account/settings')) as { settings: AccountSettings }).settings;
  },
  async updateSettings(patch: SettingsPatch): Promise<AccountSettings> {
    return ((await send('PATCH', '/account/settings', patch)) as { settings: AccountSettings })
      .settings;
  },
  async exportData(): Promise<unknown> {
    return send('GET', '/account/export');
  },
  async deleteAccount(password: string): Promise<void> {
    await send('POST', '/account/delete', { password });
  },
  async profile(username: string): Promise<ProfileView> {
    return (
      (await send('GET', `/users/${encodeURIComponent(username)}`)) as {
        profile: ProfileView;
      }
    ).profile;
  },
  async history(username: string, page: number): Promise<MatchHistoryPage> {
    return (await send(
      'GET',
      `/users/${encodeURIComponent(username)}/matches?page=${page}`,
    )) as MatchHistoryPage;
  },
  async replay(id: string): Promise<ReplayView> {
    return (
      (await send('GET', `/matches/${encodeURIComponent(id)}/replay`)) as {
        replay: ReplayView;
      }
    ).replay;
  },
  async match(id: string): Promise<MatchSummary> {
    return ((await send('GET', `/matches/${encodeURIComponent(id)}`)) as { match: MatchSummary })
      .match;
  },
  // PLAN-M6 E-04, E-05: friends and blocking.
  async searchUsers(q: string): Promise<SocialUser[]> {
    return (
      (await send('GET', `/users/search?q=${encodeURIComponent(q)}`)) as { users: SocialUser[] }
    ).users;
  },
  async friends(): Promise<FriendsView> {
    return (await send('GET', '/friends')) as FriendsView;
  },
  async sendFriendRequest(username: string): Promise<FriendRequestResult> {
    return (await send('POST', '/friends/requests', { username })) as FriendRequestResult;
  },
  async respondFriendRequest(id: string, accept: boolean): Promise<void> {
    await send('POST', `/friends/requests/${encodeURIComponent(id)}/respond`, { accept });
  },
  async cancelFriendRequest(id: string): Promise<void> {
    await send('DELETE', `/friends/requests/${encodeURIComponent(id)}`);
  },
  async unfriend(username: string): Promise<void> {
    await send('DELETE', `/friends/${encodeURIComponent(username)}`);
  },
  async inviteToRoom(username: string, code: string): Promise<void> {
    await send('POST', `/friends/${encodeURIComponent(username)}/invite`, { code });
  },
  async blocks(): Promise<BlockView[]> {
    return ((await send('GET', '/blocks')) as { blocks: BlockView[] }).blocks;
  },
  async block(username: string): Promise<void> {
    await send('POST', '/blocks', { username });
  },
  async unblock(username: string): Promise<void> {
    await send('DELETE', `/blocks/${encodeURIComponent(username)}`);
  },
  // PLAN-M6 E-06: chat.
  async sendChat(body: SendChatBody): Promise<ChatMessage> {
    return ((await send('POST', '/chat/messages', body)) as { message: ChatMessage }).message;
  },
  async editChat(id: string, text: string): Promise<ChatMessage> {
    return (
      (await send('PATCH', `/chat/messages/${encodeURIComponent(id)}`, { text })) as {
        message: ChatMessage;
      }
    ).message;
  },
  async recallChat(id: string): Promise<ChatMessage> {
    return (
      (await send('POST', `/chat/messages/${encodeURIComponent(id)}/recall`)) as {
        message: ChatMessage;
      }
    ).message;
  },
  async directChat(username: string, before?: string): Promise<ChatPage> {
    const q = before ? `?before=${encodeURIComponent(before)}` : '';
    return (await send('GET', `/chat/direct/${encodeURIComponent(username)}${q}`)) as ChatPage;
  },
  async matchChat(matchId: string, before?: string): Promise<ChatPage> {
    const q = before ? `?before=${encodeURIComponent(before)}` : '';
    return (await send('GET', `/chat/match/${encodeURIComponent(matchId)}${q}`)) as ChatPage;
  },
  async markRead(username: string): Promise<void> {
    await send('POST', `/chat/direct/${encodeURIComponent(username)}/read`);
  },
  async unread(): Promise<UnreadCount[]> {
    return ((await send('GET', '/chat/unread')) as { unread: UnreadCount[] }).unread;
  },
};
