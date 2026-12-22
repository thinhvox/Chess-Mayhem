import { isLocale } from '@chess/i18n';
import type { ChangelogEntry, StatusView } from '@chess/shared';
import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { api } from '../api.js';
import { errorText } from '../errors.js';

/** Versions and the changelog (PLAN-M7 F-09), in the reader's language. */
export function ChangelogPage() {
  const { t, i18n } = useTranslation();
  const [entries, setEntries] = useState<ChangelogEntry[] | null>(null);
  const [status, setStatus] = useState<StatusView | null>(null);
  const [error, setError] = useState<string | null>(null);
  useEffect(() => {
    api.changelog().then(setEntries, (err: unknown) => setError(errorText(t, err)));
    api.status().then(setStatus, () => undefined);
  }, [t]);
  const lang = isLocale(i18n.language) ? i18n.language : 'vi';
  return (
    <section className="card">
      <h1>{t('web.changelog.title')}</h1>
      {status && (
        <p className="muted">
          {t('web.changelog.versions', { app: status.appVersion, engine: status.engineVersion })}
        </p>
      )}
      {error && (
        <p className="error" role="alert">
          {error}
        </p>
      )}
      {entries?.length === 0 && <p>{t('web.changelog.empty')}</p>}
      {entries?.map((e) => (
        <article key={e.id}>
          <h2>
            {e.version} — {e.title[lang]}
          </h2>
          <p className="muted">{new Date(e.createdAt).toLocaleDateString(i18n.language)}</p>
          <p className="pre-line">{e.body[lang]}</p>
        </article>
      ))}
    </section>
  );
}
