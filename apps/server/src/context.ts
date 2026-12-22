import type { FastifyRequest } from 'fastify';
import type {
  ChatMessage,
  ModPermission,
  Notification,
  Role,
  SystemConfig,
  SystemConfigPatch,
  UserView,
} from '@chess/shared';
import type { AnalysisQueue } from './analysis/queue.js';
import type { Config } from './config.js';
import type { Database } from './db/client.js';
import type { MatchManager } from './match/manager.js';
import type { Matchmaker } from './matchmaking/queue.js';
import type { Scheduler } from './match/scheduler.js';

export interface RouteLimit {
  readonly max: number;
  readonly timeWindow: number;
}

export interface RateLimits {
  /** Every API route, per IP. */
  readonly global: RouteLimit;
  readonly login: RouteLimit;
  readonly register: RouteLimit;
  /** Room creation and joining by code (code guessing, ARCHITECTURE §8). */
  readonly rooms: RouteLimit;
}

export const DEFAULT_LIMITS: RateLimits = {
  global: { max: 300, timeWindow: 60_000 },
  login: { max: 10, timeWindow: 60_000 },
  register: { max: 5, timeWindow: 10 * 60_000 },
  rooms: { max: 20, timeWindow: 60_000 },
};

export type SessionUser = UserView & { readonly sessionId: string; readonly role: Role };

/** Shared by every route module. */
export interface AppContext {
  readonly config: Config;
  readonly database: Database;
  readonly now: () => number;
  readonly scheduler: Scheduler;
  readonly matches: MatchManager;
  /** Post-match analyses, one at a time (PLAN-M7 F-11). */
  readonly analysis: AnalysisQueue;
  /** Random-opponent queue (PLAN-M6 E-03). */
  readonly matchmaker: Matchmaker;
  /** Disconnects every socket opened with this session (logout). */
  onLogout(sessionId: string): void;
  /** Tells the host waiting in a room that the match exists. */
  notifyRoomStarted(code: string, matchId: string): void;
  /** Sends a notification to every open socket of the user (nothing if offline). */
  notify(userId: string, notification: Notification): void;
  /** Sends a chat message or its update to every open socket of the user (E-06). */
  chatEvent(userId: string, event: 'chat:message' | 'chat:update', message: ChatMessage): void;
  /** Whether the user has an open socket. */
  isOnline(userId: string): boolean;
  readonly limits: RateLimits;
  currentUser(req: FastifyRequest): Promise<SessionUser | null>;
  /**
   * Throws 401 UNAUTHORIZED without a valid session (503 MAINTENANCE in full maintenance) and
   * 403 ACCOUNT_RESTRICTED for a suspended or banned account, unless `allowRestricted` (the
   * notice and appeal routes, PLAN-M7 F-04).
   */
  requireUser(
    req: FastifyRequest,
    opts?: { readonly allowRestricted?: boolean },
  ): Promise<SessionUser>;
  /** Closes every socket of the user (account restricted). */
  disconnectUser(userId: string): void;
  /** An Admin, or a Moderator holding `permission` (PLAN-M7 F-01); otherwise 403. */
  requireStaff(req: FastifyRequest, permission?: ModPermission): Promise<SessionUser>;
  /** Current Admin settings (PLAN-M7 F-06). */
  settings(): SystemConfig;
  /** Changes the settings, writes the audit log; returns the new settings. */
  updateSettings(
    actorId: string,
    patch: SystemConfigPatch & { disabledLaws?: readonly string[] },
  ): Promise<SystemConfig>;
  /** 503 MAINTENANCE when new matches are not allowed (F-07). */
  checkCanStartMatch(): void;
  /** 503 MAINTENANCE when only Admins may log in (F-07). */
  checkMaintenanceLogin(role: Role): void;
}
