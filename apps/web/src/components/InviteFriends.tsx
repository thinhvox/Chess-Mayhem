import type { FriendView } from '@chess/shared';
import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { api } from '../api.js';
import { errorText } from '../errors.js';

/** Invites friends into the host's waiting room; they get a notification (PLAN-M6 E-04). */
export function InviteFriends({ code }: { readonly code: string }) {
  const { t } = useTranslation();
  const [friends, setFriends] = useState<FriendView[] | null>(null);
  const [invited, setInvited] = useState<string[]>([]);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    api.friends().then(
      (f) => setFriends([...f.friends]),
      (err) => setError(errorText(t, err)),
    );
  }, [t]);

  const invite = async (username: string) => {
    setError(null);
    try {
      await api.inviteToRoom(username, code);
      setInvited((list) => [...list, username]);
    } catch (err) {
      setError(errorText(t, err));
    }
  };

  if (friends === null || friends.length === 0) return null;
  return (
    <section className="invite">
      <h2>{t('web.room.inviteTitle')}</h2>
      <ul className="people">
        {friends.map((f) => (
          <li key={f.username}>
            <span className={`dot ${f.online ? 'online' : 'offline'}`} aria-hidden="true" />
            {f.username}{' '}
            {invited.includes(f.username) ? (
              <span className="muted">{t('web.room.invited')}</span>
            ) : (
              <button type="button" onClick={() => void invite(f.username)}>
                {t('web.room.invite')}
              </button>
            )}
          </li>
        ))}
      </ul>
      {error && (
        <p className="error" role="alert">
          {error}
        </p>
      )}
    </section>
  );
}
