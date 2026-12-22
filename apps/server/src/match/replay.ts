import { Game, START_FEN, applyCommand, type Color, type GameCommand } from '@chess/engine';
import type { OpponentView, PieceType, ReplayEvent, ReplayMove, ReplayView } from '@chess/shared';
import { gameOptionsOf } from './manager.js';
import type { LoadedMatch, PlayerRow } from './store.js';

const PIECES: readonly PieceType[] = ['p', 'n', 'b', 'r', 'q', 'k'];

/** Piece counts of one FEN, keyed by colour then type. */
function countPieces(fen: string): Record<Color, Record<PieceType, number>> {
  const zero = (): Record<PieceType, number> => ({ p: 0, n: 0, b: 0, r: 0, q: 0, k: 0 });
  const counts = { w: zero(), b: zero() };
  for (const ch of fen.split(' ')[0]!) {
    const type = ch.toLowerCase() as PieceType;
    if (!PIECES.includes(type)) continue;
    counts[ch === type ? 'b' : 'w'][type]++;
  }
  return counts;
}

const opponentView = (p: PlayerRow): OpponentView => ({ username: p.username, bot: p.bot });

/**
 * Rebuilds a finished or cancelled match from its log with the pinned engine (PLAN-M5 C-09):
 * every move with the laws in force after it, every law event (including each player's vote),
 * draw / resignation events and post-game statistics. The RNG seed is used here only.
 */
export function buildReplay(loaded: LoadedMatch): ReplayView {
  const { match } = loaded;
  const options = gameOptionsOf(match);
  const game = new Game(options);
  const start = match.createdAt.getTime();
  const startFen = START_FEN;
  const moves: ReplayMove[] = [];
  const events: ReplayEvent[] = [];
  const captured: Record<Color, PieceType[]> = { w: [], b: [] };
  const thinkMs = { w: 0, b: 0 };
  let fenBefore = startFen;

  for (const e of loaded.events) {
    const payload = e.payload as Record<string, unknown>;
    if (e.type === 'cancelled') {
      events.push({ type: 'cancelled', ply: game.history.length, reason: String(payload.reason) });
      continue;
    }
    if (e.type !== 'cmd') continue;
    const cmd = payload.command as GameCommand;
    const plyBefore = game.history.length;
    const r = applyCommand(game, cmd);
    if (!r.ok) throw new Error(`Replay of ${match.id} rejected ${cmd.type}: ${r.error}`);
    if (cmd.type !== 'move' && cmd.type !== 'tick' && cmd.type !== 'vote') {
      events.push({ type: cmd.type, ply: plyBefore, color: cmd.color });
    }
    if (game.history.length === plyBefore) continue;
    const m = game.history.at(-1)!;
    const before = countPieces(fenBefore);
    const after = countPieces(m.fenAfter);
    const them: Color = m.color === 'w' ? 'b' : 'w';
    for (const type of PIECES) {
      for (let i = after[them][type]; i < before[them][type]; i++) captured[m.color].push(type);
    }
    thinkMs[m.color] += m.spentMs ?? 0;
    fenBefore = m.fenAfter;
    moves.push({
      ply: m.ply,
      color: m.color,
      uci: m.uci,
      san: m.san,
      fenAfter: m.fenAfter,
      spentMs: m.spentMs ?? null,
      atMs: cmd.at - start,
      activeLaws: game.activeLaws.map((l) => ({ ...l })),
      pendingLaw: game.pendingLaw ? { ...game.pendingLaw } : null,
    });
  }

  const lawEvents = [...game.lawEvents];
  return {
    id: match.id,
    mode: match.mode,
    white: opponentView(loaded.white),
    black: opponentView(loaded.black),
    status: match.status === 'cancelled' ? 'cancelled' : 'finished',
    result: match.result,
    endReason: match.endReason,
    timeControl: match.timeControl,
    laws: match.lawConfig !== null,
    startFen,
    moves,
    lawEvents,
    events,
    stats: {
      totalMoves: moves.length,
      durationMs: match.endedAt ? match.endedAt.getTime() - start : null,
      thinkMs,
      captured,
      lawsUsed: lawEvents.flatMap((l) => (l.type === 'law_activated' ? [l.lawId] : [])),
    },
  };
}
