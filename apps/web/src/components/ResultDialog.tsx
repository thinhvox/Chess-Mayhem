import { useEffect, useRef, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { hrefOf } from '../router.js';

export type Outcome = 'win' | 'lose' | 'draw' | 'cancelled' | 'neutral';

const MARKS: Record<Outcome, string> = {
  win: 'M50 12l11 24 26 3-19 18 5 26-23-13-23 13 5-26-19-18 26-3z',
  lose: 'M26 88V14M26 18h48l-12 17 12 17H26',
  draw: 'M22 38h56M22 62h56',
  cancelled: 'M28 28l44 44M72 28L28 72',
  neutral: 'M26 88V14M26 18h48l-12 17 12 17H26',
};

export interface ResultDialogProps {
  readonly outcome: Outcome;
  /** "White wins — checkmate". */
  readonly detail: string;
  readonly matchId: string;
  /** The rematch button. */
  readonly rematch?: ReactNode;
  onClose(): void;
}

/** The result, in the middle of the screen, once the game ends. */
export function ResultDialog({ outcome, detail, matchId, rematch, onClose }: ResultDialogProps) {
  const { t } = useTranslation();
  const close = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    close.current?.focus();
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);
  return (
    <div className="result-backdrop">
      <div
        className={`result-dialog ${outcome}`}
        role="dialog"
        aria-modal="true"
        aria-labelledby="result-title"
      >
        <svg viewBox="0 0 100 100" aria-hidden="true" focusable="false">
          <path d={MARKS[outcome]} />
        </svg>
        <h2 id="result-title">{t(`web.result.headline.${outcome}`)}</h2>
        <p>{detail}</p>
        {rematch}
        <a className={`button ${rematch ? '' : 'primary'}`} href={hrefOf({ name: 'lobby' })}>
          {t('web.result.playAgain')}
        </a>
        <a className="button" href={hrefOf({ name: 'replay', id: matchId })}>
          {t('web.result.review')}
        </a>
        <button type="button" ref={close} onClick={onClose}>
          {t('web.result.close')}
        </button>
      </div>
    </div>
  );
}
