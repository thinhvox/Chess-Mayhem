import type { Color } from '@chess/engine';
import type { MatchState } from '@chess/shared';
import { useTranslation } from 'react-i18next';
import { LawIcon } from '../laws/LawIcon.js';
import { seconds } from '../match/clock.js';

export interface VotePanelProps {
  readonly vote: NonNullable<NonNullable<MatchState['game']['laws']>['vote']>;
  readonly myColor: Color | null;
  readonly opponentName: string;
  readonly remainingMs: number;
  onVote(lawId: string): void;
}

/** Votes are public (Q-15): both players see each other's choice as soon as it is cast. */
export function VotePanel({ vote, myColor, opponentName, remainingMs, onVote }: VotePanelProps) {
  const { t } = useTranslation();
  const mine = myColor ? vote.votes[myColor] : undefined;
  const theirs = myColor ? vote.votes[myColor === 'w' ? 'b' : 'w'] : undefined;
  return (
    <section className="vote-panel" aria-labelledby="vote-title">
      <h2 id="vote-title">{t('web.vote.title', { round: vote.round })}</h2>
      <p className="countdown" role="timer">
        {t('web.vote.timeLeft', { seconds: seconds(remainingMs) })}
      </p>
      <ul className="vote-options">
        {vote.options.map((id) => (
          <li key={id} className={`vote-option ${mine === id ? 'mine' : ''}`}>
            <LawIcon id={id} />
            <div>
              <strong>{t(`laws.${id}.name`)}</strong>
              <p>{t(`laws.${id}.description`)}</p>
              <div className="vote-marks">
                {mine === id && <span className="mark">{t('web.vote.yourVote')}</span>}
                {theirs === id && (
                  <span className="mark">{t('web.vote.opponentVote', { name: opponentName })}</span>
                )}
              </div>
            </div>
            {myColor && (
              <button type="button" disabled={mine !== undefined} onClick={() => onVote(id)}>
                {t('web.vote.choose')}
              </button>
            )}
          </li>
        ))}
      </ul>
      {mine !== undefined && theirs === undefined && (
        <p>{t('web.vote.waiting', { name: opponentName })}</p>
      )}
      {mine === undefined && <p className="hint">{t('web.vote.random')}</p>}
    </section>
  );
}
