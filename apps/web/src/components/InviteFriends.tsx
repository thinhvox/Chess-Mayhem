import type { FriendView } from '@chess/shared';
import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { api } from '../api.js';
import { Avatar } from './Avatar.js';
import { errorText } from '../errors.js';

/** Invites friends into the host's waiting room; they get a notification (PLAN-M6 E-04). */
export function InviteFriends({ code }: { readonly code: string }) {
  const { t } = useTranslation();
  const [friends, setFriends] = useState<FriendView[] | null>(null);
  const [invited, setInvited] = useState<string[]>([]);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    api.friends().then(
      (f) => setFriends([...f.friends].sort((a, b) => Number(b.online) - Number(a.online))),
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
            <Avatar id={f.avatar} size="sm" />
            <span className="who">
              <strong>{f.username}</strong>
              <small>
                <span className={`dot ${f.online ? 'online' : 'offline'}`} aria-hidden="true" />{' '}
                {t(f.online ? 'web.friends.online' : 'web.friends.offline')}
              </small>
            </span>
            {invited.includes(f.username) ? (
              <span className="ok">{t('web.room.invited')}</span>
            ) : (
              <button type="button" className="primary" onClick={() => void invite(f.username)}>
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
