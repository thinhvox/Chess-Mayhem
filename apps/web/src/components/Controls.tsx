import type { Color } from '@chess/engine';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';

export interface ControlsProps {
  readonly myColor: Color;
  readonly drawOffer: Color | null;
  readonly opponentName: string;
  readonly voting: boolean;
  onResign(): void;
  onOfferDraw(): void;
  onRespondDraw(accept: boolean): void;
}

export function Controls(p: ControlsProps) {
  const { t } = useTranslation();
  const [confirming, setConfirming] = useState(false);
  const offeredToMe = p.drawOffer !== null && p.drawOffer !== p.myColor;
  return (
    <div className="controls">
      {offeredToMe && (
        <div className="draw-offer" role="alert">
          <span>{t('web.match.drawOfferedBy', { name: p.opponentName })}</span>
          <button type="button" onClick={() => p.onRespondDraw(true)}>
            {t('web.match.accept')}
          </button>
          <button type="button" onClick={() => p.onRespondDraw(false)}>
            {t('web.match.decline')}
          </button>
        </div>
      )}
      {p.drawOffer === p.myColor ? (
        <span className="muted">{t('web.match.drawOfferSent')}</span>
      ) : (
        <button type="button" disabled={p.voting || p.drawOffer !== null} onClick={p.onOfferDraw}>
          {t('web.match.offerDraw')}
        </button>
      )}
      {confirming ? (
        <span className="confirm">
          {t('web.match.resignConfirm')}{' '}
          <button
            type="button"
            className="danger"
            onClick={() => {
              setConfirming(false);
              p.onResign();
            }}
          >
            {t('web.match.confirm')}
          </button>
          <button type="button" onClick={() => setConfirming(false)}>
            {t('web.match.cancel')}
          </button>
        </span>
      ) : (
        <button type="button" className="danger" onClick={() => setConfirming(true)}>
          {t('web.match.resign')}
        </button>
      )}
    </div>
  );
}
