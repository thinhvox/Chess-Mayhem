import { useState } from 'react';
import { useTranslation } from 'react-i18next';

/** Shows freshly issued recovery codes once (PLAN-M5 C-01). */
export function RecoveryCodes({
  codes,
  onDone,
}: {
  readonly codes: readonly string[];
  readonly onDone?: () => void;
}) {
  const { t } = useTranslation();
  const [copied, setCopied] = useState(false);
  const copy = () => {
    void navigator.clipboard
      ?.writeText(codes.join('\n'))
      .then(() => setCopied(true))
      .catch(() => undefined);
  };
  return (
    <section className="recovery-codes" aria-labelledby="codes-title">
      <h2 id="codes-title">{t('web.codes.title')}</h2>
      <p>{t('web.codes.intro')}</p>
      <ol className="codes">
        {codes.map((c) => (
          <li key={c}>
            <code>{c}</code>
          </li>
        ))}
      </ol>
      <div className="row">
        <button type="button" onClick={copy}>
          {t(copied ? 'web.codes.copied' : 'web.codes.copy')}
        </button>
        {onDone && (
          <button type="button" onClick={onDone}>
            {t('web.codes.done')}
          </button>
        )}
      </div>
    </section>
  );
}
