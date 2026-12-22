import {
  LEGACY_LAW_IDS,
  ENGINE_ERROR_CODES,
  LAW_CATALOG,
  lawDescriptionKey,
  lawNameKey,
  type EndReason,
} from '@chess/engine';
import { LOCALES, hasKey } from '@chess/i18n';
import { describe, expect, it } from 'vitest';
import { CliSession, formatClock, parseTimeArg } from '../src/session.js';

const END_REASONS: EndReason[] = [
  'checkmate',
  'stalemate',
  'insufficient_material',
  'threefold_repetition',
  'fifty_move_rule',
  'resignation',
  'timeout',
  'timeout_vs_insufficient_material',
  'draw_agreement',
  'first_move_timeout',
  'king_of_the_hill',
  'deep_pawn',
  'royal_march',
  'queen_hunt',
  'bare_king',
  'move_limit',
];

describe('every engine code is translated in every language', () => {
  for (const locale of LOCALES) {
    it(locale, () => {
      const missing = [
        ...ENGINE_ERROR_CODES.map((c) => `errors.${c}`),
        ...END_REASONS.map((r) => `endReason.${r}`),
        ...LAW_CATALOG.flatMap((l) => [lawNameKey(l.id), lawDescriptionKey(l.id)]),
      ].filter((k) => !hasKey(locale, k));
      expect(missing).toEqual([]);
    });
  }
});

describe('CLI session', () => {
  const session = (locale: 'vi' | 'en' = 'en') => new CliSession({ locale, now: () => 0 });

  it('plays a game to checkmate', () => {
    const s = session();
    for (const m of ['f3', 'e5', 'g4']) expect(s.handle(m).lines[0]).toMatch(/played/);
    const last = s.handle('Qh4#');
    expect(last.lines).toContain('Game over: Black wins (checkmate).');
    expect(s.handle('e4').lines[0]).toBe('The game is over.');
  });

  it('reports errors in the chosen language and can switch language', () => {
    const s = session('vi');
    expect(s.handle('e2e5').lines).toEqual(['Nước đi này không hợp lệ ở thế cờ hiện tại.']);
    expect(s.handle('lang en').lines).toEqual(['Language: English.']);
    expect(s.handle('e2e5').lines).toEqual(['That move is not legal in this position.']);
    expect(s.handle('lang fr').lines).toEqual(['Unknown language. Available: vi, en.']);
  });

  it('draw offer and acceptance, hot-seat', () => {
    const s = session();
    expect(s.handle('draw').lines[0]).toMatch(/White offers a draw/);
    s.handle('e4'); // White still has to move
    expect(s.handle('accept').lines).toContain('Game over: Draw (draw by agreement).');
  });

  it('resign, board, fen, moves, flip, quit', () => {
    const s = session();
    expect(s.handle('moves').lines[0]).toMatch(/^Legal moves \(20\)/);
    expect(s.handle('fen').lines).toEqual([
      'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1',
    ]);
    expect(s.handle('board').lines[1]).toBe(' 8 | r n b q k b n r |');
    expect(s.handle('flip').lines[2]).toBe(' 1 | R N B K Q B N R |');
    expect(s.handle('resign').lines).toContain('Game over: Black wins (resignation).');
    expect(s.handle('quit')).toEqual({ lines: ['Goodbye!'], quit: true });
  });

  it('timed game: clock display and loss on time', () => {
    let now = 0;
    const s = new CliSession({
      locale: 'en',
      timeControl: { initialMs: 60_000, incrementMs: 0 },
      now: () => now,
    });
    // D-017: first moves are free.
    now = 5_000;
    expect(s.handle('e4').lines).toContain('Clock — White 1:00 | Black 1:00');
    now = 8_000;
    s.handle('e5');
    now = 13_000;
    expect(s.handle('Nf3').lines).toContain('Clock — White 0:55 | Black 1:00');
    now = 73_000;
    expect(s.handle('Nc6').lines).toContain('Game over: White wins (time out).');
  });

  it('timed game: aborted when the first move is not made in time (D-018)', () => {
    let now = 0;
    const s = new CliSession({
      locale: 'en',
      timeControl: { initialMs: 60_000, incrementMs: 0 },
      now: () => now,
    });
    now = 30_000;
    expect(s.handle('e4').lines).toContain(
      'Game over: Game aborted (a player did not make their first move in time).',
    );
  });
});

