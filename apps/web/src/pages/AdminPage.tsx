import {
  MAINTENANCE_MODES,
  MOD_PERMISSIONS,
  SANCTION_TYPES,
  type AppealView,
  type AuditEntry,
  type FlaggedUser,
  type ModPermission,
  type ReportView,
  type SanctionType,
  type SanctionView,
  type StaffView,
  type SystemConfig,
  type UserView,
} from '@chess/shared';
import { useCallback, useEffect, useState, type FormEvent, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { api, type EvidenceMessage } from '../api.js';
import { errorText } from '../errors.js';
import { hrefOf } from '../router.js';

const TABS = [
  'reports',
  'sanctions',
  'appeals',
  'settings',
  'laws',
  'staff',
  'changelog',
  'audit',
] as const;
type Tab = (typeof TABS)[number];
/** Tabs only an Admin can use (the server checks every request anyway). */
const ADMIN_ONLY: readonly Tab[] = ['appeals', 'settings', 'laws', 'staff', 'changelog'];

/** Admin and Moderator dashboard (PLAN-M7 F-01 → F-09). */
export function AdminPage({ user }: { readonly user: UserView }) {
  const { t } = useTranslation();
  const tabs = TABS.filter((tab) => user.role === 'admin' || !ADMIN_ONLY.includes(tab));
  const [tab, setTab] = useState<Tab>('reports');
  if (user.role !== 'admin' && user.role !== 'moderator') return <p>{t('web.notFound')}</p>;
  return (
    <section className="admin">
      <h1>{t('web.admin.title')}</h1>
      <div className="row" role="tablist">
        {tabs.map((x) => (
          <button
            key={x}
            type="button"
            role="tab"
            aria-selected={tab === x}
            onClick={() => setTab(x)}
          >
            {t(`web.admin.tabs.${x}`)}
          </button>
        ))}
      </div>
      <div className="card">
        {tab === 'reports' && <ReportsTab />}
        {tab === 'sanctions' && <SanctionsTab />}
        {tab === 'appeals' && <AppealsTab />}
        {tab === 'settings' && <SettingsTab />}
        {tab === 'laws' && <LawsTab />}
        {tab === 'staff' && <StaffTab />}
        {tab === 'changelog' && <ChangelogTab />}
        {tab === 'audit' && <AuditTab />}
      </div>
    </section>
  );
}

/** Loads with `get`, shows errors, reloads after each action. */
function useLoad<T>(get: () => Promise<T>) {
  const { t } = useTranslation();
  const [data, setData] = useState<T | null>(null);
  const [error, setError] = useState<string | null>(null);
  const load = useCallback(
    () =>
      get().then(
        (d) => {
          setData(d);
          setError(null);
        },
        (err: unknown) => setError(errorText(t, err)),
      ),
    [t],
  );
  useEffect(() => {
    void load();
  }, [load]);
  const act = async (fn: () => Promise<unknown>) => {
    setError(null);
    try {
      await fn();
      await load();
    } catch (err) {
      setError(errorText(t, err));
    }
  };
  return { data, error, act, load };
}

function ErrorLine({ error }: { readonly error: string | null }) {
  return error ? (
    <p className="error" role="alert">
      {error}
    </p>
  ) : null;
}

const date = (iso: string, lang: string) => new Date(iso).toLocaleString(lang);

function ReportsTab() {
  const { t, i18n } = useTranslation();
  const { data, error, act } = useLoad(async () => ({
    flagged: await api.admin.flagged(),
    reports: await api.admin.reports(),
  }));
  const [evidence, setEvidence] = useState<{ id: string; messages: EvidenceMessage[] } | null>(
    null,
  );
  const [notes, setNotes] = useState<Record<string, string>>({});
  if (!data) return <ErrorLine error={error} />;
  return (
    <>
      <h2>{t('web.admin.flagged')}</h2>
      {data.flagged.length === 0 ? (
        <p className="muted">{t('web.admin.nothing')}</p>
      ) : (
        <ul>
          {data.flagged.map((f: FlaggedUser) => (
            <li key={f.username}>
              <a href={hrefOf({ name: 'profile', username: f.username })}>{f.username}</a> —{' '}
              {t('web.admin.openReports', { count: f.openReports })}
            </li>
          ))}
        </ul>
      )}
      <h2>{t('web.admin.openReportsTitle')}</h2>
      <ErrorLine error={error} />
      {data.reports.length === 0 && <p className="muted">{t('web.admin.nothing')}</p>}
      {data.reports.map((r: ReportView) => (
        <article key={r.id} className="report">
          <p>
            <strong>{r.target}</strong> — {t(`web.report.reasons.${r.reason}`)} ·{' '}
            {t('web.admin.by', { username: r.reporter })} · {date(r.createdAt, i18n.language)}
          </p>
          {r.note && <p className="pre-line">{r.note}</p>}
          <div className="row">
            <input
              aria-label={t('web.admin.note')}
              placeholder={t('web.admin.note')}
              value={notes[r.id] ?? ''}
              onChange={(e) => setNotes({ ...notes, [r.id]: e.target.value })}
            />
            <button
              type="button"
              onClick={() =>
                void act(() => api.admin.resolveReport(r.id, 'resolved', notes[r.id] ?? ''))
              }
            >
              {t('web.admin.resolve')}
            </button>
            <button
              type="button"
              onClick={() =>
                void act(() => api.admin.resolveReport(r.id, 'dismissed', notes[r.id] ?? ''))
              }
            >
              {t('web.admin.dismiss')}
            </button>
            <button
              type="button"
              onClick={() =>
                void act(async () =>
                  setEvidence({ id: r.id, messages: await api.admin.evidence(r.id) }),
                )
              }
            >
              {t('web.admin.evidence')}
            </button>
          </div>
          {evidence?.id === r.id && (
            <ol className="evidence">
              {evidence.messages.length === 0 && (
                <li className="muted">{t('web.admin.noMessages')}</li>
              )}
              {evidence.messages.map((m) => (
                <li key={m.id}>
                  <strong>{m.from}</strong>: {m.text}{' '}
                  {m.removed ? (
                    <span className="muted">{t('web.admin.removed')}</span>
                  ) : (
                    <button
                      type="button"
                      className="link-button"
                      onClick={() =>
                        void act(async () => {
                          await api.admin.removeMessage(m.id);
                          setEvidence({ id: r.id, messages: await api.admin.evidence(r.id) });
                        })
                      }
                    >
                      {t('web.admin.removeMessage')}
                    </button>
                  )}
                </li>
              ))}
            </ol>
          )}
        </article>
      ))}
    </>
  );
}

function SanctionsTab() {
  const { t, i18n } = useTranslation();
  const [username, setUsername] = useState('');
  const [list, setList] = useState<SanctionView[] | null>(null);
  const [type, setType] = useState<SanctionType>('warning');
  const [reason, setReason] = useState('');
  const [hours, setHours] = useState(24);
  const [error, setError] = useState<string | null>(null);
  const timed = type === 'chat_mute' || type === 'suspension';
  const run = async (fn: () => Promise<unknown>) => {
    setError(null);
    try {
      await fn();
      setList(await api.admin.sanctions(username.trim()));
    } catch (err) {
      setError(errorText(t, err));
    }
  };
  const give = (e: FormEvent) => {
    e.preventDefault();
    void run(() =>
      api.admin.sanction({
        username: username.trim(),
        type,
        reason: reason.trim(),
        ...(timed && { hours }),
      }),
    );
  };
  return (
    <>
      <form
        className="row"
        onSubmit={(e) => {
          e.preventDefault();
          void run(async () => undefined);
        }}
      >
        <label>
          {t('web.admin.username')}
          <input value={username} onChange={(e) => setUsername(e.target.value)} />
        </label>
        <button type="submit" disabled={!username.trim()}>
          {t('web.admin.lookUp')}
        </button>
      </form>
      <ErrorLine error={error} />
      {list && (
        <>
          <ul>
            {list.length === 0 && <li className="muted">{t('web.admin.nothing')}</li>}
            {list.map((s) => (
              <li key={s.id}>
                {t(`web.sanction.type.${s.type}`)} — {s.reason} · {date(s.createdAt, i18n.language)}
                {s.active ? ` · ${t('web.admin.active')}` : ''}
                {s.appeal && ` · ${t(`web.appeal.status.${s.appeal.status}`)}`}{' '}
                {s.active && (
                  <button
                    type="button"
                    onClick={() => void run(() => api.admin.liftSanction(s.id, ''))}
                  >
                    {t('web.admin.lift')}
                  </button>
                )}
              </li>
            ))}
          </ul>
          <form onSubmit={give}>
            <h2>{t('web.admin.give')}</h2>
            <label>
              {t('web.admin.type')}
              <select value={type} onChange={(e) => setType(e.target.value as SanctionType)}>
                {SANCTION_TYPES.map((x) => (
                  <option key={x} value={x}>
                    {t(`web.sanction.type.${x}`)}
                  </option>
                ))}
              </select>
            </label>
            {timed && (
              <label>
                {t('web.admin.hours')}
                <input
                  type="number"
                  min={1}
                  max={8760}
                  value={hours}
                  onChange={(e) => setHours(Number(e.target.value))}
                />
              </label>
            )}
            <label>
              {t('web.admin.reason')}
              <input value={reason} onChange={(e) => setReason(e.target.value)} />
            </label>
            <button type="submit" disabled={!reason.trim()}>
              {t('web.admin.apply')}
            </button>
          </form>
        </>
      )}
    </>
  );
}

function AppealsTab() {
  const { t, i18n } = useTranslation();
  const { data, error, act } = useLoad(() => api.admin.appeals());
  const [notes, setNotes] = useState<Record<string, string>>({});
  if (!data) return <ErrorLine error={error} />;
  return (
    <>
      <ErrorLine error={error} />
      {data.length === 0 && <p className="muted">{t('web.admin.nothing')}</p>}
      {data.map((a: AppealView) => (
        <article key={a.id}>
          <p>
            <strong>{a.username}</strong> · {date(a.createdAt, i18n.language)}
          </p>
          <p className="pre-line">{a.text}</p>
          <input
            aria-label={t('web.admin.note')}
            placeholder={t('web.admin.note')}
            value={notes[a.id] ?? ''}
            onChange={(e) => setNotes({ ...notes, [a.id]: e.target.value })}
          />
          <button
            type="button"
            onClick={() => void act(() => api.admin.decideAppeal(a.id, true, notes[a.id] ?? ''))}
          >
            {t('web.admin.accept')}
          </button>
          <button
            type="button"
            onClick={() => void act(() => api.admin.decideAppeal(a.id, false, notes[a.id] ?? ''))}
          >
            {t('web.admin.reject')}
          </button>
        </article>
      ))}
    </>
  );
}

const NUMBER_SETTINGS = [
  'reportThreshold',
  'spectatorDelaySec',
  'maxSpectators',
  'directChatRetentionDays',
  'matchChatRetentionDays',
  'analysisRetentionDays',
] as const;

function SettingsTab() {
  const { t } = useTranslation();
  const { data, error, act } = useLoad(() => api.admin.settings());
  const [draft, setDraft] = useState<SystemConfig | null>(null);
  useEffect(() => setDraft(data), [data]);
  if (!draft) return <ErrorLine error={error} />;
  const save = (e: FormEvent) => {
    e.preventDefault();
    void act(() =>
      api.admin.updateSettings({
        maintenance: draft.maintenance,
        reportThreshold: draft.reportThreshold,
        spectatorDelaySec: draft.spectatorDelaySec,
        maxSpectators: draft.maxSpectators,
        directChatRetentionDays: draft.directChatRetentionDays,
        matchChatRetentionDays: draft.matchChatRetentionDays,
        analysisRetentionDays: draft.analysisRetentionDays,
      }),
    );
  };
  return (
    <form onSubmit={save}>
      <ErrorLine error={error} />
      <label>
        {t('web.admin.maintenance')}
        <select
          value={draft.maintenance.mode}
          onChange={(e) =>
            setDraft({
              ...draft,
              maintenance: {
                ...draft.maintenance,
                mode: e.target.value as SystemConfig['maintenance']['mode'],
              },
            })
          }
        >
          {MAINTENANCE_MODES.map((m) => (
            <option key={m} value={m}>
              {t(`web.admin.maintenanceMode.${m}`)}
            </option>
          ))}
        </select>
      </label>
      <label>
        {t('web.admin.notice')}
        <input
          value={draft.maintenance.notice}
          maxLength={500}
          onChange={(e) =>
            setDraft({ ...draft, maintenance: { ...draft.maintenance, notice: e.target.value } })
          }
        />
      </label>
      {NUMBER_SETTINGS.map((k) => (
        <label key={k}>
          {t(`web.admin.settingsLabels.${k}`)}
          <input
            type="number"
            min={0}
            value={draft[k]}
            onChange={(e) => setDraft({ ...draft, [k]: Number(e.target.value) })}
          />
        </label>
      ))}
      <button type="submit">{t('web.admin.save')}</button>
    </form>
  );
}

function LawsTab() {
  const { t } = useTranslation();
  const { data, error, act } = useLoad(() => api.admin.laws());
  if (!data) return <ErrorLine error={error} />;
  return (
    <>
      <ErrorLine error={error} />
      <p className="muted">{t('web.admin.lawsHint')}</p>
      <ul className="law-toggles">
        {data.map((l) => (
          <li key={l.id}>
            <label className="inline">
              <input
                type="checkbox"
                checked={l.enabled}
                onChange={(e) => void act(() => api.admin.setLaw(l.id, e.target.checked))}
              />
              {l.id} — {t(`laws.${l.id}.name`)}
            </label>
          </li>
        ))}
      </ul>
    </>
  );
}

function StaffTab() {
  const { t } = useTranslation();
  const { data, error, act } = useLoad(() => api.admin.staff());
  const [username, setUsername] = useState('');
  const [perms, setPerms] = useState<ModPermission[]>(['reports']);
  if (!data) return <ErrorLine error={error} />;
  const toggle = (p: ModPermission) =>
    setPerms(perms.includes(p) ? perms.filter((x) => x !== p) : [...perms, p]);
  return (
    <>
      <ErrorLine error={error} />
      <ul>
        {data.map((s: StaffView) => (
          <li key={s.username}>
            {s.username} — {t(`web.admin.role.${s.role}`)}
            {s.permissions.length > 0 &&
              ` (${s.permissions.map((p) => t(`web.admin.perm.${p}`)).join(', ')})`}{' '}
            {s.role === 'moderator' && (
              <button
                type="button"
                onClick={() => void act(() => api.admin.setStaff(s.username, 'player', []))}
              >
                {t('web.admin.demote')}
              </button>
            )}
          </li>
        ))}
      </ul>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          void act(() => api.admin.setStaff(username.trim(), 'moderator', perms));
        }}
      >
        <h2>{t('web.admin.makeModerator')}</h2>
        <label>
          {t('web.admin.username')}
          <input value={username} onChange={(e) => setUsername(e.target.value)} />
        </label>
        {MOD_PERMISSIONS.map((p) => (
          <label key={p} className="inline">
            <input type="checkbox" checked={perms.includes(p)} onChange={() => toggle(p)} />
            {t(`web.admin.perm.${p}`)}
          </label>
        ))}
        <button type="submit" disabled={!username.trim()}>
          {t('web.admin.apply')}
        </button>
      </form>
    </>
  );
}

