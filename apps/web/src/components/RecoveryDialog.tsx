import type { Color } from '@chess/engine';
import type { MatchState } from '@chess/shared';
import { useTranslation } from 'react-i18next';
import { seconds } from '../match/clock.js';

export interface RecoveryDialogProps {
  readonly recovery: NonNullable<MatchState['recovery']>;
  readonly myColor: Color | null;
  readonly remainingMs: number;
  onChoose(cont: boolean): void;
}

/** P-01: after a long server outage both players choose to continue or cancel. */
export function RecoveryDialog({ recovery, myColor, remainingMs, onChoose }: RecoveryDialogProps) {
  const { t } = useTranslation();
  const chosen = myColor ? recovery.choices[myColor] !== undefined : true;
  return (
    <div className="modal" role="dialog" aria-modal="true" aria-labelledby="recovery-title">
      <h2 id="recovery-title">{t('web.recovery.title')}</h2>
      <p>{t('web.recovery.body', { minutes: Math.round(recovery.downMs / 60_000) })}</p>
      <p role="timer">{t('web.recovery.timeLeft', { seconds: seconds(remainingMs) })}</p>
      {chosen ? (
        <p>{t('web.recovery.waiting')}</p>
      ) : (
        <div className="row">
          <button type="button" onClick={() => onChoose(true)}>
            {t('web.recovery.continue')}
          </button>
          <button type="button" className="danger" onClick={() => onChoose(false)}>
            {t('web.recovery.cancelMatch')}
          </button>
        </div>
      )}
    </div>
  );
}
