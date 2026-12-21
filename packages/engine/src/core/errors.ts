/**
 * Error codes returned or thrown by the engine. Every code has a translation under
 * `errors.<CODE>` in packages/i18n (checked by a test), so callers never show raw strings.
 */
export const ENGINE_ERROR_CODES = [
  'FEN_INVALID_FORMAT',
  'FEN_INVALID_PLACEMENT',
  'FEN_INVALID_TURN',
  'FEN_INVALID_CASTLING',
  'FEN_INVALID_EN_PASSANT',
  'FEN_INVALID_COUNTERS',
  'FEN_INVALID_KINGS',
  'FEN_PAWN_ON_BACK_RANK',
  'FEN_OPPONENT_IN_CHECK',
  'MOVE_INVALID_FORMAT',
  'MOVE_ILLEGAL',
  'GAME_OVER',
  'DRAW_OFFER_PENDING',
  'DRAW_OFFER_LIMIT',
  'DRAW_OFFER_NONE',
  'TIME_CONTROL_INVALID',
  'VOTE_IN_PROGRESS',
  'VOTE_NOT_ACTIVE',
  'VOTE_INVALID_OPTION',
  'VOTE_ALREADY_CAST',
  'LAW_OPTIONS_INVALID',
] as const;

export type EngineErrorCode = (typeof ENGINE_ERROR_CODES)[number];

export class EngineError extends Error {
  constructor(readonly code: EngineErrorCode) {
    super(code);
    this.name = 'EngineError';
  }
}
