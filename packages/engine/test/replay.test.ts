import { describe, expect, it } from 'vitest';
import { Game, applyCommand, gameSnapshot, replayGame, type GameCommand } from '../src/index.js';
import { playRandomMatch } from '../scripts/random-match.js';

const TC = { initialMs: 60_000, incrementMs: 1_000 };
/** Law settings of new server matches, used by playRandomMatch's votes mode (D-021 C + B). */
const NEW_MATCH = { balanceFilter: true, alternateFirstMover: true };

/** Plays commands on a live game, returning it so its state can be compared with a replay. */
function live(options: ConstructorParameters<typeof Game>[0], cmds: GameCommand[]): Game {
  const g = new Game(options);
  for (const c of cmds) expect(applyCommand(g, c).ok).toBe(true);
  return g;
}

function sameState(a: Game, b: Game, now: number): void {
  expect(JSON.stringify(gameSnapshot(b, now))).toBe(JSON.stringify(gameSnapshot(a, now)));
  expect(b.lawEvents).toEqual(a.lawEvents);
}

describe('replayGame (PLAN-M3 P-02)', () => {
  it('rebuilds a timed game with draw offer, decline and resignation', () => {
    const options = { timeControl: TC, now: 0 };
    const cmds: GameCommand[] = [
      { type: 'move', uci: 'e2e4', at: 2_000 },
      { type: 'move', uci: 'e7e5', at: 5_000 },
      { type: 'move', uci: 'g1f3', at: 9_000 },
      { type: 'draw_offer', color: 'w', at: 9_500 },
      { type: 'draw_decline', color: 'b', at: 10_000 },
      { type: 'move', uci: 'b8c6', at: 14_000 },
      { type: 'resign', color: 'w', at: 20_000 },
    ];
    const a = live(options, cmds);
    const b = replayGame(options, cmds);
    sameState(a, b, 20_000);
    expect(b.result).toBe('0-1');
    expect(b.endReason).toBe('resignation');
  });

  it('rebuilds a draw by agreement', () => {
    const cmds: GameCommand[] = [
      { type: 'move', uci: 'd2d4', at: 1 },
      { type: 'draw_offer', color: 'b', at: 2 },
      { type: 'draw_accept', color: 'w', at: 3 },
    ];
    const g = replayGame({}, cmds);
    expect(g.result).toBe('1/2-1/2');
  });

  it('rebuilds a flag fall recorded as a tick', () => {
    const options = { timeControl: { initialMs: 10_000, incrementMs: 0 }, now: 0 };
    const cmds: GameCommand[] = [
      { type: 'move', uci: 'e2e4', at: 1_000 },
      { type: 'move', uci: 'e7e5', at: 2_000 },
      { type: 'move', uci: 'g1f3', at: 3_000 },
      // Black's clock started at 3 000 with 10 000 left.
      { type: 'tick', at: 13_000 },
    ];
    const g = replayGame(options, cmds);
    expect(g.isOver).toBe(true);
    expect(g.endReason).toBe('timeout');
    expect(g.result).toBe('1-0');
  });

  it('rebuilds votes, including a vote decided at the deadline', () => {
    const report = playRandomMatch(7);
    expect(report.actions.some((a) => a.type === 'tick')).toBe(true);
    const g = replayGame({ laws: { seed: 7, maxRounds: 300, ...NEW_MATCH } }, report.actions);
    expect(g.fen).toBe(report.finalFen);
    expect(JSON.stringify(g.lawEvents)).toBe(report.eventsJson);
  });

  it('rebuilds every prefix of a game with laws to the same state as the live game', () => {
    const report = playRandomMatch(11);
    const options = { laws: { seed: 11, maxRounds: 300, ...NEW_MATCH } };
    const g = new Game(options);
    report.actions.forEach((cmd, i) => {
      applyCommand(g, cmd);
      if (i % 37 === 0) sameState(g, replayGame(options, report.actions.slice(0, i + 1)), cmd.at);
    });
  });

  it('throws when the log does not fit the options (wrong seed or tampered command)', () => {
    const report = playRandomMatch(3);
    const firstVote = report.actions.findIndex((a) => a.type === 'vote');
    expect(firstVote).toBeGreaterThan(0);
    const bad = report.actions.map((a, i) =>
      i === firstVote && a.type === 'vote' ? { ...a, lawId: 'L-999' } : a,
    );
    expect(() => replayGame({ laws: { seed: 3, maxRounds: 300 } }, bad)).toThrow(/#\d+ \(vote\)/);
    expect(() => replayGame({}, [{ type: 'move', uci: 'e2e5', at: 0 }])).toThrow(/#0 \(move\)/);
  });
});

describe('gameSnapshot', () => {
  it('describes a fresh timed game', () => {
    const g = new Game({ timeControl: TC, now: 0 });
    const s = gameSnapshot(g, 1_000);
    expect(s.status).toBe('active');
    expect(s.turn).toBe('w');
    expect(s.legalMoves).toHaveLength(20);
    expect(s.clock).toEqual({ w: 60_000, b: 60_000, running: null, firstMoveDeadline: 30_000 });
    expect(s.laws).toBeNull();
  });

  it('shows the vote and never contains the RNG seed (D-014)', () => {
    const seed = 987_654_321;
    const g = new Game({ laws: { seed } });
    const moves = ['g1f3', 'g8f6', 'b1c3', 'b8c6', 'e2e3', 'e7e6', 'f1e2', 'f8e7', 'a2a3', 'a7a6'];
    moves.forEach((m, i) => expect(g.move(m, i * 1_000).ok).toBe(true));
    const s = gameSnapshot(g, 10_000);
    expect(s.status).toBe('voting');
    expect(s.legalMoves).toEqual([]);
    expect(s.laws?.vote?.options).toHaveLength(4);
    expect(s.laws?.vote?.round).toBe(5);
    const json = JSON.stringify(s);
    expect(json).not.toContain(String(seed));
    expect(json).not.toContain('seed');
    expect(JSON.parse(json)).toEqual(s);
  });

  it('marks the checked king and the end of the game', () => {
    const g = new Game();
    for (const m of ['f2f3', 'e7e5', 'g2g4', 'd8h4']) g.move(m);
    const s = gameSnapshot(g, 0);
    expect(s.status).toBe('over');
    expect(s.result).toBe('0-1');
    expect(s.endReason).toBe('checkmate');
    expect(s.checkedSquare).toBe('e1');
  });
});
