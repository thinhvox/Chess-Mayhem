import type { TFunction as T } from 'i18next';
import { CANCEL_REASONS } from '@chess/shared';

export const RESULT_KEYS: Record<string, string> = {
  '1-0': 'result.whiteWins',
  '0-1': 'result.blackWins',
  '1/2-1/2': 'result.draw',
};

/** "White wins — checkmate" / "Match cancelled: …" for a stored match. */
export function outcomeText(
  m: { status: string; result: string | null; endReason: string | null },
  t: T,
): string {
  if (m.status === 'cancelled') {
    const reason = (CANCEL_REASONS as readonly string[]).includes(m.endReason ?? '')
      ? t(`web.cancel.${m.endReason}`)
      : t(`endReason.${m.endReason ?? 'first_move_timeout'}`);
    return t('web.result.cancelled', { reason });
  }
  return t('web.result.finished', {
    result: t(RESULT_KEYS[m.result ?? ''] ?? 'result.draw'),
    reason: t(`endReason.${m.endReason}`),
  });
}

/** "42 s" or "3 min 5 s". */
export function durationText(ms: number, t: T): string {
  const total = Math.round(ms / 1000);
  if (total < 60) return t('web.replay.seconds', { value: total });
  return t('web.replay.minutes', { minutes: Math.floor(total / 60), seconds: total % 60 });
}
