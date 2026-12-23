import type { Color, GameAnalysis } from '@chess/engine';
import type { ReplayView } from '@chess/shared';
import { useEffect, useMemo, useRef, useState, type KeyboardEvent } from 'react';
import { useTranslation } from 'react-i18next';
import { EvalBar, EvalGraph } from '../analysis/EvalGraph.js';
import { MoveVerdict } from '../analysis/MoveVerdict.js';
import { SYMBOLS } from '../analysis/score.js';
import { api } from '../api.js';
import { PieceIcon } from '../components/PieceIcon.js';
import { AnalysisPanel } from '../components/AnalysisPanel.js';
import { Board } from '../components/Board.js';
import { LawsPanel } from '../components/LawsPanel.js';
import { errorText } from '../errors.js';
import { playerName } from '../match/names.js';
import { durationText, outcomeText } from '../match/outcome.js';
import {
  BASE_DELAY_MS,
  SPEEDS,
  clampPly,
  fenAt,
  lastMoveAt,
  lawsAt,
  timelineOf,
} from '../replay/timeline.js';
import { useSession } from '../session.js';

/** Loads a replay, then shows it (PLAN-M5 C-09). */
export function ReplayPage({ id }: { readonly id: string }) {
  const { t } = useTranslation();
  const [replay, setReplay] = useState<ReplayView | null>(null);
  const [error, setError] = useState<string | null>(null);
  useEffect(() => {
    api.replay(id).then(setReplay, (err) => setError(errorText(t, err)));
  }, [id, t]);
  if (error) {
    return (
      <p className="error" role="alert">
        {error}
      </p>
    );
  }
  if (!replay) return <p>{t('web.loading')}</p>;
  return <ReplayViewer replay={replay} />;
}

