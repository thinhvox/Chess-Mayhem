import type { StatusView } from '@chess/shared';
import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { api } from '../api.js';

export const STATUS_POLL_MS = 60_000;

/** Maintenance notice for everyone, logged in or not (PLAN-M7 F-07). */
export function MaintenanceBanner() {
  const { t } = useTranslation();
  const [status, setStatus] = useState<StatusView | null>(null);
  useEffect(() => {
    let alive = true;
    const load = () =>
      api
        .status()
        .then((s) => alive && setStatus(s))
        .catch(() => undefined);
    void load();
    const timer = setInterval(() => void load(), STATUS_POLL_MS);
    return () => {
      alive = false;
      clearInterval(timer);
    };
  }, []);
  if (!status || status.maintenance.mode === 'off') return null;
  return (
    <div className="banner" role="status">
      {t(`web.maintenance.${status.maintenance.mode}`)}
      {status.maintenance.notice && ` ${status.maintenance.notice}`}
    </div>
  );
}
