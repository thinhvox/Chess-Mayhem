import { describe, expect, it } from 'vitest';
import { piecesOf, squaresFor } from '../src/board/fen.js';
import { displayedClocks, formatClock, timeUntil } from '../src/match/clock.js';
import { mergeState, type LocalMatch, type MergeResult } from '../src/match/merge.js';
import { parseRoute, hrefOf } from '../src/router.js';
import { move, stateOf } from './fixtures.js';

function applied(r: MergeResult): LocalMatch {
  if (r.kind !== 'apply') throw new Error(`expected apply, got ${r.kind}`);
  return r.match;
}

describe('mergeState (protocol: full state, then consecutive partial states)', () => {
  const full = stateOf({ seq: 5, movesFrom: 0 }, { moves: [move(1, 'e2e4'), move(2, 'e7e5')] });

  it('a full state replaces everything', () => {
    const r = mergeState(null, full, 10);
    expect(r).toMatchObject({ kind: 'apply', match: { receivedAt: 10 } });
    if (r.kind === 'apply') expect(r.match.moves).toHaveLength(2);
  });

  it('the next partial state appends its new moves', () => {
    const local = applied(mergeState(null, full, 0));
    const next = stateOf({ seq: 6, movesFrom: 2 }, { moves: [move(3, 'g1f3')] });
    const r = mergeState(local, next, 1);
    expect(r.kind).toBe('apply');
    if (r.kind === 'apply')
      expect(r.match.moves.map((m) => m.uci)).toEqual(['e2e4', 'e7e5', 'g1f3']);
  });

  it('a gap in seq or moves asks for a resync; old states are ignored', () => {
    const local = applied(mergeState(null, full, 0));
    expect(mergeState(local, stateOf({ seq: 7, movesFrom: 2 }), 1).kind).toBe('resync');
    expect(mergeState(local, stateOf({ seq: 6, movesFrom: 3 }), 1).kind).toBe('resync');
    expect(mergeState(local, stateOf({ seq: 5, movesFrom: 2 }), 1).kind).toBe('ignore');
    expect(mergeState(null, stateOf({ seq: 6, movesFrom: 2 }), 1).kind).toBe('resync');
    expect(mergeState(local, stateOf({ seq: 3, movesFrom: 0 }), 1).kind).toBe('ignore');
  });

  it('a state of another match starts over', () => {
    const local = applied(mergeState(null, full, 0));
    const other = stateOf({ matchId: 'another', seq: 1, movesFrom: 0 });
    expect(mergeState(local, other, 1).kind).toBe('apply');
  });
});

describe('clocks', () => {
  it('only the running side counts down, from the moment the state arrived', () => {
    const s = stateOf(
      {},
      { clock: { w: 60_000, b: 50_000, running: 'w', firstMoveDeadline: null } },
    );
    expect(displayedClocks(s, 1_000, 3_500)).toEqual({ w: 57_500, b: 50_000 });
    expect(displayedClocks(s, 1_000, 100_000)).toEqual({ w: 0, b: 50_000 });
  });

  it('clocks stand still during a vote, a recovery question or after the end', () => {
    const c = { w: 60_000, b: 50_000, running: 'w' as const, firstMoveDeadline: null };
    for (const s of [
      stateOf({}, { clock: c, status: 'voting' }),
      stateOf({ status: 'finished' }, { clock: c }),
      stateOf({ recovery: { downMs: 1, deadline: 2, choices: {} } }, { clock: c }),
    ])
      expect(displayedClocks(s, 0, 5_000)).toEqual({ w: 60_000, b: 50_000 });
    expect(displayedClocks(stateOf({}, { clock: null }), 0, 1)).toBeNull();
  });

  it('server deadlines are counted from the server time of the state', () => {
    const s = stateOf({ serverNow: 1_000 });
    expect(timeUntil(16_000, s, 500, 2_500)).toBe(13_000);
    expect(timeUntil(16_000, s, 0, 99_000)).toBe(0);
  });

  it('formats', () => {
    expect(formatClock(300_000)).toBe('5:00');
    expect(formatClock(65_400)).toBe('1:05');
    expect(formatClock(3_723_000)).toBe('1:02:03');
    expect(formatClock(9_340)).toBe('9.3');
    expect(formatClock(0)).toBe('0.0');
  });
});

describe('board geometry', () => {
  it('reads pieces from a FEN', () => {
    const p = piecesOf('rnbqkbnr/pppppppp/8/8/4P3/8/PPPP1PPP/RNBQKBNR b KQkq e3 0 1');
    expect(p.get('e4')).toEqual({ color: 'w', type: 'p' });
    expect(p.get('e8')).toEqual({ color: 'b', type: 'k' });
    expect(p.get('e2')).toBeUndefined();
    expect(p.size).toBe(32);
  });
  it('orders squares for each side', () => {
    expect(squaresFor('w').slice(0, 2)).toEqual(['a8', 'b8']);
    expect(squaresFor('w').at(-1)).toBe('h1');
    expect(squaresFor('b').slice(0, 2)).toEqual(['h1', 'g1']);
    expect(squaresFor('b').at(-1)).toBe('a8');
  });
});

describe('router', () => {
  it('parses and builds hash routes', () => {
    expect(parseRoute('')).toEqual({ name: 'lobby' });
    expect(parseRoute('#/join/ABCD2345')).toEqual({ name: 'join', code: 'ABCD2345' });
    expect(parseRoute('#/match/xyz')).toEqual({ name: 'match', id: 'xyz' });
    expect(parseRoute('#/nope/1/2')).toEqual({ name: 'notFound' });
    expect(hrefOf({ name: 'room', code: 'AB CD' })).toBe('#/room/AB%20CD');
    expect(parseRoute('#/settings')).toEqual({ name: 'settings' });
    expect(parseRoute('#/recover')).toEqual({ name: 'recover' });
    expect(parseRoute('#/profile/Alice')).toEqual({ name: 'profile', username: 'Alice' });
    expect(parseRoute('#/replay/abc')).toEqual({ name: 'replay', id: 'abc' });
    expect(parseRoute('#/profile')).toEqual({ name: 'notFound' });
    expect(hrefOf({ name: 'profile', username: 'a b' })).toBe('#/profile/a%20b');
    expect(hrefOf({ name: 'replay', id: 'x' })).toBe('#/replay/x');
  });
});

describe('player names', () => {
  it('computer opponents are named in the current language', async () => {
    const { playerName } = await import('../src/match/names.js');
    const { i18n } = await import('../src/i18n.js');
    const bot = { username: 'cpu_hard', bot: 'hard' as const };
    expect(playerName(bot, i18n.getFixedT('en'))).toBe('Computer (Hard)');
    expect(playerName(bot, i18n.getFixedT('vi'))).toBe('Máy (Khó)');
    expect(playerName({ username: 'alice', bot: null }, i18n.getFixedT('vi'))).toBe('alice');
  });
});