function ChangelogTab() {
  const { t } = useTranslation();
  const { data, error, act } = useLoad(() => api.changelog());
  const empty = { version: '', titleVi: '', titleEn: '', bodyVi: '', bodyEn: '' };
  const [f, setF] = useState(empty);
  if (!data) return <ErrorLine error={error} />;
  const field = (k: keyof typeof empty, multiline = false): ReactNode => (
    <label key={k}>
      {t(`web.admin.changelogFields.${k}`)}
      {multiline ? (
        <textarea value={f[k]} onChange={(e) => setF({ ...f, [k]: e.target.value })} />
      ) : (
        <input value={f[k]} onChange={(e) => setF({ ...f, [k]: e.target.value })} />
      )}
    </label>
  );
  return (
    <>
      <ErrorLine error={error} />
      <form
        onSubmit={(e) => {
          e.preventDefault();
          void act(async () => {
            await api.admin.addChangelog({
              version: f.version.trim(),
              title: { vi: f.titleVi.trim(), en: f.titleEn.trim() },
              body: { vi: f.bodyVi.trim(), en: f.bodyEn.trim() },
            });
            setF(empty);
          });
        }}
      >
        {field('version')}
        {field('titleVi')}
        {field('titleEn')}
        {field('bodyVi', true)}
        {field('bodyEn', true)}
        <button type="submit">{t('web.admin.add')}</button>
      </form>
      <ul>
        {data.map((e) => (
          <li key={e.id}>
            {e.version} — {e.title.vi} / {e.title.en}{' '}
            <button type="button" onClick={() => void act(() => api.admin.deleteChangelog(e.id))}>
              {t('web.admin.delete')}
            </button>
          </li>
        ))}
      </ul>
    </>
  );
}

function AuditTab() {
  const { t, i18n } = useTranslation();
  const [page, setPage] = useState(1);
  const [entries, setEntries] = useState<AuditEntry[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  useEffect(() => {
    api.admin.audit(page).then(setEntries, (err: unknown) => setError(errorText(t, err)));
  }, [page, t]);
  return (
    <>
      <ErrorLine error={error} />
      <table>
        <thead>
          <tr>
            <th>{t('web.admin.when')}</th>
            <th>{t('web.admin.actor')}</th>
            <th>{t('web.admin.action')}</th>
            <th>{t('web.admin.target')}</th>
          </tr>
        </thead>
        <tbody>
          {entries?.map((e) => (
            <tr key={e.id}>
              <td>{date(e.createdAt, i18n.language)}</td>
              <td>{e.actor ?? t('web.admin.system')}</td>
              <td>
                <code>{e.action}</code>
              </td>
              <td>{e.target ?? '—'}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <div className="row">
        <button type="button" disabled={page === 1} onClick={() => setPage(page - 1)}>
          {t('web.admin.prev')}
        </button>
        <span>{page}</span>
        <button type="button" onClick={() => setPage(page + 1)}>
          {t('web.admin.next')}
        </button>
      </div>
    </>
  );
}
