import { REMATCH_TTL_MS, type Notification } from '@chess/shared';
import { useCallback, useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { api } from '../api.js';
import { errorText } from '../errors.js';
import { navigate } from '../router.js';
import { getSocket } from '../socket.js';

export interface Rematch {
  /** `asked` = I am waiting for the opponent, `offered` = they are waiting for me. */
  readonly status: 'idle' | 'busy' | 'asked' | 'offered' | 'declined';
  readonly error: unknown;
  answer(accept: boolean): void;
}

/** Asking the opponent of a finished match for another one. */
export function useRematch(matchId: string): Rematch {
  const [status, setStatus] = useState<Rematch['status']>('idle');
  const [error, setError] = useState<unknown>(null);
  useEffect(() => {
    const socket = getSocket();
    const onNotify = (n: Notification) => {
      if (n.type === 'rematch_offer' && n.matchId === matchId) setStatus('offered');
      if (n.type === 'rematch_declined' && n.matchId === matchId) setStatus('declined');
    };
    socket.on('notify', onNotify);
    return () => void socket.off('notify', onNotify);
  }, [matchId]);
  // The server forgets an unanswered request, so asking again must be possible.
  useEffect(() => {
    if (status !== 'asked' && status !== 'offered') return;
    const timer = setTimeout(() => setStatus('idle'), REMATCH_TTL_MS);
    return () => clearTimeout(timer);
  }, [status]);
  const answer = useCallback(
    (accept: boolean) => {
      setError(null);
      setStatus('busy');
      api.rematch(matchId, accept).then(
        (r) => {
          if (r.status === 'started') navigate({ name: 'match', id: r.matchId });
          // An offer that arrived while asking is answered by the server with a match.
          else setStatus(r.status === 'offered' ? 'asked' : 'idle');
        },
        (err: unknown) => {
          setError(err);
          setStatus('idle');
        },
      );
    },
    [matchId],
  );
  return { status, error, answer };
}

/** The rematch button and its answer. */
export function RematchControl(props: {
  readonly rematch: Rematch;
  readonly opponentName: string;
  readonly primary?: boolean;
}) {
  const { t } = useTranslation();
  const { status, error, answer } = props.rematch;
  const name = props.opponentName;
  const look = props.primary ? 'primary' : undefined;
  return (
    <div className="rematch">
      {status === 'offered' ? (
        <>
          <p role="status">{t('web.rematch.offered', { name })}</p>
          <div className="rematch-actions">
            <button type="button" className="primary" onClick={() => answer(true)}>
              {t('web.rematch.accept')}
            </button>
            <button type="button" onClick={() => answer(false)}>
              {t('web.rematch.decline')}
            </button>
          </div>
        </>
      ) : (
        <button
          type="button"
          className={look}
          disabled={status === 'busy' || status === 'asked'}
          onClick={() => answer(true)}
        >
          {t(status === 'asked' ? 'web.rematch.waiting' : 'web.rematch.ask', { name })}
        </button>
      )}
      {status === 'declined' && <p role="status">{t('web.rematch.declined', { name })}</p>}
      {error !== null && (
        <p className="error" role="alert">
          {errorText(t, error)}
        </p>
      )}
    </div>
  );
}
