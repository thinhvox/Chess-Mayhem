import type { Color } from '@chess/engine';
import type { Ack, MatchState, UserView } from '@chess/shared';
import { useCallback, useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Board } from '../components/Board.js';
import { Controls } from '../components/Controls.js';
import { ReportButton } from '../components/ReportButton.js';
import { ChatBox } from '../components/ChatBox.js';
import { LawsPanel } from '../components/LawsPanel.js';
import { MoveList } from '../components/MoveList.js';
import { SoundToggle } from '../components/SoundControls.js';
import { PlayerBar } from '../components/PlayerBar.js';
import { RematchControl, useRematch } from '../components/RematchControl.js';
import { ResultDialog, type Outcome } from '../components/ResultDialog.js';
import { RecoveryDialog } from '../components/RecoveryDialog.js';
import { Toasts } from '../components/Toasts.js';
import { VotePanel } from '../components/VotePanel.js';
import { errorText } from '../errors.js';
import { useNow, useToasts } from '../hooks.js';
import { displayedClocks, seconds, timeUntil } from '../match/clock.js';
import { mergeState, type LocalMatch } from '../match/merge.js';
import { playerName } from '../match/names.js';
import { noticeText } from '../match/notices.js';
import { resolvePremove, type Premove } from '../match/premove.js';
import { cuesFor } from '../match/sounds.js';
import { play, playLaw } from '../sound.js';
import { hrefOf } from '../router.js';
import { getSocket, newActionId } from '../socket.js';

const other = (c: Color): Color => (c === 'w' ? 'b' : 'w');
/** The "recovered after a fault" banner stays this long (match time). */
const OUTAGE_BANNER_MS = 5 * 60_000;

const RESULT_KEYS: Record<string, string> = {
  '1-0': 'result.whiteWins',
  '0-1': 'result.blackWins',
  '1/2-1/2': 'result.draw',
};

