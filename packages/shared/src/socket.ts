import { z } from 'zod';
import type { Color, GameSnapshot, LawEvent } from '@chess/engine';
import type { AnalysisProgress } from './analysis.js';
import type { ApiError } from './errors.js';
import { TIME_PRESETS, type UserView } from './rest.js';
import type { Notification } from './social.js';
import type { ChatMessage, TypingPayload } from './chat.js';

/** Largest socket payload the server accepts, in bytes (ARCHITECTURE §8: input size limits). */
export const SOCKET_MAX_PAYLOAD_BYTES = 4_096;

/** Both players away longer than this → the match is cancelled (Q-08). */
export const ABANDON_TIMEOUT_MS = 60_000;
/** Server down longer than this → players choose to continue or cancel (P-01). */
export const RECOVERY_ASK_AFTER_MS = 10 * 60_000;
/** Time to answer the recovery question; no answer → cancel (P-01). */
export const RECOVERY_ANSWER_MS = 60_000;

const uuid = z.uuid();
/** Chosen by the client for each command; a repeated id returns the first result (idempotency). */
const clientActionId = z.string().regex(/^[A-Za-z0-9_-]{8,64}$/);

export const joinPayloadSchema = z.strictObject({ matchId: uuid });
/** The host waits for an opponent: the server sends `room:started` when the match is created. */
export const roomWatchPayloadSchema = z.strictObject({ code: z.string().min(1).max(16) });
export const syncPayloadSchema = z.strictObject({ matchId: uuid });

export const movePayloadSchema = z.strictObject({
  matchId: uuid,
  clientActionId,
  /** The `version` of the state the player saw; a move made on an older state is refused. */
  expectedVersion: z.number().int().min(0),
  uci: z.string().regex(/^[a-h][1-8][a-h][1-8][qrbn]?$/),
});

export const votePayloadSchema = z.strictObject({
  matchId: uuid,
  clientActionId,
  lawId: z.string().regex(/^L-\d{3}$/),
});

/** PLAN-M6 E-03: index into TIME_PRESETS, and with or without special laws. */
export const queueJoinPayloadSchema = z.strictObject({
  preset: z
    .number()
    .int()
    .min(0)
    .max(TIME_PRESETS.length - 1),
  laws: z.boolean(),
});
export const emptyPayloadSchema = z.strictObject({});

export const simplePayloadSchema = z.strictObject({ matchId: uuid, clientActionId });

export const drawRespondPayloadSchema = z.strictObject({
  matchId: uuid,
  clientActionId,
  accept: z.boolean(),
});

export const recoveryChoicePayloadSchema = z.strictObject({
  matchId: uuid,
  clientActionId,
  continue: z.boolean(),
});

export type JoinPayload = z.infer<typeof joinPayloadSchema>;
export type QueueJoinPayload = z.infer<typeof queueJoinPayloadSchema>;
export type RoomWatchPayload = z.infer<typeof roomWatchPayloadSchema>;
export type MovePayload = z.infer<typeof movePayloadSchema>;
export type VotePayload = z.infer<typeof votePayloadSchema>;
export type SimplePayload = z.infer<typeof simplePayloadSchema>;
export type DrawRespondPayload = z.infer<typeof drawRespondPayloadSchema>;
export type RecoveryChoicePayload = z.infer<typeof recoveryChoicePayloadSchema>;

export type Ack = { readonly ok: true } | { readonly ok: false; readonly error: ApiError };
export type AckCallback = (ack: Ack) => void;

