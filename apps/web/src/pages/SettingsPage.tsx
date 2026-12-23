import {
  AVATAR_IDS,
  PASSWORD_MAX,
  PASSWORD_MIN,
  type AccountSettings,
  type SessionView,
} from '@chess/shared';
import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { useTranslation } from 'react-i18next';
import { api } from '../api.js';
import { appearance, type Appearance } from '../appearance.js';
import { Avatar } from '../components/Avatar.js';
import { AppearanceCard } from '../components/AppearanceCard.js';
import { MusicSettingsCard, SoundSettingsCard } from '../components/SoundControls.js';
import { RecoveryCodes } from '../components/RecoveryCodes.js';
import { errorText } from '../errors.js';
import { navigate } from '../router.js';
import { useSession } from '../session.js';
import { closeSocket } from '../socket.js';

function PasswordInput(props: {
  readonly name: string;
  readonly label: string;
  readonly value: string;
  readonly onChange: (v: string) => void;
  readonly isNew?: boolean;
}) {
  return (
    <label>
      {props.label}
      <input
        name={props.name}
        type="password"
        required
        autoComplete={props.isNew ? 'new-password' : 'current-password'}
        minLength={props.isNew ? PASSWORD_MIN : 1}
        maxLength={PASSWORD_MAX}
        value={props.value}
        onChange={(e) => props.onChange(e.target.value)}
      />
    </label>
  );
}

