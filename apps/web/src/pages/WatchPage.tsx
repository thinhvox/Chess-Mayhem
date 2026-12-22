import type { Color } from '@chess/engine';
import { SPECTATE_POLL_MS, type LiveMatchView, type SpectateView } from '@chess/shared';
import { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { api } from '../api.js';
import { Board } from '../components/Board.js';
import { LawsPanel } from '../components/LawsPanel.js';
import { errorText } from '../errors.js';
import { useNow } from '../hooks.js';
import { formatClock } from '../match/clock.js';
import { playerName } from '../match/names.js';
import { hrefOf } from '../router.js';

/** Matches in progress I may watch (PLAN-M7 F-10). */
export function WatchListPage() {
  const { t } = useTranslation();
  const [list, setList] = useState<LiveMatchView[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  useEffect(() => {
    api.liveMatches().then(setList, (err: unknown) => setError(errorText(t, err)));
  }, [t]);
  return (
    <section className="card">
      <h1>{t('web.watch.title')}</h1>
      {error && (
        <p className="error" role="alert">
          {error}
        </p>
      )}
      {list?.length === 0 && <p>{t('web.watch.none')}</p>}
      <ul className="live-list">
        {list?.map((m) => (
          <li key={m.id}>
            <a href={hrefOf({ name: 'watchMatch', id: m.id })}>
              {t('web.watch.vs', { white: playerName(m.white, t), black: playerName(m.black, t) })}
            </a>{' '}
            <span className="muted">
              {t('web.lobby.preset', {
                minutes: m.timeControl.initialMs / 60_000,
                seconds: m.timeControl.incrementMs / 1000,
              })}
              {m.laws && ` · ${t('web.watch.laws')}`} ·{' '}
              {t('web.watch.viewers', { count: m.viewers })}
            </span>
          </li>
        ))}
      </ul>
    </section>
  );
}

/**
 * One match, `delaySec` seconds late (the server rebuilds it from the log). Asks again every
 * 2 s; leaving the page stops watching. Viewers cannot chat or move.
 */
export function WatchMatchPage({ id }: { readonly id: string }) {
  const { t } = useTranslation();
  const [view, setView] = useState<SpectateView | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [orientation, setOrientation] = useState<Color>('w');
  const receivedAt = useRef(0);
  const now = useNow(250);

  useEffect(() => {
    let alive = true;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const load = async () => {
      try {
        const v = await api.spectate(id);
        if (!alive) return;
        receivedAt.current = performance.now();
        setView(v);
        setError(null);
        if (v.status === 'active') timer = setTimeout(() => void load(), SPECTATE_POLL_MS);
      } catch (err) {
        if (alive) setError(errorText(t, err));
      }
    };
    void load();
    return () => {
      alive = false;
      clearTimeout(timer);
      void api.stopSpectating().catch(() => undefined);
    };
  }, [id, t]);

  if (error && !view) {
    return (
      <p className="error" role="alert">
        {error}
      </p>
    );
  }
  if (!view) return <p>{t('web.loading')}</p>;
  const g = view.game;
  const elapsed = view.status === 'active' ? Math.max(0, now - receivedAt.current) : 0;
  const clockOf = (c: Color): string | null => {
    if (!g.clock) return null;
    const ms = g.clock[c] - (g.status === 'active' && g.clock.running === c ? elapsed : 0);
    return formatClock(Math.max(0, ms));
  };
  const bar = (c: Color) => {
    const p = c === 'w' ? view.white : view.black;
    return (
      <div className="player-bar" data-color={c}>
        <span className="name">{playerName(p, t)}</span>
        <span className="color-label">{t(`color.${c}`)}</span>
        {clockOf(c) !== null && (
          <span className="clock" role="timer" aria-live="off">
            {clockOf(c)}
          </span>
        )}
      </div>
    );
  };
  const top: Color = orientation === 'w' ? 'b' : 'w';
  return (
    <div className="watch">
      <h1>
        {t('web.watch.vs', {
          white: playerName(view.white, t),
          black: playerName(view.black, t),
        })}
      </h1>
      <p className="muted" role="status">
        {t('web.watch.delay', { seconds: view.delaySec })} ·{' '}
        {t('web.watch.viewers', { count: view.viewers })}
        {view.status !== 'active' && ` · ${t(`web.watch.status.${view.status}`)}`}
      </p>
      <div className="match-main">
        <div className="board-column">
          {bar(top)}
          <Board
            fen={g.fen}
            orientation={orientation}
            legalMoves={[]}
            lastMove={g.moves.at(-1)?.uci ?? null}
            checkedSquare={g.checkedSquare}
            onMove={() => undefined}
          />
          {bar(orientation)}
          <button type="button" onClick={() => setOrientation(orientation === 'w' ? 'b' : 'w')}>
            {t('web.match.flip')}
          </button>
        </div>
        <aside className="side-column">
          <section className="move-list">
            <h2>{t('web.match.moves')}</h2>
            {g.moves.length === 0 ? (
              <p className="muted">{t('web.match.noMoves')}</p>
            ) : (
              <p>{g.moves.map((m) => m.san).join(' ')}</p>
            )}
          </section>
          {g.laws && <LawsPanel laws={g.laws} />}
          {g.laws?.vote && (
            <p>
              {t('web.watch.voting', {
                laws: g.laws.vote.options.map((l) => t(`laws.${l}.name`)).join(', '),
              })}
            </p>
          )}
        </aside>
      </div>
    </div>
  );
}
