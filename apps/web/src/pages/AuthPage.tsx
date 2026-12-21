import { PASSWORD_MAX, PASSWORD_MIN, USERNAME_MAX, USERNAME_MIN } from '@chess/shared';
import { useState, type FormEvent } from 'react';
import { useTranslation } from 'react-i18next';
import { api } from '../api.js';
import { errorText } from '../errors.js';
import { hrefOf, navigate } from '../router.js';
import { takeTarget, useSession } from '../session.js';

export function AuthPage({ mode }: { readonly mode: 'login' | 'register' }) {
  const { t } = useTranslation();
  const { setUser } = useSession();
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const user =
        mode === 'login'
          ? await api.login(username, password)
          : await api.register(username, password);
      setUser(user);
      const target = takeTarget();
      if (target) window.location.hash = target;
      else navigate({ name: 'lobby' });
    } catch (err) {
      setError(errorText(t, err));
    } finally {
      setBusy(false);
    }
  };

  const register = mode === 'register';
  return (
    <form className="card auth" onSubmit={(e) => void submit(e)}>
      <h1>{t(register ? 'web.auth.registerTitle' : 'web.auth.loginTitle')}</h1>
      <label>
        {t('web.auth.username')}
        <input
          name="username"
          autoComplete="username"
          required
          minLength={register ? USERNAME_MIN : 1}
          maxLength={USERNAME_MAX}
          pattern={register ? '[A-Za-z0-9_]+' : undefined}
          value={username}
          onChange={(e) => setUsername(e.target.value)}
        />
        {register && <small>{t('web.auth.usernameHint')}</small>}
      </label>
      <label>
        {t('web.auth.password')}
        <input
          name="password"
          type="password"
          autoComplete={register ? 'new-password' : 'current-password'}
          required
          minLength={register ? PASSWORD_MIN : 1}
          maxLength={PASSWORD_MAX}
          value={password}
          onChange={(e) => setPassword(e.target.value)}
        />
        {register && <small>{t('web.auth.passwordHint')}</small>}
      </label>
      {error && (
        <p className="error" role="alert">
          {error}
        </p>
      )}
      <button type="submit" disabled={busy}>
        {t(register ? 'web.auth.register' : 'web.auth.login')}
      </button>
      <a href={hrefOf({ name: register ? 'login' : 'register' })}>
        {t(register ? 'web.auth.toLogin' : 'web.auth.toRegister')}
      </a>
    </form>
  );
}
