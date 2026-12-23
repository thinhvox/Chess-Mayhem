import { z } from 'zod';
import type { AvatarId } from './account.js';
import { USERNAME_MAX } from './rest.js';

/** PLAN-M6 E-04 limits. */
export const FRIEND_LIMIT = 200;
export const PENDING_REQUEST_LIMIT = 50;
export const FRIEND_REQUEST_TTL_MS = 30 * 24 * 60 * 60_000;
export const USER_SEARCH_LIMIT = 10;
export const USER_SEARCH_MIN = 2;

/** Another player as listed by search, friends, requests and blocks. */
export interface SocialUser {
  readonly username: string;
  readonly avatar: AvatarId;
}

export interface FriendView extends SocialUser {
  /** Has an open socket right now (E-04). */
  readonly online: boolean;
  readonly since: string;
}

export interface FriendRequestView extends SocialUser {
  readonly id: string;
  readonly createdAt: string;
  readonly expiresAt: string;
}

export interface FriendsView {
  readonly friends: readonly FriendView[];
  /** Requests sent to me. */
  readonly incoming: readonly FriendRequestView[];
  /** Requests I sent. */
  readonly outgoing: readonly FriendRequestView[];
}

export interface BlockView extends SocialUser {
  readonly since: string;
}

/** How the viewer is related to a profile (blocked users never see each other's profile). */
export type Relation = 'self' | 'friend' | 'request_out' | 'request_in' | 'none';

const loose = z.string().min(1).max(USERNAME_MAX);
export const userSearchQuerySchema = z.object({
  q: z.string().min(USER_SEARCH_MIN).max(USERNAME_MAX),
});
export const usernameBodySchema = z.strictObject({ username: loose });
export const friendRespondBodySchema = z.strictObject({ accept: z.boolean() });
export const roomInviteBodySchema = z.strictObject({ code: z.string().min(1).max(16) });

/** Result of sending a request: sent, or accepted at once because they had asked me (E-04). */
export type FriendRequestResult = { readonly status: 'sent' | 'accepted' };

/** An unanswered request for a rematch is forgotten after this long. */
export const REMATCH_TTL_MS = 5 * 60_000;
/** `POST /matches/:id/rematch`: ask for (or agree to) another match, or refuse one. */
export const rematchBodySchema = z.strictObject({ accept: z.boolean() });
export type RematchResult =
  | { readonly status: 'offered' | 'declined' }
  | { readonly status: 'started'; readonly matchId: string };

/** Realtime notifications, only while online (E-07). */
export type Notification =
  | { readonly type: 'friend_request'; readonly from: SocialUser }
  | { readonly type: 'friend_accepted'; readonly by: SocialUser }
  | { readonly type: 'room_invite'; readonly from: SocialUser; readonly code: string }
  /** The opponent of a finished match asks for another one / refuses / both agreed. */
  | { readonly type: 'rematch_offer'; readonly from: SocialUser; readonly matchId: string }
  | { readonly type: 'rematch_declined'; readonly matchId: string }
  | {
      readonly type: 'rematch_started';
      readonly matchId: string;
      readonly previousId: string;
    }
  /** PLAN-M7 F-03: a player reached the report threshold (staff only). */
  | { readonly type: 'staff_alert'; readonly username: string; readonly openReports: number }
  /** PLAN-M7 F-04: a warning or restriction was given to me. */
  | {
      readonly type: 'sanction';
      readonly sanction: 'warning' | 'chat_mute' | 'suspension' | 'ban';
    }
  /** PLAN-M7 F-11: an analysis I asked for is ready. */
  | {
      readonly type: 'analysis_done';
      readonly matchId: string;
      readonly level: 'advanced' | 'deep';
    };

/**
 * PLAN-M6 E-03 matchmaking. Distance between two players = |log2(1 + finished matches) diff| +
 * 2 × |score rate diff|; the allowed distance grows with the waiting time.
 */
export const MATCHMAKING = {
  baseThreshold: 0.5,
  thresholdStep: 0.5,
  stepMs: 10_000,
  /** After this long anyone with the same choices is a match. */
  anyoneAfterMs: 60_000,
  /** How often the queue is checked again while people wait. */
  tickMs: 2_000,
} as const;
