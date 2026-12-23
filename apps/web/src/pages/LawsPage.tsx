import { useTranslation } from 'react-i18next';
import { LAW_ART } from '../laws/art.js';
import { LawIcon } from '../laws/LawIcon.js';
import { playLaw } from '../sound.js';

/** Every special law with its picture, text and tune. */
export function LawsPage() {
  const { t } = useTranslation();
  const ids = Object.keys(LAW_ART);
  return (
    <section className="laws-page">
      <h1>{t('web.lawsPage.title', { count: ids.length })}</h1>
      <p className="muted">{t('web.lawsPage.legend')}</p>
      <ul>
        {ids.map((id) => {
          const name = t(`laws.${id}.name`);
          return (
            <li key={id}>
              <LawIcon id={id} />
              <div>
                <h2>{name}</h2>
                <p>{t(`laws.${id}.description`)}</p>
                <button
                  type="button"
                  className="link-button"
                  aria-label={t('web.lawsPage.listenTo', { law: name })}
                  onClick={() => playLaw(id)}
                >
                  {t('web.lawsPage.listen')}
                </button>
              </div>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
