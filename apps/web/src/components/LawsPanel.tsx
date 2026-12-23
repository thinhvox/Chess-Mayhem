import type { MatchState } from '@chess/shared';
import { useTranslation } from 'react-i18next';
import { LawIcon } from '../laws/LawIcon.js';

export function LawsPanel({ laws }: { readonly laws: NonNullable<MatchState['game']['laws']> }) {
  const { t } = useTranslation();
  return (
    <section className="laws-panel" aria-labelledby="laws-title">
      <h2 id="laws-title">{t('web.laws.title')}</h2>
      {laws.active.length === 0 && !laws.pending && <p>{t('web.laws.none')}</p>}
      <ul>
        {laws.active.map((law) => (
          <li key={law.id}>
            <LawIcon id={law.id} />
            <div>
              <strong>{t(`laws.${law.id}.name`)}</strong>{' '}
              <span className="muted">{t('web.laws.remaining', { rounds: law.remaining })}</span>
              <p>{t(`laws.${law.id}.description`)}</p>
            </div>
          </li>
        ))}
        {laws.pending && (
          <li className="pending">
            <LawIcon id={laws.pending.id} />
            <div>
              <strong>{t(`laws.${laws.pending.id}.name`)}</strong>{' '}
              <span className="muted">
                {laws.pending.side === 'w'
                  ? t('web.laws.pendingWhite', { round: laws.pending.activatesAfterRound + 1 })
                  : t('web.laws.pending', { round: laws.pending.activatesAfterRound })}
              </span>
              <p>{t(`laws.${laws.pending.id}.description`)}</p>
            </div>
          </li>
        )}
      </ul>
    </section>
  );
}
