import { TIME_PRESETS } from '@chess/shared';
import { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { errorText } from '../errors.js';
import { useNow } from '../hooks.js';
import { navigate } from '../router.js';
import { getSocket } from '../socket.js';

/**
 * Random opponent (PLAN-M6 E-03): joins the server queue; the server announces the match with
 * `queue:matched`. After a reconnect (or a server restart) the client joins again.
 */
export function QueuePanel() {
  const { t } = useTranslation();
  const [preset, setPreset] = useState(1);
  const [laws, setLaws] = useState(true);
  const [since, setSince] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);
  const choice = useRef({ preset, laws });
  const now = useNow(1_000);

  useEffect(() => {
    if (since === null) return;
    const socket = getSocket();
    const join = () =>
      socket.emit('queue:join', choice.current, (ack) => {
        if (!ack.ok) {
          setError(errorText(t, ack.error));
          setSince(null);
        }
      });
    const matched = ({ matchId }: { matchId: string }) => {
      setSince(null);
      navigate({ name: 'match', id: matchId });
    };
    socket.on('queue:matched', matched);
    socket.on('connect', join);
    if (socket.connected) join();
    return () => {
      socket.off('queue:matched', matched);
      socket.off('connect', join);
      socket.emit('queue:leave', {}, () => undefined);
    };
  }, [since, t]);

  const start = () => {
    setError(null);
    choice.current = { preset, laws };
    setSince(performance.now());
  };

  return (
    <section className="card queue">
      <h2>{t('web.queue.title')}</h2>
      {since === null ? (
        <>
          <label>
            {t('web.lobby.timeControl')}
            <select value={preset} onChange={(e) => setPreset(Number(e.target.value))}>
              {TIME_PRESETS.map((tc, i) => (
                <option key={i} value={i}>
                  {t('web.lobby.preset', {
                    minutes: tc.initialMs / 60_000,
                    seconds: tc.incrementMs / 1000,
                  })}
                </option>
              ))}
            </select>
          </label>
          <label className="inline">
            <input type="checkbox" checked={laws} onChange={(e) => setLaws(e.target.checked)} />
            {t('web.lobby.laws')}
          </label>
          {error && (
            <p className="error" role="alert">
              {error}
            </p>
          )}
          <button type="button" onClick={start}>
            {t('web.queue.find')}
          </button>
        </>
      ) : (
        <>
          <p role="status">
            {t('web.queue.waiting', { seconds: Math.max(0, Math.floor((now - since) / 1000)) })}
          </p>
          <div className="spinner" aria-hidden="true" />
          <button type="button" onClick={() => setSince(null)}>
            {t('web.queue.cancel')}
          </button>
        </>
      )}
    </section>
  );
}
