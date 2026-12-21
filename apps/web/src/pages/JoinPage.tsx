import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ApiFailure, api } from '../api.js';
import { errorText } from '../errors.js';
import { hrefOf, navigate } from '../router.js';

/** Invitation link #/join/CODE: join and go to the match. */
export function JoinPage({ code }: { readonly code: string }) {
  const { t } = useTranslation();
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let alive = true;
    api
      .joinRoom(code)
      .then((room) => alive && navigate({ name: 'match', id: room.matchId! }))
      .catch(async (err: unknown) => {
        if (!alive) return;
        if (err instanceof ApiFailure && err.code === 'ROOM_OWN') {
          return navigate({ name: 'room', code });
        }
        if (err instanceof ApiFailure && err.code === 'ROOM_FULL') {
          // Maybe we are the guest coming back: the match page checks we are a player.
          const room = await api.room(code).catch(() => null);
          if (room?.matchId) return navigate({ name: 'match', id: room.matchId });
        }
        setError(errorText(t, err));
      });
    return () => {
      alive = false;
    };
  }, [code, t]);

  return error ? (
    <div className="card">
      <p className="error" role="alert">
        {error}
      </p>
      <a href={hrefOf({ name: 'lobby' })}>{t('web.match.backToLobby')}</a>
    </div>
  ) : (
    <p>{t('web.room.joining')}</p>
  );
}
