import { LOCALES, isLocale } from '@chess/i18n';
import type { UserView } from '@chess/shared';
import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { api } from './api.js';
import { setLocale } from './i18n.js';
import { Notifications } from './components/Notifications.js';
import { MaintenanceBanner } from './components/MaintenanceBanner.js';
import { AdminPage } from './pages/AdminPage.js';
import { AuthPage } from './pages/AuthPage.js';
import { ChangelogPage } from './pages/ChangelogPage.js';
import { HelpPage } from './pages/HelpPage.js';
import { RestrictedPage } from './pages/RestrictedPage.js';
import { WatchListPage, WatchMatchPage } from './pages/WatchPage.js';
import { ChatPage } from './pages/ChatPage.js';
import { FriendsPage } from './pages/FriendsPage.js';
import { JoinPage } from './pages/JoinPage.js';
import { LobbyPage } from './pages/LobbyPage.js';
import { MatchPage } from './pages/MatchPage.js';
import { ProfilePage } from './pages/ProfilePage.js';
import { RecoverPage } from './pages/RecoverPage.js';
import { ReplayPage } from './pages/ReplayPage.js';
import { RoomPage } from './pages/RoomPage.js';
import { SettingsPage } from './pages/SettingsPage.js';
import { hrefOf, navigate, useRoute, type Route } from './router.js';
import { SessionContext, rememberTarget } from './session.js';
import { closeSocket } from './socket.js';

const PUBLIC: ReadonlyArray<Route['name']> = [
  'login',
  'register',
  'recover',
  'notFound',
  'changelog',
  'help',
];

export function App() {
  const { t, i18n } = useTranslation();
  const route = useRoute();
  const [user, setUser] = useState<UserView | null>(null);
  const [checked, setChecked] = useState(false);

  useEffect(() => {
    document.documentElement.lang = i18n.language;
  }, [i18n.language]);

  useEffect(() => {
    api
      .me()
      .then(setUser)
      .catch(() => setUser(null))
      .finally(() => setChecked(true));
  }, []);

  // Pages that need an account send the visitor to log in first, then back (invitation links).
  useEffect(() => {
    if (checked && !user && !PUBLIC.includes(route.name)) {
      rememberTarget(window.location.hash);
      navigate({ name: 'login' });
    }
  }, [checked, user, route]);

  const logout = async () => {
    await api.logout().catch(() => undefined);
    closeSocket();
    setUser(null);
    navigate({ name: 'login' });
  };

  const page = (() => {
    if (!checked) return <p>{t('web.loading')}</p>;
    switch (route.name) {
      case 'login':
      case 'register':
        return <AuthPage key={route.name} mode={route.name} />;
      case 'recover':
        return <RecoverPage />;
      case 'notFound':
        return <p>{t('web.notFound')}</p>;
      case 'changelog':
        return <ChangelogPage />;
      case 'help':
        return <HelpPage />;
    }
    if (!user) return null;
    // PLAN-M7 F-04: a suspended or banned account only sees the notice and its appeals.
    if (user.restricted) return <RestrictedPage onLogout={logout} />;
    switch (route.name) {
      case 'lobby':
        return <LobbyPage />;
      case 'room':
        return <RoomPage code={route.code} />;
      case 'join':
        return <JoinPage code={route.code} />;
      case 'match':
        return <MatchPage key={route.id} id={route.id} user={user} />;
      case 'settings':
        return <SettingsPage />;
      case 'profile':
        return <ProfilePage key={route.username} username={route.username} />;
      case 'replay':
        return <ReplayPage key={route.id} id={route.id} />;
      case 'friends':
        return <FriendsPage />;
      case 'chat':
        return <ChatPage key={route.username} username={route.username} me={user.username} />;
      case 'admin':
        return <AdminPage user={user} />;
      case 'watch':
        return <WatchListPage />;
      case 'watchMatch':
        return <WatchMatchPage key={route.id} id={route.id} />;
    }
  })();

  return (
    <SessionContext.Provider value={{ user, setUser }}>
      <header className="app-header">
        <a className="brand" href={hrefOf({ name: 'lobby' })}>
          {t('web.appName')}
        </a>
        <label className="lang">
          <span className="sr-only">{t('web.language')}</span>
          <select
            value={i18n.language}
            onChange={(e) => isLocale(e.target.value) && setLocale(e.target.value)}
          >
            {LOCALES.map((l) => (
              <option key={l} value={l}>
                {t(`web.languageNames.${l}`)}
              </option>
            ))}
          </select>
        </label>
        {user && (
          <span className="user">
            {t('web.nav.signedInAs', { username: user.username })}{' '}
            <a href={hrefOf({ name: 'profile', username: user.username })}>
              {t('web.nav.profile')}
            </a>{' '}
            <a href={hrefOf({ name: 'friends' })}>{t('web.nav.friends')}</a>{' '}
            <a href={hrefOf({ name: 'watch' })}>{t('web.nav.watch')}</a>{' '}
            {(user.role === 'admin' || user.role === 'moderator') && (
              <>
                <a href={hrefOf({ name: 'admin' })}>{t('web.nav.admin')}</a>{' '}
              </>
            )}
            <a href={hrefOf({ name: 'settings' })}>{t('web.nav.settings')}</a>{' '}
            <button type="button" onClick={() => void logout()}>
              {t('web.nav.logout')}
            </button>
          </span>
        )}
      </header>
      <MaintenanceBanner />
      <main>{page}</main>
      <footer className="app-footer">
        <a href={hrefOf({ name: 'help' })}>{t('web.nav.help')}</a>{' '}
        <a href={hrefOf({ name: 'changelog' })}>{t('web.nav.changelog')}</a>
      </footer>
      {user && !user.restricted && <Notifications me={user.username} />}
    </SessionContext.Provider>
  );
}
