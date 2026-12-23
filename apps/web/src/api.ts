import type { AnalysisLevel } from '@chess/engine';
import {
  API_PREFIX,
  type AdminUserView,
  type AnalysisView,
  type AppealView,
  type AuditEntry,
  type ChangelogBody,
  type ChangelogEntry,
  type FlaggedUser,
  type LiveMatchView,
  type ModPermission,
  type ReportBody,
  type ReportView,
  type SanctionType,
  type SanctionView,
  type SpectateView,
  type StaffView,
  type StatusView,
  type SystemConfig,
  type SystemConfigPatch,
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
  type RematchResult,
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

type Method = 'GET' | 'POST' | 'PATCH' | 'PUT' | 'DELETE';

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
  /** Asks the opponent of a finished match for another one, agrees to one, or refuses it. */
  async rematch(matchId: string, accept: boolean): Promise<RematchResult> {
    return (await send('POST', `/matches/${encodeURIComponent(matchId)}/rematch`, {
      accept,
    })) as RematchResult;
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
  // PLAN-M7: status, changelog, moderation, spectating, analysis, administration.
  async status(): Promise<StatusView> {
    return (await send('GET', '/status')) as StatusView;
  },
  async changelog(): Promise<ChangelogEntry[]> {
    return ((await send('GET', '/changelog')) as { entries: ChangelogEntry[] }).entries;
  },
  async report(body: ReportBody): Promise<void> {
    await send('POST', '/reports', body);
  },
  async myRestrictions(): Promise<SanctionView[]> {
    return ((await send('GET', '/me/restrictions')) as { sanctions: SanctionView[] }).sanctions;
  },
  async appeal(sanctionId: string, text: string): Promise<AppealView> {
    return ((await send('POST', '/appeals', { sanctionId, text })) as { appeal: AppealView })
      .appeal;
  },
  async liveMatches(): Promise<LiveMatchView[]> {
    return ((await send('GET', '/spectate')) as { matches: LiveMatchView[] }).matches;
  },
  async spectate(id: string): Promise<SpectateView> {
    return (await send('GET', `/spectate/${encodeURIComponent(id)}`)) as SpectateView;
  },
  async stopSpectating(): Promise<void> {
    await send('DELETE', '/spectate');
  },
  async analyses(matchId: string): Promise<AnalysisView[]> {
    return (
      (await send('GET', `/matches/${encodeURIComponent(matchId)}/analysis`)) as {
        analyses: AnalysisView[];
      }
    ).analyses;
  },
  async requestAnalysis(matchId: string, level: Exclude<AnalysisLevel, 'basic'>): Promise<void> {
    await send('POST', `/matches/${encodeURIComponent(matchId)}/analysis`, { level });
  },
  async cancelAnalysis(matchId: string, level: Exclude<AnalysisLevel, 'basic'>): Promise<void> {
    await send('POST', `/matches/${encodeURIComponent(matchId)}/analysis/${level}/cancel`);
  },
  async deleteAnalysis(matchId: string, level: Exclude<AnalysisLevel, 'basic'>): Promise<void> {
    await send('DELETE', `/matches/${encodeURIComponent(matchId)}/analysis/${level}`);
  },
  admin: {
    async settings(): Promise<SystemConfig> {
      return ((await send('GET', '/admin/settings')) as { settings: SystemConfig }).settings;
    },
    async updateSettings(patch: SystemConfigPatch): Promise<SystemConfig> {
      return ((await send('PATCH', '/admin/settings', patch)) as { settings: SystemConfig })
        .settings;
    },
    async laws(): Promise<{ id: string; rarity: string; enabled: boolean }[]> {
      return (
        (await send('GET', '/admin/laws')) as {
          laws: { id: string; rarity: string; enabled: boolean }[];
        }
      ).laws;
    },
    async setLaw(id: string, enabled: boolean): Promise<void> {
      await send('PATCH', `/admin/laws/${encodeURIComponent(id)}`, { enabled });
    },
    async addChangelog(body: ChangelogBody): Promise<void> {
      await send('POST', '/admin/changelog', body);
    },
    async deleteChangelog(id: string): Promise<void> {
      await send('DELETE', `/admin/changelog/${encodeURIComponent(id)}`);
    },
    async users(q: string): Promise<AdminUserView[]> {
      return (
        (await send('GET', `/admin/users?q=${encodeURIComponent(q)}`)) as { users: AdminUserView[] }
      ).users;
    },
    async staff(): Promise<StaffView[]> {
      return ((await send('GET', '/admin/staff')) as { staff: StaffView[] }).staff;
    },
    async setStaff(
      username: string,
      role: 'player' | 'moderator',
      permissions: ModPermission[],
    ): Promise<void> {
      await send('PUT', `/admin/staff/${encodeURIComponent(username)}`, { role, permissions });
    },
    async audit(page: number): Promise<AuditEntry[]> {
      return ((await send('GET', `/admin/audit?page=${page}`)) as { entries: AuditEntry[] })
        .entries;
    },
    async reports(): Promise<ReportView[]> {
      return ((await send('GET', '/admin/reports')) as { reports: ReportView[] }).reports;
    },
    async flagged(): Promise<FlaggedUser[]> {
      return ((await send('GET', '/admin/reports/flagged')) as { flagged: FlaggedUser[] }).flagged;
    },
    async resolveReport(id: string, status: 'resolved' | 'dismissed', note: string): Promise<void> {
      await send('POST', `/admin/reports/${encodeURIComponent(id)}/resolve`, {
        status,
        ...(note && { note }),
      });
    },
    async evidence(id: string): Promise<EvidenceMessage[]> {
      return (
        (await send('GET', `/admin/reports/${encodeURIComponent(id)}/messages`)) as {
          messages: EvidenceMessage[];
        }
      ).messages;
    },
    async removeMessage(id: string): Promise<void> {
      await send('DELETE', `/admin/messages/${encodeURIComponent(id)}`);
    },
    async sanctions(username: string): Promise<SanctionView[]> {
      return (
        (await send('GET', `/admin/users/${encodeURIComponent(username)}/sanctions`)) as {
          sanctions: SanctionView[];
        }
      ).sanctions;
    },
    async sanction(body: {
      username: string;
      type: SanctionType;
      reason: string;
      hours?: number;
    }): Promise<void> {
      await send('POST', '/admin/sanctions', body);
    },
    async liftSanction(id: string, reason: string): Promise<void> {
      await send('POST', `/admin/sanctions/${encodeURIComponent(id)}/lift`, { reason });
    },
    async appeals(): Promise<AppealView[]> {
      return ((await send('GET', '/admin/appeals')) as { appeals: AppealView[] }).appeals;
    },
    async decideAppeal(id: string, accept: boolean, note: string): Promise<void> {
      await send('POST', `/admin/appeals/${encodeURIComponent(id)}/decide`, {
        accept,
        ...(note && { note }),
      });
    },
  },
};

/** A message shown to staff as evidence for a report (removed and recalled text included). */
export interface EvidenceMessage {
  readonly id: string;
  readonly from: string;
  readonly matchId: string | null;
  readonly text: string;
  readonly createdAt: string;
  readonly recalled: boolean;
  readonly removed: boolean;
}
