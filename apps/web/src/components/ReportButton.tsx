import { REPORT_NOTE_MAX, REPORT_REASONS, type ReportReason } from '@chess/shared';
import { useState, type FormEvent } from 'react';
import { useTranslation } from 'react-i18next';
import { api } from '../api.js';
import { errorText } from '../errors.js';

/** "Report" on a profile or in a match (PLAN-M7 F-03); the reported player never sees who. */
export function ReportButton({
  username,
  matchId,
}: {
  readonly username: string;
  readonly matchId?: string;
}) {
  const { t } = useTranslation();
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState<ReportReason>('abuse');
  const [note, setNote] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [sent, setSent] = useState(false);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    try {
      await api.report({
        username,
        reason,
        ...(note.trim() && { note: note.trim() }),
        ...(matchId && { matchId }),
      });
      setSent(true);
      setOpen(false);
    } catch (err) {
      setError(errorText(t, err));
    }
  };

  if (sent) return <span className="muted">{t('web.report.sent')}</span>;
  if (!open) {
    return (
      <button type="button" className="link-button" onClick={() => setOpen(true)}>
        {t('web.report.open')}
      </button>
    );
  }
  return (
    <form className="report-form" onSubmit={(e) => void submit(e)}>
      <label>
        {t('web.report.reason')}
        <select value={reason} onChange={(e) => setReason(e.target.value as ReportReason)}>
          {REPORT_REASONS.map((r) => (
            <option key={r} value={r}>
              {t(`web.report.reasons.${r}`)}
            </option>
          ))}
        </select>
      </label>
      <label>
        {t('web.report.note')}
        <textarea
          value={note}
          maxLength={REPORT_NOTE_MAX}
          onChange={(e) => setNote(e.target.value)}
        />
      </label>
      {error && (
        <p className="error" role="alert">
          {error}
        </p>
      )}
      <button type="submit">{t('web.report.submit')}</button>{' '}
      <button type="button" onClick={() => setOpen(false)}>
        {t('web.report.cancel')}
      </button>
    </form>
  );
}