/** Step, play / pause, speed, slider, jump to a move, vote/law timeline and statistics. */
export function ReplayViewer({ replay }: { readonly replay: ReplayView }) {
  const { t } = useTranslation();
  const { user } = useSession();
  const total = replay.moves.length;
  const [ply, setPly] = useState(total);
  const [playing, setPlaying] = useState(false);
  const [analysis, setAnalysis] = useState<GameAnalysis | null>(null);
  const [speed, setSpeed] = useState<number>(1);
  const [orientation, setOrientation] = useState<Color>(
    user && user.username === replay.black.username ? 'b' : 'w',
  );
  const timeline = useMemo(() => timelineOf(replay, t), [replay, t]);

  useEffect(() => {
    if (!playing) return;
    if (ply >= total) {
      setPlaying(false);
      return;
    }
    const timer = setTimeout(() => setPly((p) => clampPly(replay, p + 1)), BASE_DELAY_MS / speed);
    return () => clearTimeout(timer);
  }, [playing, ply, speed, total, replay]);

  // Keep the move on the board in view (only the list scrolls, never the page).
  const moveList = useRef<HTMLOListElement>(null);
  useEffect(() => {
    const list = moveList.current;
    const row = list?.children[Math.max(0, Math.ceil(ply / 2) - 1)] as HTMLElement | undefined;
    if (!list || !row) return;
    list.scrollTop = row.offsetTop - list.offsetTop - list.clientHeight / 2 + row.clientHeight / 2;
  }, [ply]);

  const go = (target: number) => setPly(clampPly(replay, target));
  const togglePlay = () => {
    if (!playing && ply >= total) setPly(0);
    setPlaying(!playing);
  };
  const onKey = (e: KeyboardEvent) => {
    if (
      (e.target as HTMLElement).tagName === 'INPUT' ||
      (e.target as HTMLElement).tagName === 'SELECT'
    )
      return;
    if (e.key === 'ArrowLeft') go(ply - 1);
    else if (e.key === 'ArrowRight') go(ply + 1);
    else if (e.key === 'Home') go(0);
    else if (e.key === 'End') go(total);
    else return;
    e.preventDefault();
  };

  const white = playerName(replay.white, t);
  const black = playerName(replay.black, t);
  const current = ply === 0 ? null : replay.moves[ply - 1]!;
  const rows: Array<{ n: number; w?: number; b?: number }> = [];
  for (const m of replay.moves) {
    const n = Math.ceil(m.ply / 2);
    let row = rows.at(-1);
    if (!row || row.n !== n) rows.push((row = { n }));
    row[m.color] = m.ply;
  }
  const verdicts = new Map(analysis?.moves.map((m) => [m.ply, m]));
  const verdict = verdicts.get(ply);
  const s = replay.stats;
  const isPlayer =
    user !== null &&
    [replay.white, replay.black].some((p) => !p.bot && p.username === user.username);

  return (
    <div className="replay" onKeyDown={onKey}>
      <h1>{t('web.replay.title', { white, black })}</h1>
      <p className="result">{outcomeText(replay, t)}</p>
      <div className="match-main">
        <div className="board-column">
          {analysis && <EvalBar analysis={analysis} total={total} ply={ply} />}
          <Board
            fen={fenAt(replay, ply)}
            orientation={orientation}
            legalMoves={[]}
            lastMove={lastMoveAt(replay, ply)}
            checkedSquare={null}
            mark={verdict ? { square: verdict.uci.slice(2, 4), label: verdict.label } : null}
            hint={verdict && verdict.lossCp > 30 ? verdict.bestUci : null}
            onMove={() => undefined}
          />
          <p aria-live="polite" className="replay-position">
            {ply === 0
              ? t('web.replay.startPosition')
              : `${t('web.replay.atPly', { ply, total })} · ${current!.san}`}
          </p>
          <div className="row replay-controls">
            <button type="button" onClick={() => go(0)} disabled={ply === 0}>
              {t('web.replay.start')}
            </button>
            <button type="button" onClick={() => go(ply - 1)} disabled={ply === 0}>
              {t('web.replay.back')}
            </button>
            <button type="button" onClick={togglePlay} aria-pressed={playing}>
              {t(playing ? 'web.replay.pause' : 'web.replay.play')}
            </button>
            <button type="button" onClick={() => go(ply + 1)} disabled={ply >= total}>
              {t('web.replay.forward')}
            </button>
            <button type="button" onClick={() => go(total)} disabled={ply >= total}>
              {t('web.replay.end')}
            </button>
            <button type="button" onClick={() => setOrientation(orientation === 'w' ? 'b' : 'w')}>
              {t('web.match.flip')}
            </button>
          </div>
          <div className="row">
            <label>
              {t('web.replay.position')}
              <input
                type="range"
                name="ply"
                min={0}
                max={total}
                value={ply}
                onChange={(e) => go(Number(e.target.value))}
              />
            </label>
            <label>
              {t('web.replay.speed')}
              <select name="speed" value={speed} onChange={(e) => setSpeed(Number(e.target.value))}>
                {SPEEDS.map((v) => (
                  <option key={v} value={v}>
                    {`${v}×`}
                  </option>
                ))}
              </select>
            </label>
          </div>
        </div>
        <aside className="side-column">
          {analysis && (
            <MoveVerdict analysis={analysis} ply={ply} onPly={go}>
              <EvalGraph analysis={analysis} total={total} ply={ply} onPly={go} />
            </MoveVerdict>
          )}
          {isPlayer && replay.status === 'finished' && (
            <AnalysisPanel
              matchId={replay.id}
              me={user!.username}
              onPly={go}
              white={white}
              black={black}
              onResult={setAnalysis}
            />
          )}
          <section className="move-list" aria-labelledby="replay-moves-title">
            <h2 id="replay-moves-title">{t('web.match.moves')}</h2>
            {rows.length === 0 ? (
              <p className="muted">{t('web.match.noMoves')}</p>
            ) : (
              <ol ref={moveList}>
                {rows.map((r) => (
                  <li key={r.n} value={r.n}>
                    {(['w', 'b'] as const).map((c) =>
                      r[c] === undefined ? (
                        <span key={c}>{c === 'w' ? '…' : ''}</span>
                      ) : (
                        <button
                          key={c}
                          type="button"
                          className="move"
                          aria-current={r[c] === ply ? 'step' : undefined}
                          onClick={() => go(r[c]!)}
                        >
                          {replay.moves[r[c]! - 1]!.san}
                          {verdicts.has(r[c]!) && (
                            <span
                              className={`nag label-${verdicts.get(r[c]!)!.label}`}
                              aria-hidden="true"
                            >
                              {SYMBOLS[verdicts.get(r[c]!)!.label]}
                            </span>
                          )}
                        </button>
                      ),
                    )}
                  </li>
                ))}
              </ol>
            )}
          </section>
          {replay.laws && <LawsPanel laws={lawsAt(replay, ply)} />}
          {replay.laws && (
            <section className="timeline" aria-labelledby="timeline-title">
              <h2 id="timeline-title">{t('web.replay.timeline')}</h2>
              {timeline.length === 0 ? (
                <p className="muted">{t('web.replay.noEvents')}</p>
              ) : (
                <ol>
                  {timeline.map((item, i) => (
                    <li key={i} className={item.ply <= ply ? 'past' : 'future'}>
                      <button type="button" className="as-link" onClick={() => go(item.ply)}>
                        {item.ply === 0
                          ? t('web.replay.beforeFirst')
                          : t('web.replay.afterMove', { ply: item.ply })}
                      </button>{' '}
                      {item.text}
                    </li>
                  ))}
                </ol>
              )}
            </section>
          )}
          <section className="stats" aria-labelledby="stats-title">
            <h2 id="stats-title">{t('web.replay.statsTitle')}</h2>
            <dl>
              <dt>{t('web.replay.totalMoves')}</dt>
              <dd>{s.totalMoves}</dd>
              {s.durationMs !== null && (
                <>
                  <dt>{t('web.replay.duration')}</dt>
                  <dd>{durationText(s.durationMs, t)}</dd>
                </>
              )}
              {(['w', 'b'] as const).map((c) => (
                <div key={c}>
                  <dt>{t('web.replay.thinkTime', { color: t(`color.${c}`) })}</dt>
                  <dd>{durationText(s.thinkMs[c], t)}</dd>
                  <dt>{t('web.replay.captured', { color: t(`color.${c}`) })}</dt>
                  <dd
                    aria-label={s.captured[c]
                      .map((p) => t(`web.pieces.${c === 'w' ? 'b' : 'w'}${p}`))
                      .join(', ')}
                  >
                    {s.captured[c].length === 0
                      ? '—'
                      : s.captured[c].map((p, i) => (
                          <PieceIcon key={i} color={c === 'w' ? 'b' : 'w'} type={p} />
                        ))}
                  </dd>
                </div>
              ))}
              {replay.laws && (
                <>
                  <dt>{t('web.replay.lawsUsed')}</dt>
                  <dd>
                    {s.lawsUsed.length === 0
                      ? t('web.replay.noneUsed')
                      : s.lawsUsed.map((id) => t(`laws.${id}.name`)).join(', ')}
                  </dd>
                </>
              )}
            </dl>
          </section>
        </aside>
      </div>
    </div>
  );
}