describe('CLI session with special laws', () => {
  const FIVE_ROUNDS = ['Nf3', 'Nf6', 'Nc3', 'Nc6', 'e3', 'e6', 'Be2', 'Be7', 'a3', 'a6'];

  it('shows the vote, takes both votes and announces the law', () => {
    let now = 0;
    // The ten M2 laws: the scripted moves below fit the law this seed picks among them.
    const s = new CliSession({
      locale: 'en',
      now: () => now,
      laws: { seed: 3, catalogIds: LEGACY_LAW_IDS },
    });
    expect(s.handle('laws').lines).toEqual(['No special law is active.']);
    let last: string[] = [];
    for (const m of FIVE_ROUNDS) last = s.handle(m).lines;
    expect(last).toContain('Special-law vote after round 5 — 15 s left:');
    expect(last.filter((l) => /^ {2}\d\. /.test(l))).toHaveLength(4);
    expect(s.handle('e4').lines).toEqual([
      'A special-law vote is in progress; this is not possible now.',
    ]);
    expect(s.handle('vote x 1').lines[0]).toMatch(/^To vote/);
    expect(s.handle('vote w 9').lines[0]).toBe(
      'This law is not one of the options of the current vote.',
    );
    now = 3_000;
    const option = s.game.currentVote!.options[1]!;
    expect(s.handle('vote w 2').lines[0]).toMatch(/^White votes for /);
    const done = s.handle('vote b 2').lines;
    expect(done.some((l) => l.startsWith('The vote is won by'))).toBe(true);
    expect(done).toContain('White to move.');
    expect(done.some((l) => l.includes('takes effect after round 6'))).toBe(true);
    expect(s.game.pendingLaw?.id).toBe(option);
    expect(s.handle('laws').lines).toEqual([
      'No special law is active.',
      expect.stringMatching(/^Taking effect after round 6: /),
    ]);
    s.handle('h3');
    const activated = s.handle('h6').lines;
    expect(activated.some((l) => l.includes('is active for'))).toBe(true);
    expect(s.game.activeLaws.map((a) => a.id)).toEqual([option]);
    expect(s.handle('laws').lines[0]).toBe('Active laws:');
    const rounds = s.game.activeLaws[0]!.remaining;
    const moves = [
      'a4',
      'a5',
      'Ra2',
      'Ra7',
      'Ra1',
      'Ra8',
      'Ra2',
      'Ra6',
      'Ra1',
      'Ra8',
      'Ra3',
      'Ra7',
    ];
    let lines: string[] = [];
    for (const m of moves.slice(0, 2 * rounds)) lines = s.handle(m).lines;
    // The law expires after round 10, together with the next vote: the expiry is shown once,
    // before a single status block (here the vote screen).
    const expired = lines.findIndex((l) => l.endsWith('has expired.'));
    const vote = (l: string): boolean => l.startsWith('Special-law vote after round');
    expect(lines.filter((l) => l.endsWith('has expired.'))).toHaveLength(1);
    expect(lines.filter(vote)).toHaveLength(1);
    expect(lines.findIndex(vote)).toBeGreaterThan(expired);
  });

  it('a missing vote is chosen at random when the time is up', () => {
    let now = 0;
    const s = new CliSession({ locale: 'vi', now: () => now, laws: { seed: 3 } });
    for (const m of FIVE_ROUNDS) s.handle(m);
    s.handle('vote w 1');
    now = 15_000;
    const lines = s.handle('board').lines;
    expect(lines.some((l) => l.startsWith('Đen không vote kịp'))).toBe(true);
    expect(lines.some((l) => l.startsWith('Luật thắng vote'))).toBe(true);
  });
});

describe('helpers', () => {
  it('formatClock', () => {
    expect(formatClock(0)).toBe('0:00');
    expect(formatClock(59_001)).toBe('1:00');
    expect(formatClock(3_725_000)).toBe('1:02:05');
  });

  it('parseTimeArg', () => {
    expect(parseTimeArg('5+3')).toEqual({ initialMs: 300_000, incrementMs: 3_000 });
    expect(parseTimeArg('0.5+0')).toEqual({ initialMs: 30_000, incrementMs: 0 });
    expect(parseTimeArg('0+5')).toBeNull();
    expect(parseTimeArg('5')).toBeNull();
  });
});
