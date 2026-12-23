import { ENGINE_ERROR_CODES, type EngineErrorCode } from '@chess/engine';

/**
 * Error codes the server sends to clients, besides the engine's own codes. The client translates
 * them with `errors.<CODE>` from packages/i18n (FR-711: never a hard-coded message).
 */
export const API_ERROR_CODES = [
  'VALIDATION_FAILED',
  'PAYLOAD_TOO_LARGE',
  'UNAUTHORIZED',
  'FORBIDDEN',
  'ORIGIN_REJECTED',
  'RATE_LIMITED',
  'NOT_FOUND',
  'INTERNAL_ERROR',
  'USERNAME_TAKEN',
  'INVALID_CREDENTIALS',
  'ACCOUNT_LOCKED',
  'ROOM_NOT_FOUND',
  'ROOM_FULL',
  'ROOM_EXPIRED',
  'ROOM_OWN',
  'MATCH_NOT_FOUND',
  'MATCH_NOT_ACTIVE',
  'NOT_A_PLAYER',
  'NOT_YOUR_TURN',
  'STALE_VERSION',
  'CONTROL_LOST',
  'RECOVERY_NOT_PENDING',
  'RECOVERY_PENDING',
  'TOO_MANY_MATCHES',
  'MATCH_NOT_FINISHED',
  'SELF_NOT_ALLOWED',
  'ALREADY_FRIENDS',
  'NOT_FRIENDS',
  'FRIEND_LIMIT',
  'FRIEND_REQUEST_LIMIT',
  'ALREADY_IN_MATCH',
  'CHAT_EDIT_EXPIRED',
  'CHAT_RECALL_EXPIRED',
  'CHAT_RECALLED',
  'MAINTENANCE',
  'TOO_FEW_LAWS',
  'ACCOUNT_RESTRICTED',
  'CHAT_RESTRICTED',
  'APPEAL_EXISTS',
  'APPEAL_CLOSED',
  'REPORT_EXISTS',
  'SPECTATORS_FULL',
  'ANALYSIS_BUSY',
  'OPPONENT_OFFLINE',
] as const;

export type ApiErrorCode = (typeof API_ERROR_CODES)[number];
export type ErrorCode = ApiErrorCode | EngineErrorCode;

export const ALL_ERROR_CODES: readonly ErrorCode[] = [...API_ERROR_CODES, ...ENGINE_ERROR_CODES];

/** Error body of every REST error response and every failed socket acknowledgement. */
export interface ApiError {
  readonly code: ErrorCode;
  readonly params?: Readonly<Record<string, string | number>>;
}

export function isErrorCode(value: string): value is ErrorCode {
  return (ALL_ERROR_CODES as readonly string[]).includes(value);
}
