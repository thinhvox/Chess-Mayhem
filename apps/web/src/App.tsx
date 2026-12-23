import { LOCALES, isLocale } from '@chess/i18n';
import type { UserView } from '@chess/shared';
import { Suspense, lazy, useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { api } from './api.js';
import { appearance } from './appearance.js';
import { setLocale } from './i18n.js';
import { music } from './music.js';
import { Notifications } from './components/Notifications.js';
import { NavIcon, type NavIconName } from './components/NavIcon.js';
import { MaintenanceBanner } from './components/MaintenanceBanner.js';
import { AdminPage } from './pages/AdminPage.js';
import { AuthPage } from './pages/AuthPage.js';
import { ChangelogPage } from './pages/ChangelogPage.js';
import { HelpPage } from './pages/HelpPage.js';
import { LawsPage } from './pages/LawsPage.js';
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

// Loaded when opened: it brings the rules engine with it.
const TutorialPage = lazy(() => import('./pages/TutorialPage.js'));

/** Pages with background music (SPEC §67). */
const WITH_MUSIC: ReadonlyArray<Route['name']> = ['lobby', 'login', 'register', 'room'];

const PUBLIC: ReadonlyArray<Route['name']> = [
  'login',
  'register',
  'recover',
  'notFound',
  'changelog',
  'help',
  'laws',
  'tutorial',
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

  // The board looks the way this account chose, on every device.
  const userId = user?.id;
  useEffect(() => {
    if (!userId) return;
    api.settings().then(appearance.set, () => undefined);
  }, [userId]);

  useEffect(() => music.want(WITH_MUSIC.includes(route.name)), [route.name]);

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
      case 'laws':
        return <LawsPage />;
      case 'tutorial':
        return (
          <Suspense fallback={<p>{t('web.loading')}</p>}>
            <TutorialPage />
          </Suspense>
        );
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

  const link = (to: Route, icon: NavIconName, label: string) => (
    <a href={hrefOf(to)} aria-current={hrefOf(route) === hrefOf(to) ? 'page' : undefined}>
      <NavIcon name={icon} />
      <span>{t(label)}</span>
    </a>
  );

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
          <nav className="main-nav">
            {link({ name: 'lobby' }, 'play', 'web.nav.lobby')}
            {link({ name: 'laws' }, 'laws', 'web.nav.laws')}
            {link({ name: 'tutorial' }, 'learn', 'web.nav.tutorial')}
            {link({ name: 'watch' }, 'watch', 'web.nav.watch')}
            {link({ name: 'friends' }, 'friends', 'web.nav.friends')}
            {link({ name: 'profile', username: user.username }, 'profile', 'web.nav.profile')}
            {(user.role === 'admin' || user.role === 'moderator') &&
              link({ name: 'admin' }, 'admin', 'web.nav.admin')}
            {link({ name: 'settings' }, 'settings', 'web.nav.settings')}
          </nav>
        )}
        {user && (
          <span className="user">
            <span className="username" title={t('web.nav.signedInAs', { username: user.username })}>
              {user.username}
            </span>
            <button type="button" onClick={() => void logout()}>
              {t('web.nav.logout')}
            </button>
          </span>
        )}
      </header>
      <div className="app-body">
        <MaintenanceBanner />
        <main>{page}</main>
        <footer className="app-footer">
          <a href={hrefOf({ name: 'tutorial' })}>{t('web.nav.tutorial')}</a>{' '}
          <a href={hrefOf({ name: 'help' })}>{t('web.nav.help')}</a>{' '}
          <a href={hrefOf({ name: 'changelog' })}>{t('web.nav.changelog')}</a>
        </footer>
      </div>
      {user && !user.restricted && <Notifications me={user.username} />}
    </SessionContext.Provider>
  );
}
