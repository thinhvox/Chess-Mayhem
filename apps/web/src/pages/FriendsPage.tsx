import {
  TIME_PRESETS,
  USER_SEARCH_MIN,
  type BlockView,
  type FriendsView,
  type SocialUser,
  type UnreadCount,
} from '@chess/shared';
import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { useTranslation } from 'react-i18next';
import { api } from '../api.js';
import { Avatar } from '../components/Avatar.js';
import { errorText } from '../errors.js';
import { hrefOf, navigate } from '../router.js';
import { getSocket } from '../socket.js';

/** Friends, requests, search and blocked players (PLAN-M6 E-04, E-05). */
export function FriendsPage() {
  const { t } = useTranslation();
  const [data, setData] = useState<FriendsView | null>(null);
  const [blocked, setBlocked] = useState<BlockView[]>([]);
  const [unread, setUnread] = useState<UnreadCount[]>([]);
  const [query, setQuery] = useState('');
  const [found, setFound] = useState<SocialUser[] | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const reload = useCallback(async () => {
    try {
      const [f, b, u] = await Promise.all([api.friends(), api.blocks(), api.unread()]);
      setData(f);
      setBlocked(b);
      setUnread(u);
    } catch (err) {
      setError(errorText(t, err));
    }
  }, [t]);

  useEffect(() => {
    void reload();
    // Requests and accepted requests arrive in realtime (E-07).
    const socket = getSocket();
    const refresh = () => void reload();
    socket.on('notify', refresh);
    socket.on('chat:message', refresh);
    return () => {
      socket.off('notify', refresh);
      socket.off('chat:message', refresh);
    };
  }, [reload]);

  /** Opens a private room with the usual settings and invites the friend into it. */
  const challenge = async (username: string) => {
    setError(null);
    try {
      const room = await api.createRoom({
        timeControl: TIME_PRESETS[2]!,
        colorPref: 'random',
        laws: true,
        privacy: 'friends',
      });
      await api.inviteToRoom(username, room.code);
      navigate({ name: 'room', code: room.code });
    } catch (err) {
      setError(errorText(t, err));
    }
  };

  /** Runs an action, then shows `done` (or the error) and reloads the lists. */
  const act = async (action: () => Promise<unknown>, done: string) => {
    setError(null);
    setMessage(null);
    try {
      await action();
      setMessage(done);
      await reload();
    } catch (err) {
      setError(errorText(t, err));
    }
  };

  const search = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    try {
      setFound(await api.searchUsers(query.trim()));
    } catch (err) {
      setError(errorText(t, err));
    }
  };

  const add = (username: string) =>
    act(
      async () => {
        const r = await api.sendFriendRequest(username);
        if (r.status === 'accepted') setMessage(t('web.friends.nowFriends', { username }));
      },
      t('web.friends.requestSent', { username }),
    );

  const block = (username: string) => {
    if (!window.confirm(t('web.friends.blockConfirm', { username }))) return;
    void act(() => api.block(username), t('web.friends.blockedDone', { username }));
  };

  const unreadOf = (username: string) => unread.find((u) => u.username === username)?.count ?? 0;

  return (
    <div className="friends">
      <h1>{t('web.friends.title')}</h1>
      {message && <p role="status">{message}</p>}
      {error && (
        <p className="error" role="alert">
          {error}
        </p>
      )}

      <form className="card" onSubmit={(e) => void search(e)}>
        <h2>{t('web.friends.searchTitle')}</h2>
        <label>
          {t('web.friends.searchLabel')}
          <input
            value={query}
            minLength={USER_SEARCH_MIN}
            required
            onChange={(e) => setQuery(e.target.value)}
          />
        </label>
        <button type="submit">{t('web.friends.search')}</button>
        {found && found.length === 0 && <p className="muted">{t('web.friends.noResults')}</p>}
        {found && found.length > 0 && (
          <ul className="people">
            {found.map((u) => (
              <li key={u.username}>
                <Avatar id={u.avatar} size="sm" />
                <a href={hrefOf({ name: 'profile', username: u.username })}>{u.username}</a>
                <button type="button" onClick={() => void add(u.username)}>
                  {t('web.friends.add')}
                </button>
              </li>
            ))}
          </ul>
        )}
      </form>

      {data && data.incoming.length > 0 && (
        <section className="card">
          <h2>{t('web.friends.incoming')}</h2>
          <ul className="people">
            {data.incoming.map((r) => (
              <li key={r.id}>
                <Avatar id={r.avatar} size="sm" />
                <a href={hrefOf({ name: 'profile', username: r.username })}>{r.username}</a>
                <button
                  type="button"
                  onClick={() =>
                    void act(
                      () => api.respondFriendRequest(r.id, true),
                      t('web.friends.nowFriends', { username: r.username }),
                    )
                  }
                >
                  {t('web.friends.accept')}
                </button>
                <button
                  type="button"
                  onClick={() =>
                    void act(() => api.respondFriendRequest(r.id, false), t('web.friends.declined'))
                  }
                >
                  {t('web.friends.decline')}
                </button>
              </li>
            ))}
          </ul>
        </section>
      )}

      <section className="card">
        <h2>{t('web.friends.list', { count: data?.friends.length ?? 0 })}</h2>
        {data && data.friends.length === 0 && <p className="muted">{t('web.friends.none')}</p>}
        <ul className="people">
          {data?.friends.map((f) => (
            <li key={f.username}>
              <span
                className={`dot ${f.online ? 'online' : 'offline'}`}
                aria-label={t(f.online ? 'web.friends.online' : 'web.friends.offline')}
                title={t(f.online ? 'web.friends.online' : 'web.friends.offline')}
              />
              <Avatar id={f.avatar} size="sm" />
              <a href={hrefOf({ name: 'profile', username: f.username })}>{f.username}</a>
              {f.online && (
                <button
                  type="button"
                  className="primary"
                  aria-label={t('web.friends.challengeTo', { username: f.username })}
                  onClick={() => void challenge(f.username)}
                >
                  {t('web.friends.challenge')}
                </button>
              )}
              <a href={hrefOf({ name: 'chat', username: f.username })}>
                {t('web.friends.chat')}
                {unreadOf(f.username) > 0 && (
                  <span className="badge">
                    {t('web.friends.unread', { count: unreadOf(f.username) })}
                  </span>
                )}
              </a>
              <button
                type="button"
                onClick={() =>
                  void act(
                    () => api.unfriend(f.username),
                    t('web.friends.removed', { username: f.username }),
                  )
                }
              >
                {t('web.friends.remove')}
              </button>
              <button type="button" onClick={() => block(f.username)}>
                {t('web.friends.block')}
              </button>
            </li>
          ))}
        </ul>
      </section>

      {data && data.outgoing.length > 0 && (
        <section className="card">
          <h2>{t('web.friends.outgoing')}</h2>
          <ul className="people">
            {data.outgoing.map((r) => (
              <li key={r.id}>
                <Avatar id={r.avatar} size="sm" />
                {r.username}
                <button
                  type="button"
                  onClick={() =>
                    void act(() => api.cancelFriendRequest(r.id), t('web.friends.cancelled'))
                  }
                >
                  {t('web.friends.cancel')}
                </button>
              </li>
            ))}
          </ul>
        </section>
      )}

      <section className="card">
        <h2>{t('web.friends.blockedTitle')}</h2>
        {blocked.length === 0 && <p className="muted">{t('web.friends.noneBlocked')}</p>}
        <ul className="people">
          {blocked.map((b) => (
            <li key={b.username}>
              <Avatar id={b.avatar} size="sm" />
              {b.username}
              <button
                type="button"
                onClick={() =>
                  void act(
                    () => api.unblock(b.username),
                    t('web.friends.unblocked', { username: b.username }),
                  )
                }
              >
                {t('web.friends.unblock')}
              </button>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}