export function MatchPage({ id, user }: { readonly id: string; readonly user: UserView }) {
  const { t } = useTranslation();
  const tRef = useRef(t);
  tRef.current = t;
  const [match, setMatch] = useState<LocalMatch | null>(null);
  const matchRef = useRef<LocalMatch | null>(null);
  const [connected, setConnected] = useState(() => getSocket().connected);
  const [controlLost, setControlLost] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [flipped, setFlipped] = useState(false);
  const [premove, setPremove] = useState<Premove | null>(null);
  const [drawMode, setDrawMode] = useState(false);
  const [showResult, setShowResult] = useState(false);
  const closeResult = useCallback(() => setShowResult(false), []);
  const lowTimeWarned = useRef(false);
  const rematch = useRematch(id);
  const { toasts, push } = useToasts();
  const now = useNow(100);

  const join = useCallback(() => {
    getSocket().emit('match:join', { matchId: id }, (ack) => {
      if (ack.ok) {
        setControlLost(false);
        setLoadError(null);
      } else setLoadError(errorText(tRef.current, ack.error));
    });
  }, [id]);

  useEffect(() => {
    const socket = getSocket();
    const onState = (s: MatchState) => {
      if (s.matchId !== id) return;
      const result = mergeState(matchRef.current, s, performance.now());
      if (result.kind === 'resync') {
        socket.emit('match:sync', { matchId: id }, () => undefined);
        return;
      }
      if (result.kind === 'ignore') return;
      const { w, b } = result.match.state.players;
      const me = w.id === user.id ? 'w' : b.id === user.id ? 'b' : null;
      for (const [i, cue] of cuesFor(matchRef.current, result.match, me).entries()) {
        if (cue.sound) play(cue.sound);
        else if (cue.law) playLaw(cue.law, i > 0 ? 0.3 : 0);
      }
      // Only when it ends in front of us, not when an old match is opened.
      if (matchRef.current?.state.status === 'active' && s.status !== 'active') setShowResult(true);
      matchRef.current = result.match;
      setMatch(result.match);
      for (const notice of s.notices) {
        const text = noticeText(notice, s, tRef.current);
        if (text) push(tRef.current(text.key, text.params));
      }
    };
    const onConnect = () => {
      setConnected(true);
      join();
    };
    const onDisconnect = () => setConnected(false);
    const onControlLost = (p: { matchId: string }) => {
      if (p.matchId === id) setControlLost(true);
    };
    socket.on('match:state', onState);
    socket.on('connect', onConnect);
    socket.on('disconnect', onDisconnect);
    socket.on('match:control-lost', onControlLost);
    if (socket.connected) join();
    return () => {
      socket.off('match:state', onState);
      socket.off('connect', onConnect);
      socket.off('disconnect', onDisconnect);
      socket.off('match:control-lost', onControlLost);
    };
  }, [id, join, push, user.id]);

  const answer = (ack: Ack) => {
    if (!ack.ok) push(errorText(tRef.current, ack.error), 'error');
  };
  const base = () => ({ matchId: id, clientActionId: newActionId() });
  const socket = getSocket();

  // Premoves: entered during the opponent's turn, sent as an ordinary move once ours comes. The
  // server checks it like any other move; one that is no longer legal is dropped here.
  const live = match?.state;
  const mySide: Color | null =
    live?.players.w.id === user.id ? 'w' : live?.players.b.id === user.id ? 'b' : null;
  const usable =
    live !== undefined &&
    live.status === 'active' &&
    live.game.status === 'active' &&
    live.recovery === null &&
    !live.game.laws?.vote &&
    mySide !== null &&
    !controlLost;
  const myTurn = usable && live.game.turn === mySide;
  useEffect(() => {
    if (!premove) return;
    if (!usable) return setPremove(null);
    if (!myTurn || !connected) return;
    setPremove(null);
    const uci = resolvePremove(premove, live.game.legalMoves);
    if (!uci) return play('premoveCancelled');
    getSocket().emit(
      'match:move',
      { matchId: id, clientActionId: newActionId(), expectedVersion: live.version, uci },
      (ack) => {
        if (!ack.ok) push(errorText(tRef.current, ack.error), 'error');
      },
    );
  }, [premove, usable, myTurn, connected, live, id, push]);

  // One warning when our own clock falls under ten seconds.
  const myClock =
    match && mySide
      ? (displayedClocks(match.state, match.receivedAt, now)?.[mySide] ?? null)
      : null;
  const low = usable && myClock !== null && myClock < 10_000 && live.game.clock?.running === mySide;
  useEffect(() => {
    if (low && !lowTimeWarned.current) {
      lowTimeWarned.current = true;
      play('lowTime');
    }
  }, [low]);

  if (loadError) {
    return (
      <div className="card">
        <p className="error" role="alert">
          {loadError}
        </p>
        <a href={hrefOf({ name: 'lobby' })}>{t('web.match.backToLobby')}</a>
      </div>
    );
  }
  if (!match) return <p>{t('web.loading')}</p>;

  const { state } = match;
  const game = state.game;
  const myColor: Color | null =
    state.players.w.id === user.id ? 'w' : state.players.b.id === user.id ? 'b' : null;
  const bottom: Color = flipped ? other(myColor ?? 'w') : (myColor ?? 'w');
  const top = other(bottom);
  const clocks = displayedClocks(state, match.receivedAt, now);
  const active = state.status === 'active';
  const playing = active && game.status === 'active' && state.recovery === null;
  const canMove = playing && myColor === game.turn && !controlLost && connected;
  const opponentName = myColor ? playerName(state.players[other(myColor)], t) : '';
  const running = playing ? (game.clock?.running ?? null) : null;
  const vote = active ? (game.laws?.vote ?? null) : null;

  const statusLine = (() => {
    if (state.status === 'finished') {
      return t('web.result.finished', {
        result: t(RESULT_KEYS[game.result ?? ''] ?? 'result.draw'),
        reason: t(`endReason.${game.endReason}`),
      });
    }
    if (state.status === 'cancelled') {
      return t('web.result.cancelled', { reason: t(`web.cancel.${state.cancelReason}`) });
    }
    if (vote) return t('web.match.voting');
    const firstMove = game.clock?.firstMoveDeadline ?? null;
    if (firstMove !== null) {
      return t('web.match.waitingFirstMove', {
        color: t(`color.${game.turn}`),
        seconds: seconds(timeUntil(firstMove, state, match.receivedAt, now)),
      });
    }
    return myColor === game.turn
      ? t('web.match.yourTurn')
      : t('web.match.toMove', { color: t(`color.${game.turn}`) });
  })();

  const outcome: Outcome =
    state.status === 'cancelled'
      ? 'cancelled'
      : game.result === '1/2-1/2'
        ? 'draw'
        : !myColor
          ? 'neutral'
          : game.result === (myColor === 'w' ? '1-0' : '0-1')
            ? 'win'
            : 'lose';

  const outage =
    state.lastOutage && state.serverNow - state.lastOutage.at < OUTAGE_BANNER_MS
      ? state.lastOutage
      : null;

  return (
    <div className="match">
      {!connected && (
        <p className="banner warn" role="status">
          {t('web.match.reconnecting')}
        </p>
      )}
      {controlLost && (
        <p className="banner warn" role="alert">
          {t('web.match.controlLost')}{' '}
          <button type="button" onClick={join}>
            {t('web.match.takeControl')}
          </button>
        </p>
      )}
      {outage && (
        <p className="banner info" role="status">
          {t('web.match.outage', { seconds: seconds(outage.downMs) })}
        </p>
      )}
      <div className="match-main">
        <div className="board-column">
          <PlayerBar
            player={state.players[top]}
            color={top}
            isMe={myColor === top}
            clockMs={clocks?.[top] ?? null}
            running={running === top}
          />
          <Board
            fen={game.fen}
            orientation={bottom}
            legalMoves={canMove ? game.legalMoves : []}
            lastMove={match.moves.at(-1)?.uci ?? null}
            checkedSquare={game.checkedSquare}
            drawMode={drawMode}
            premoveColor={usable && !myTurn ? mySide : null}
            premove={premove}
            onPremove={(p) => {
              setPremove(p);
              if (p) play('premove');
            }}
            onMove={(uci) =>
              socket.emit('match:move', { ...base(), expectedVersion: state.version, uci }, answer)
            }
          />
          <PlayerBar
            player={state.players[bottom]}
            color={bottom}
            isMe={myColor === bottom}
            clockMs={clocks?.[bottom] ?? null}
            running={running === bottom}
          />
          {drawMode && <p className="muted draw-hint">{t('web.match.drawHint')}</p>}
          <p
            className={`status ${active ? '' : 'final'} ${active && game.checkedSquare ? 'in-check' : ''}`}
            role="status"
            data-testid="status"
          >
            {statusLine}
            {active && game.checkedSquare && <strong> {t('web.match.check')}</strong>}
            {premove && (
              <span className="premove-note">
                {' '}
                {t('web.match.premove', { from: premove.from, to: premove.to })}
              </span>
            )}
          </p>
          <div className="row">
            <button type="button" onClick={() => setFlipped((f) => !f)}>
              {t('web.match.flip')}
            </button>
            <button type="button" aria-pressed={drawMode} onClick={() => setDrawMode((d) => !d)}>
              {t('web.match.draw')}
            </button>
            <SoundToggle />
            {myColor && playing && (
              <Controls
                myColor={myColor}
                drawOffer={game.drawOffer}
                opponentName={opponentName}
                voting={vote !== null}
                onResign={() => socket.emit('match:resign', base(), answer)}
                onOfferDraw={() => socket.emit('match:draw-offer', base(), answer)}
                onRespondDraw={(accept) =>
                  socket.emit('match:draw-respond', { ...base(), accept }, answer)
                }
              />
            )}
            {!active && !showResult && myColor && (
              <RematchControl rematch={rematch} opponentName={opponentName} />
            )}
            {!active && !showResult && (
              <a href={hrefOf({ name: 'replay', id })}>{t('web.replay.openReplay')}</a>
            )}
            {!active && !showResult && (
              <a href={hrefOf({ name: 'lobby' })}>{t('web.match.backToLobby')}</a>
            )}
          </div>
        </div>
        <aside className="side-column">
          {vote && (
            <VotePanel
              vote={vote}
              myColor={myColor}
              opponentName={opponentName}
              remainingMs={timeUntil(vote.deadline, state, match.receivedAt, now)}
              onVote={(lawId) => socket.emit('vote:cast', { ...base(), lawId }, answer)}
            />
          )}
          {game.laws && <LawsPanel laws={game.laws} />}
          <MoveList moves={match.moves} />
          {/* PLAN-M6 E-06: chat between the two players (not with a computer opponent). */}
          {myColor && state.players[other(myColor)].bot === null && (
            <ChatBox target={{ matchId: id }} me={user.username} />
          )}
          {myColor && state.players[other(myColor)].bot === null && (
            <ReportButton username={state.players[other(myColor)].username} matchId={id} />
          )}
        </aside>
      </div>
      {state.recovery && (
        <RecoveryDialog
          recovery={state.recovery}
          myColor={myColor}
          remainingMs={timeUntil(state.recovery.deadline, state, match.receivedAt, now)}
          onChoose={(cont) =>
            socket.emit('match:recovery-choice', { ...base(), continue: cont }, answer)
          }
        />
      )}
      {showResult && !active && (
        <ResultDialog
          outcome={outcome}
          detail={statusLine}
          matchId={id}
          rematch={
            myColor && <RematchControl rematch={rematch} opponentName={opponentName} primary />
          }
          onClose={closeResult}
        />
      )}
      <Toasts toasts={toasts} />
    </div>
  );
}
