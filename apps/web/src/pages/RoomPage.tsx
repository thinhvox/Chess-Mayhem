import type { RoomView } from '@chess/shared';
import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { api } from '../api.js';
import { InviteFriends } from '../components/InviteFriends.js';
import { errorText } from '../errors.js';
import { hrefOf, navigate } from '../router.js';
import { getSocket } from '../socket.js';

/** The host waits here; the server announces the match over the socket (room:started). */
export function RoomPage({ code }: { readonly code: string }) {
  const { t, i18n } = useTranslation();
  const [room, setRoom] = useState<RoomView | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    let alive = true;
    const socket = getSocket();
    const watch = () =>
      socket.emit('room:watch', { code }, (ack) => {
        if (!ack.ok && alive) setError(errorText(t, ack.error));
      });
    const started = (p: { code: string; matchId: string }) => {
      if (p.code === code) navigate({ name: 'match', id: p.matchId });
    };
    api
      .room(code)
      .then((r) => {
        if (!alive) return;
        if (r.matchId) navigate({ name: 'match', id: r.matchId });
        else setRoom(r);
      })
      .catch((err: unknown) => alive && setError(errorText(t, err)));
    socket.on('room:started', started);
    socket.on('connect', watch);
    if (socket.connected) watch();
    return () => {
      alive = false;
      socket.off('room:started', started);
      socket.off('connect', watch);
    };
  }, [code, t]);

  if (error) {
    return (
      <div className="card">
        <p className="error" role="alert">
          {error}
        </p>
        <a href={hrefOf({ name: 'lobby' })}>{t('web.match.backToLobby')}</a>
      </div>
    );
  }
  if (!room) return <p>{t('web.loading')}</p>;

  const link = `${window.location.origin}${window.location.pathname}${hrefOf({ name: 'join', code })}`;
  const copy = () => {
    void navigator.clipboard?.writeText(link).then(() => setCopied(true));
  };
  return (
    <div className="card room">
      <h1>{t('web.room.title')}</h1>
      <p>{t('web.room.share')}</p>
      <p className="room-code" aria-label={t('web.room.code')}>
        {room.code}
      </p>
      <p className="link">
        <input readOnly value={link} aria-label={t('web.room.code')} />
        <button type="button" onClick={copy}>
          {t(copied ? 'web.room.copied' : 'web.room.copy')}
        </button>
      </p>
      <p className="muted">
        {t('web.room.details', {
          minutes: room.timeControl.initialMs / 60_000,
          seconds: room.timeControl.incrementMs / 1000,
          laws: t(room.laws ? 'web.room.lawsOn' : 'web.room.lawsOff'),
        })}
      </p>
      <p className="muted">
        {t('web.room.expires', {
          time: new Date(room.expiresAt).toLocaleTimeString(i18n.language),
        })}
      </p>
      <div className="spinner" aria-hidden="true" />
      <InviteFriends code={room.code} />
    </div>
  );
}