/** Account settings (PLAN-M5 M5.1 server, M5.3 web). */
export function SettingsPage() {
  const { t, i18n } = useTranslation();
  const { setUser } = useSession();
  const [settings, setSettings] = useState<AccountSettings | null>(null);
  const [sessions, setSessions] = useState<SessionView[]>([]);
  const [codesLeft, setCodesLeft] = useState<number | null>(null);
  const [newCodes, setNewCodes] = useState<string[] | null>(null);
  const [message, setMessage] = useState<{ text: string; error: boolean } | null>(null);
  const [current, setCurrent] = useState('');
  const [next, setNext] = useState('');
  const [codesPassword, setCodesPassword] = useState('');
  const [deletePassword, setDeletePassword] = useState('');

  const fail = useCallback(
    (err: unknown) => setMessage({ text: errorText(t, err), error: true }),
    [t],
  );
  const done = (key: string) => setMessage({ text: t(key), error: false });
  const date = (ms: number) => new Date(ms).toLocaleString(i18n.language);

  const reload = useCallback(async () => {
    const [s, list, left] = await Promise.all([
      api.settings(),
      api.sessions(),
      api.recoveryCodesLeft(),
    ]);
    setSettings(s);
    setSessions(list);
    setCodesLeft(left);
  }, []);

  useEffect(() => {
    reload().catch(fail);
  }, [reload, fail]);

  const run = (fn: () => Promise<void>) => {
    setMessage(null);
    fn().catch(fail);
  };

  const update = (patch: Partial<AccountSettings>) =>
    run(async () => {
      setSettings(await api.updateSettings(patch));
      done('web.settings.saved');
    });

  // Shown at once; put back if the server could not save it.
  const changeLook = (patch: Partial<Appearance>) => {
    const before = appearance.get();
    appearance.set(patch);
    run(async () => {
      try {
        setSettings(await api.updateSettings(patch));
        done('web.settings.saved');
      } catch (err) {
        appearance.set(before);
        throw err;
      }
    });
  };

  const changePassword = (e: FormEvent) => {
    e.preventDefault();
    run(async () => {
      await api.changePassword(current, next);
      setCurrent('');
      setNext('');
      done('web.settings.passwordChanged');
      setSessions(await api.sessions());
    });
  };

  const issueCodes = (e: FormEvent) => {
    e.preventDefault();
    run(async () => {
      setNewCodes(await api.newRecoveryCodes(codesPassword));
      setCodesPassword('');
      setCodesLeft(await api.recoveryCodesLeft());
    });
  };

  const exportData = () =>
    run(async () => {
      const data = await api.exportData();
      const url = URL.createObjectURL(
        new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' }),
      );
      const a = document.createElement('a');
      a.href = url;
      a.download = 'chess-mayhem-data.json';
      a.click();
      URL.revokeObjectURL(url);
    });

  const deleteAccount = (e: FormEvent) => {
    e.preventDefault();
    run(async () => {
      await api.deleteAccount(deletePassword);
      closeSocket();
      setUser(null);
      navigate({ name: 'login' });
    });
  };

  return (
    <div className="settings">
      <h1>{t('web.settings.title')}</h1>
      {message && (
        <p className={message.error ? 'error' : 'ok'} role={message.error ? 'alert' : 'status'}>
          {message.text}
        </p>
      )}

      {settings && (
        <section className="card" aria-labelledby="avatar-title">
          <h2 id="avatar-title">{t('web.settings.avatarTitle')}</h2>
          <div className="avatar-grid" role="radiogroup" aria-labelledby="avatar-title">
            {AVATAR_IDS.map((id) => (
              <button
                key={id}
                type="button"
                role="radio"
                aria-checked={settings.avatar === id}
                className={settings.avatar === id ? 'selected' : ''}
                onClick={() => settings.avatar !== id && update({ avatar: id })}
              >
                <Avatar id={id} />
              </button>
            ))}
          </div>
        </section>
      )}

      {settings && (
        <section className="card" aria-labelledby="privacy-title">
          <h2 id="privacy-title">{t('web.settings.privacyTitle')}</h2>
          <label>
            {t('web.settings.visibility')}
            <select
              name="historyVisibility"
              value={settings.historyVisibility}
              onChange={(e) =>
                update({
                  historyVisibility: e.target.value as AccountSettings['historyVisibility'],
                })
              }
            >
              <option value="private">{t('web.settings.visibilityPrivate')}</option>
              <option value="public">{t('web.settings.visibilityPublic')}</option>
            </select>
          </label>
        </section>
      )}

      <AppearanceCard onChange={changeLook} />
      <SoundSettingsCard />
      <MusicSettingsCard />
      <form className="card" aria-labelledby="password-title" onSubmit={changePassword}>
        <h2 id="password-title">{t('web.settings.passwordTitle')}</h2>
        <PasswordInput
          name="currentPassword"
          label={t('web.settings.currentPassword')}
          value={current}
          onChange={setCurrent}
        />
        <PasswordInput
          name="newPassword"
          label={t('web.settings.newPassword')}
          value={next}
          onChange={setNext}
          isNew
        />
        <button type="submit">{t('web.settings.changePassword')}</button>
      </form>

      <section className="card" aria-labelledby="sessions-title">
        <h2 id="sessions-title">{t('web.settings.sessionsTitle')}</h2>
        <ul className="sessions">
          {sessions.map((s) => (
            <li key={s.id}>
              <strong>{s.userAgent ?? t('web.settings.unknownDevice')}</strong>
              {s.current && <span className="muted"> ({t('web.settings.sessionCurrent')})</span>}
              <br />
              <small>
                {t('web.settings.sessionInfo', {
                  created: date(s.createdAt),
                  seen: date(s.lastSeenAt),
                })}
              </small>{' '}
              {!s.current && (
                <button
                  type="button"
                  onClick={() =>
                    run(async () => {
                      await api.revokeSession(s.id);
                      setSessions(await api.sessions());
                    })
                  }
                >
                  {t('web.settings.revoke')}
                </button>
              )}
            </li>
          ))}
        </ul>
        {sessions.length > 1 && (
          <button
            type="button"
            onClick={() =>
              run(async () => {
                await api.revokeOtherSessions();
                setSessions(await api.sessions());
              })
            }
          >
            {t('web.settings.revokeOthers')}
          </button>
        )}
      </section>

      <form className="card" aria-labelledby="codes-settings-title" onSubmit={issueCodes}>
        <h2 id="codes-settings-title">{t('web.settings.codesTitle')}</h2>
        {codesLeft !== null && <p>{t('web.settings.codesRemaining', { count: codesLeft })}</p>}
        {newCodes && <RecoveryCodes codes={newCodes} />}
        <p className="muted">{t('web.settings.newCodesHint')}</p>
        <PasswordInput
          name="codesPassword"
          label={t('web.settings.password')}
          value={codesPassword}
          onChange={setCodesPassword}
        />
        <button type="submit">{t('web.settings.newCodes')}</button>
      </form>

      <section className="card" aria-labelledby="data-title">
        <h2 id="data-title">{t('web.settings.dataTitle')}</h2>
        <button type="button" onClick={exportData}>
          {t('web.settings.export')}
        </button>
      </section>

      <form className="card danger" aria-labelledby="delete-title" onSubmit={deleteAccount}>
        <h2 id="delete-title">{t('web.settings.deleteTitle')}</h2>
        <p>{t('web.settings.deleteWarning')}</p>
        <PasswordInput
          name="deletePassword"
          label={t('web.settings.password')}
          value={deletePassword}
          onChange={setDeletePassword}
        />
        <button type="submit" className="danger">
          {t('web.settings.deleteConfirm')}
        </button>
      </form>
    </div>
  );
}