/** Client → server events. Every command answers through the acknowledgement callback. */
export interface ClientToServerEvents {
  'room:watch': (payload: RoomWatchPayload, ack: AckCallback) => void;
  'match:join': (payload: JoinPayload, ack: AckCallback) => void;
  'match:sync': (payload: JoinPayload, ack: AckCallback) => void;
  'match:move': (payload: MovePayload, ack: AckCallback) => void;
  'vote:cast': (payload: VotePayload, ack: AckCallback) => void;
  'match:resign': (payload: SimplePayload, ack: AckCallback) => void;
  'match:draw-offer': (payload: SimplePayload, ack: AckCallback) => void;
  'match:draw-respond': (payload: DrawRespondPayload, ack: AckCallback) => void;
  'match:recovery-choice': (payload: RecoveryChoicePayload, ack: AckCallback) => void;
  'queue:join': (payload: QueueJoinPayload, ack: AckCallback) => void;
  'queue:leave': (payload: Record<string, never>, ack: AckCallback) => void;
  /** PLAN-M6 E-06: "is typing", relayed and never stored. */
  'chat:typing': (payload: TypingPayload, ack: AckCallback) => void;
}

export interface PlayerView extends UserView {
  readonly connected: boolean;
  /** Level of a computer opponent (PLAN-M4), null for a person. */
  readonly bot: 'easy' | 'medium' | 'hard' | null;
}

/**
 * Why a match was cancelled (no result, no statistics): `aborted` = a first move was not made in
 * time (D-018), `abandoned` = both players away too long (Q-08), `recovery_declined` = P-01.
 */
export const CANCEL_REASONS = ['aborted', 'abandoned', 'recovery_declined'] as const;
export type CancelReason = (typeof CANCEL_REASONS)[number];

/** Short-lived messages for toasts and sounds; the state itself is always in `game`. */
export type MatchNotice =
  | { readonly type: 'law'; readonly event: LawEvent }
  | { readonly type: 'draw_declined'; readonly by: Color }
  | { readonly type: 'presence'; readonly color: Color; readonly connected: boolean }
  | { readonly type: 'recovered'; readonly downMs: number };

/**
 * The state of a match as one player sees it. `game.moves` holds only the moves from index
 * `movesFrom` (0 in a full state); the client appends them to the moves it has.
 */
export interface MatchState {
  readonly matchId: string;
  /** Increases by 1 with every state the server sends for this match. */
  readonly seq: number;
  /** Number of accepted game commands; echo it as `expectedVersion` when moving. */
  readonly version: number;
  /** Server clock when the state was made; clients count clocks down from it. */
  readonly serverNow: number;
  readonly players: { readonly w: PlayerView; readonly b: PlayerView };
  readonly status: 'active' | 'finished' | 'cancelled';
  readonly cancelReason: CancelReason | null;
  /** P-01: set while the players must choose to continue or cancel after a long outage. */
  readonly recovery: {
    readonly downMs: number;
    readonly deadline: number;
    readonly choices: Readonly<Partial<Record<Color, boolean>>>;
  } | null;
  /** The last server outage this match lived through (P-01): shown as "recovered after a fault". */
  readonly lastOutage: { readonly downMs: number; readonly at: number } | null;
  readonly movesFrom: number;
  readonly game: GameSnapshot;
  readonly notices: readonly MatchNotice[];
}

/** How often the server records that it is alive (outage length = restart time − last beat). */
export const HEARTBEAT_MS = 5_000;

/** Server → client events. */
export interface ServerToClientEvents {
  'room:started': (payload: { readonly code: string; readonly matchId: string }) => void;
  'match:state': (state: MatchState) => void;
  /** Another device of the same player took control of this match (ARCHITECTURE §6). */
  'match:control-lost': (payload: { readonly matchId: string }) => void;
  /** PLAN-M6 E-07: friend requests, accepted requests, room invites (online only). */
  notify: (notification: Notification) => void;
  /** PLAN-M6 E-03: an opponent was found; the match exists. */
  'queue:matched': (payload: { readonly matchId: string }) => void;
  /** PLAN-M6 E-06: a new message (sent to both people). */
  'chat:message': (message: ChatMessage) => void;
  /** A message was edited, recalled, delivered or read (sent to both people). */
  'chat:update': (message: ChatMessage) => void;
  'chat:typing': (payload: { readonly from: string; readonly matchId: string | null }) => void;
  /** PLAN-M7 F-11: an analysis of one of my matches moved on (sent to both players). */
  'analysis:progress': (payload: AnalysisProgress) => void;
}
