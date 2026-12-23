import { useTranslation } from 'react-i18next';
import { hrefOf } from '../router.js';

const SECTIONS = [
  'play',
  'laws',
  'vote',
  'clock',
  'social',
  'watch',
  'analysis',
  'safety',
] as const;

/** Static help (PLAN-M7 M7.6): every text comes from i18n. */
export function HelpPage() {
  const { t } = useTranslation();
  return (
    <section className="card help">
      <h1>{t('web.help.title')}</h1>
      <p>
        <a className="button primary" href={hrefOf({ name: 'tutorial' })}>
          {t('web.tutorial.open')}
        </a>
      </p>
      {SECTIONS.map((s) => (
        <article key={s}>
          <h2>{t(`web.help.${s}.title`)}</h2>
          <p>{t(`web.help.${s}.body`)}</p>
        </article>
      ))}
    </section>
  );
}
