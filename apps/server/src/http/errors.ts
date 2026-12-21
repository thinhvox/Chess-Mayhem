import type { ErrorCode } from '@chess/shared';

/** An expected failure, sent to the client as `{ code, params }` with this HTTP status. */
export class HttpError extends Error {
  constructor(
    readonly status: number,
    readonly code: ErrorCode,
    readonly params?: Record<string, string | number>,
  ) {
    super(code);
    this.name = 'HttpError';
  }
}
