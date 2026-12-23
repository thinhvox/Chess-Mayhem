import type { AnalysisLevel, GameAnalysis, MoveAnalysis } from '@chess/engine';
import type { AnalysisProgress, AnalysisView } from '@chess/shared';
import { useCallback, useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { AnalysisSummary } from '../analysis/Summary.js';
import { LabelBadge } from '../analysis/MoveVerdict.js';
import { api } from '../api.js';
import { errorText } from '../errors.js';
import { getSocket } from '../socket.js';

/** Post-match analysis for the two players (PLAN-M7 F-11): Basic, Advanced, Deep. */
export function AnalysisPanel({
  matchId,
  me,
  onPly,
  white,
  black,
  onResult,
}: {
  readonly matchId: string;
  readonly me: string;
  /** Jump the board to this move. */
  readonly onPly: (ply: number) => void;
  readonly white: string;
  readonly black: string;
  /** The finished analysis on show (null while there is none), for the board beside it. */
  readonly onResult?: (analysis: GameAnalysis | null) => void;
}) {
  const { t } = useTranslation();
  const [list, setList] = useState<AnalysisView[]>([]);
  const [shown, setShown] = useState<AnalysisLevel>('basic');
  const [error, setError] = useState<string | null>(null);
  const [live, setLive] = useState<Partial<Record<AnalysisLevel, AnalysisProgress>>>({});

  const load = useCallback(
    () =>
      api.analyses(matchId).then(
        (a) => {
          setList(a);
          setError(null);
        },
        (err: unknown) => setError(errorText(t, err)),
      ),
    [matchId, t],
  );
  useEffect(() => {
    void load();
    const socket = getSocket();
    const onProgress = (p: AnalysisProgress) => {
      if (p.matchId !== matchId) return;
      setLive((l) => ({ ...l, [p.level]: p }));
      if (p.done === p.total) setTimeout(() => void load(), 300);
    };
    socket.on('analysis:progress', onProgress);
    // Basic starts by itself when the match ends; ask again while it is not done.
    const timer = setInterval(() => void load(), 5_000);
    return () => {
      socket.off('analysis:progress', onProgress);
      clearInterval(timer);
    };
  }, [matchId, load]);

  const act = async (fn: () => Promise<void>) => {
    setError(null);
    try {
      await fn();
      await load();
    } catch (err) {
      setError(errorText(t, err));
    }
  };

  const byLevel = (l: AnalysisLevel) => list.find((a) => a.level === l);
  const current = byLevel(shown);
  const result = current?.status === 'done' ? current.result : null;
  // The list is fetched again every few seconds: tell the board only about a new analysis.
  const version = result ? `${shown}/${current!.finishedAt}` : null;
  useEffect(() => {
    onResult?.(result);
  }, [version, onResult]);
  return (
    <section className="analysis" aria-labelledby="analysis-title">
      <h2 id="analysis-title">{t('web.analysis.title')}</h2>
      <div className="row" role="tablist">
        {(['basic', 'advanced', 'deep'] as const).map((l) => (
          <button
            key={l}
            type="button"
            role="tab"
            aria-selected={shown === l}
            onClick={() => setShown(l)}
          >
            {t(`web.analysis.level.${l}`)}
          </button>
        ))}
      </div>
      {error && (
        <p className="error" role="alert">
          {error}
        </p>
      )}
      <LevelState
        view={current}
        progress={live[shown] ?? null}
        mine={current?.requestedBy === me}
        onRequest={
          shown === 'basic' ? null : () => void act(() => api.requestAnalysis(matchId, shown))
        }
        onCancel={
          shown === 'basic' ? null : () => void act(() => api.cancelAnalysis(matchId, shown))
        }
        onDelete={
          shown === 'basic' ? null : () => void act(() => api.deleteAnalysis(matchId, shown))
        }
      />
      {result && (
        <>
          <AnalysisSummary analysis={result} white={white} black={black} />
          {shown === 'basic' && <p className="muted">{t('web.analysis.basicHint')}</p>}
          <details>
            <summary>{t('web.analysis.allMoves')}</summary>
            <ol className="analysis-moves">
              {result.moves.map((m) => (
                <MoveRow key={m.ply} m={m} onPly={onPly} />
              ))}
            </ol>
          </details>
        </>
      )}
    </section>
  );
}

function LevelState({
  view,
  progress,
  mine,
  onRequest,
  onCancel,
  onDelete,
}: {
  readonly view: AnalysisView | undefined;
  readonly progress: AnalysisProgress | null;
  readonly mine: boolean;
  readonly onRequest: (() => void) | null;
  readonly onCancel: (() => void) | null;
  readonly onDelete: (() => void) | null;
}) {
  const { t } = useTranslation();
  const p = view?.progress ?? progress;
  if (!view) {
    return onRequest ? (
      <button type="button" onClick={onRequest}>
        {t('web.analysis.request')}
      </button>
    ) : (
      <p className="muted">{t('web.analysis.basicPending')}</p>
    );
  }
  const busy = view.status === 'queued' || view.status === 'running';
  return (
    <div className="row">
      <span role="status">
        {t(`web.analysis.status.${view.status}`)}
        {view.status === 'running' && p && ` ${t('web.analysis.progress', p)}`}
      </span>
      {busy && mine && onCancel && (
        <button type="button" onClick={onCancel}>
          {t('web.analysis.cancel')}
        </button>
      )}
      {!busy && onRequest && (
        <button type="button" onClick={onRequest}>
          {t('web.analysis.again')}
        </button>
      )}
      {mine && onDelete && !busy && (
        <button type="button" onClick={onDelete}>
          {t('web.analysis.delete')}
        </button>
      )}
    </div>
  );
}

function MoveRow({ m, onPly }: { readonly m: MoveAnalysis; readonly onPly: (p: number) => void }) {
  const { t } = useTranslation();
  const pawns = (m.lossCp / 100).toFixed(1);
  return (
    <li value={m.ply} className={`label-${m.label}`}>
      <button type="button" className="as-link" onClick={() => onPly(m.ply)}>
        {m.san}
      </button>{' '}
      <LabelBadge label={m.label} /> <strong>{t(`web.analysis.label.${m.label}`)}</strong> (
      {m.score}) {t(`web.analysis.explain.${m.explanation}`, { best: m.bestSan, pawns })}
      {m.lowConfidence && <span className="muted"> {t('web.analysis.lowConfidence')}</span>}
    </li>
  );
}
