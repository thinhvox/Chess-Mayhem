import {
  API_PREFIX,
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

async function send(method: 'GET' | 'POST', path: string, body?: unknown): Promise<unknown> {
  const headers: Record<string, string> = {};
  if (method === 'POST') headers['x-csrf-token'] = await csrf();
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
  async register(username: string, password: string): Promise<UserView> {
    return ((await send('POST', '/auth/register', { username, password })) as { user: UserView })
      .user;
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
  async match(id: string): Promise<MatchSummary> {
    return ((await send('GET', `/matches/${encodeURIComponent(id)}`)) as { match: MatchSummary })
      .match;
  },
};
