import type { SanctionView } from '@chess/shared';
import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { api } from '../api.js';
import { errorText } from '../errors.js';

/**
 * What a suspended or banned player sees (PLAN-M7 F-04, F-05): the decisions about them and one
 * appeal per decision, until its deadline. Everything else is closed to them.
 */
export function RestrictedPage({ onLogout }: { readonly onLogout: () => unknown }) {
  const { t, i18n } = useTranslation();
  const [list, setList] = useState<SanctionView[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const load = () =>
    api
      .myRestrictions()
      .then(setList)
      .catch((err: unknown) => setError(errorText(t, err)));
  useEffect(() => {
    void load();
  }, []);
  const date = (iso: string) => new Date(iso).toLocaleString(i18n.language);

  return (
    <section className="card">
      <h1>{t('web.restricted.title')}</h1>
      <p>{t('web.restricted.intro')}</p>
      {error && (
        <p className="error" role="alert">
          {error}
        </p>
      )}
      {list?.map((s) => (
        <SanctionItem key={s.id} s={s} date={date} onDone={() => void load()} />
      ))}
      <button type="button" onClick={() => void onLogout()}>
        {t('web.nav.logout')}
      </button>
    </section>
  );
}

function SanctionItem({
  s,
  date,
  onDone,
}: {
  readonly s: SanctionView;
  readonly date: (iso: string) => string;
  readonly onDone: () => void;
}) {
  const { t } = useTranslation();
  const [text, setText] = useState('');
  const [error, setError] = useState<string | null>(null);
  const open = !s.appeal && !s.liftedAt && new Date(s.appealDeadline).getTime() > Date.now();
  const send = async () => {
    setError(null);
    try {
      await api.appeal(s.id, text.trim());
      onDone();
    } catch (err) {
      setError(errorText(t, err));
    }
  };
  return (
    <article className="sanction">
      <h2>{t(`web.sanction.type.${s.type}`)}</h2>
      <p>{t('web.sanction.reason', { reason: s.reason })}</p>
      <p className="muted">
        {s.endsAt
          ? t('web.sanction.until', { date: date(s.endsAt) })
          : s.type === 'ban'
            ? t('web.sanction.forever')
            : ''}
        {s.liftedAt && ` ${t('web.sanction.lifted')}`}
      </p>
      {s.appeal && (
        <p>
          {t(`web.appeal.status.${s.appeal.status}`)}
          {s.appeal.decision && ` — ${s.appeal.decision}`}
        </p>
      )}
      {open && (
        <div>
          <label>
            {t('web.appeal.label', { date: date(s.appealDeadline) })}
            <textarea value={text} maxLength={2000} onChange={(e) => setText(e.target.value)} />
          </label>
          <button type="button" disabled={!text.trim()} onClick={() => void send()}>
            {t('web.appeal.send')}
          </button>
        </div>
      )}
      {error && (
        <p className="error" role="alert">
          {error}
        </p>
      )}
    </article>
  );
}
