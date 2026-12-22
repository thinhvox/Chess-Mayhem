import type { MatchHistoryItem, MatchHistoryPage, ProfileView, RecordCounts } from '@chess/shared';
import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ApiFailure, api } from '../api.js';
import { Avatar } from '../components/Avatar.js';
import { RelationActions } from '../components/RelationActions.js';
import { ReportButton } from '../components/ReportButton.js';
import { errorText } from '../errors.js';
import { playerName } from '../match/names.js';
import { hrefOf } from '../router.js';

function Record({ title, counts }: { readonly title: string; readonly counts: RecordCounts }) {
  const { t } = useTranslation();
  return (
    <div className="record">
      <h3>{title}</h3>
      <dl>
        <dt>{t('web.profile.wins')}</dt>
        <dd>{counts.wins}</dd>
        <dt>{t('web.profile.losses')}</dt>
        <dd>{counts.losses}</dd>
        <dt>{t('web.profile.draws')}</dt>
        <dd>{counts.draws}</dd>
      </dl>
    </div>
  );
}

/** Win / loss / draw from the profile owner's point of view. */
function outcomeKey(m: MatchHistoryItem): string {
  if (m.status === 'cancelled') return 'web.profile.cancelled';
  if (m.result === '1/2-1/2') return 'web.profile.draw';
  return (m.result === '1-0') === (m.color === 'w') ? 'web.profile.win' : 'web.profile.loss';
}

/** Profile, statistics and match history (PLAN-M5 C-04, C-05). */
export function ProfilePage({ username }: { readonly username: string }) {
  const { t, i18n } = useTranslation();
  const [profile, setProfile] = useState<ProfileView | null>(null);
  const [history, setHistory] = useState<MatchHistoryPage | 'private' | null>(null);
  const [page, setPage] = useState(1);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    api.profile(username).then(setProfile, (err) => setError(errorText(t, err)));
  }, [username, t]);

  useEffect(() => {
    api.history(username, page).then(setHistory, (err) => {
      if (err instanceof ApiFailure && err.code === 'FORBIDDEN') setHistory('private');
      else setHistory(null);
    });
  }, [username, page]);

  if (error) {
    return (
      <p className="error" role="alert">
        {error}
      </p>
    );
  }
  if (!profile) return <p>{t('web.loading')}</p>;
  const pages =
    history && history !== 'private' ? Math.max(1, Math.ceil(history.total / history.pageSize)) : 1;

  return (
    <div className="profile">
      <header className="profile-head">
        <Avatar id={profile.avatar} />
        <div>
          <h1>{t('web.profile.title', { username: profile.username })}</h1>
          <p className="muted">
            {t('web.profile.joined', {
              date: new Date(profile.joinedAt).toLocaleDateString(i18n.language),
            })}
          </p>
          <RelationActions
            username={profile.username}
            relation={profile.relation}
            onChange={() =>
              api.profile(username).then(setProfile, (err) => setError(errorText(t, err)))
            }
          />
          {profile.relation !== 'self' && <ReportButton username={profile.username} />}
        </div>
      </header>
      <section className="card records">
        <Record title={t('web.profile.vsPeople')} counts={profile.stats.vsPeople} />
        <Record title={t('web.profile.vsComputer')} counts={profile.stats.vsComputer} />
      </section>
      <section className="card" aria-labelledby="history-title">
        <h2 id="history-title">{t('web.profile.historyTitle')}</h2>
        {history === 'private' && <p>{t('web.profile.historyPrivate')}</p>}
        {history && history !== 'private' && history.items.length === 0 && (
          <p>{t('web.profile.noMatches')}</p>
        )}
        {history && history !== 'private' && history.items.length > 0 && (
          <>
            <table className="history">
              <thead>
                <tr>
                  <th>{t('web.profile.date')}</th>
                  <th>{t('web.profile.opponent')}</th>
                  <th>{t('web.profile.yourColor')}</th>
                  <th>{t('web.profile.outcome')}</th>
                  <th>{t('web.profile.moveCount')}</th>
                  <th>{t('web.profile.lawsCol')}</th>
                  <th>
                    <span className="sr-only">{t('web.profile.replay')}</span>
                  </th>
                </tr>
              </thead>
              <tbody>
                {history.items.map((m) => (
                  <tr key={m.id}>
                    <td>{new Date(m.startedAt).toLocaleDateString(i18n.language)}</td>
                    <td>
                      {m.opponent.bot ? (
                        playerName(m.opponent, t)
                      ) : (
                        <a href={hrefOf({ name: 'profile', username: m.opponent.username })}>
                          {m.opponent.username}
                        </a>
                      )}
                    </td>
                    <td>{t(`color.${m.color}`)}</td>
                    <td>{t(outcomeKey(m))}</td>
                    <td>{m.moves}</td>
                    <td>{t(m.laws ? 'web.profile.lawsOn' : 'web.profile.lawsOff')}</td>
                    <td>
                      <a href={hrefOf({ name: 'replay', id: m.id })}>{t('web.profile.replay')}</a>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            {pages > 1 && (
              <nav className="row pager">
                <button type="button" disabled={page <= 1} onClick={() => setPage(page - 1)}>
                  {t('web.profile.prev')}
                </button>
                <span>{t('web.profile.page', { page, pages })}</span>
                <button type="button" disabled={page >= pages} onClick={() => setPage(page + 1)}>
                  {t('web.profile.next')}
                </button>
              </nav>
            )}
          </>
        )}
      </section>
    </div>
  );
}
