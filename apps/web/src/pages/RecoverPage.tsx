import { PASSWORD_MAX, PASSWORD_MIN, USERNAME_MAX } from '@chess/shared';
import { useState, type FormEvent } from 'react';
import { useTranslation } from 'react-i18next';
import { api } from '../api.js';
import { errorText } from '../errors.js';
import { hrefOf, navigate } from '../router.js';
import { useSession } from '../session.js';

/** Password reset with a one-time recovery code (Q-13, PLAN-M5 C-01). */
export function RecoverPage() {
  const { t } = useTranslation();
  const { setUser } = useSession();
  const [username, setUsername] = useState('');
  const [code, setCode] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      setUser(await api.recover(username, code, password));
      navigate({ name: 'lobby' });
    } catch (err) {
      setError(errorText(t, err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <form className="card auth" onSubmit={(e) => void submit(e)}>
      <h1>{t('web.recover.title')}</h1>
      <p>{t('web.recover.intro')}</p>
      <label>
        {t('web.auth.username')}
        <input
          name="username"
          autoComplete="username"
          required
          maxLength={USERNAME_MAX}
          value={username}
          onChange={(e) => setUsername(e.target.value)}
        />
      </label>
      <label>
        {t('web.recover.code')}
        <input
          name="code"
          autoComplete="off"
          required
          maxLength={32}
          value={code}
          onChange={(e) => setCode(e.target.value)}
        />
      </label>
      <label>
        {t('web.recover.newPassword')}
        <input
          name="newPassword"
          type="password"
          autoComplete="new-password"
          required
          minLength={PASSWORD_MIN}
          maxLength={PASSWORD_MAX}
          value={password}
          onChange={(e) => setPassword(e.target.value)}
        />
        <small>{t('web.auth.passwordHint')}</small>
      </label>
      {error && (
        <p className="error" role="alert">
          {error}
        </p>
      )}
      <button type="submit" disabled={busy}>
        {t('web.recover.submit')}
      </button>
      <a href={hrefOf({ name: 'login' })}>{t('web.auth.toLogin')}</a>
    </form>
  );
}
