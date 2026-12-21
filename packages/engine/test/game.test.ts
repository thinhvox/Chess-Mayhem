import { describe, expect, it } from 'vitest';
import { Game, START_FEN } from '../src/index.js';

function play(game: Game, moves: string[], now?: number): void {
  for (const m of moves) {
    const r = game.move(m, now);
    if (!r.ok) throw new Error(`${m}: ${r.error}`);
  }
}

describe('Game: results', () => {
  it('checkmate ends the game with the right result', () => {
    const g = new Game();
    play(g, ['f3', 'e5', 'g4', 'Qh4#']);
    expect(g.isOver).toBe(true);
    expect(g.result).toBe('0-1');
    expect(g.endReason).toBe('checkmate');
    expect(g.legalMoves()).toEqual([]);
    expect(g.move('a3')).toEqual({ ok: false, error: 'GAME_OVER' });
  });

  it('stalemate is a draw', () => {
    const g = new Game({ fen: '7k/3Q4/8/6K1/8/8/8/8 w - - 0 1' });
    play(g, ['Qf7']);
    expect(g.result).toBe('1/2-1/2');
    expect(g.endReason).toBe('stalemate');
  });

  it('threefold repetition is an automatic draw', () => {
    const g = new Game();
    play(g, ['Nf3', 'Nf6', 'Ng1', 'Ng8', 'Nf3', 'Nf6', 'Ng1']);
    expect(g.isOver).toBe(false);
    play(g, ['Ng8']);
    expect(g.result).toBe('1/2-1/2');
    expect(g.endReason).toBe('threefold_repetition');
  });

  it('fifty-move rule is an automatic draw', () => {
    const g = new Game({ fen: '7k/8/8/8/8/8/1R6/K7 w - - 99 80' });
    play(g, ['Rb3']);
    expect(g.endReason).toBe('fifty_move_rule');
  });

  it('capturing into insufficient material is an automatic draw', () => {
    const g = new Game({ fen: '8/8/8/4k3/8/8/4q3/4K3 w - - 0 1' });
    play(g, ['Kxe2']);
    expect(g.endReason).toBe('insufficient_material');
  });

  it('a terminal starting FEN is over immediately', () => {
    const g = new Game({ fen: 'rnb1kbnr/pppp1ppp/8/4p3/6Pq/5P2/PPPPP2P/RNBQKBNR w KQkq - 1 3' });
    expect(g.endReason).toBe('checkmate');
  });

  it('resignation loses immediately', () => {
    const g = new Game();
    expect(g.resign('w').ok).toBe(true);
    expect(g.result).toBe('0-1');
    expect(g.endReason).toBe('resignation');
    expect(g.resign('b')).toEqual({ ok: false, error: 'GAME_OVER' });
  });
});

describe('Game: moves and history', () => {
  it('rejects illegal and malformed moves without changing state', () => {
    const g = new Game();
    expect(g.move('e2e5')).toEqual({ ok: false, error: 'MOVE_ILLEGAL' });
    expect(g.move('<script>')).toEqual({ ok: false, error: 'MOVE_INVALID_FORMAT' });
    expect(g.move('')).toEqual({ ok: false, error: 'MOVE_INVALID_FORMAT' });
    expect(g.fen).toBe(START_FEN);
    expect(g.history).toHaveLength(0);
  });

  it('records ply, color, UCI, SAN and FEN after each move', () => {
    const g = new Game();
    play(g, ['e4', 'c5']);
    expect(g.history).toEqual([
      {
        ply: 1,
        color: 'w',
        uci: 'e2e4',
        san: 'e4',
        fenAfter: 'rnbqkbnr/pppppppp/8/8/4P3/8/PPPP1PPP/RNBQKBNR b KQkq e3 0 1',
      },
      {
        ply: 2,
        color: 'b',
        uci: 'c7c5',
        san: 'c5',
        fenAfter: 'rnbqkbnr/pp1ppppp/8/2p5/4P3/8/PPPP1PPP/RNBQKBNR w KQkq c6 0 2',
      },
    ]);
  });

  it('position() returns a copy', () => {
    const g = new Game();
    const p = g.position();
    p.board.fill(0);
    expect(g.fen).toBe(START_FEN);
  });

  it('reports the checked king square and pieces for display', () => {
    const g = new Game();
    play(g, ['e4', 'f6', 'Qh5+']);
    expect(g.inCheck).toBe(true);
    expect(g.checkedKingSquare()).toBe('e8');
    expect(g.pieces()).toHaveLength(32);
    expect(g.pieces()).toContainEqual({ square: 'h5', color: 'w', type: 'q' });
  });
});

describe('Game: draw offers', () => {
  it('offer, accept', () => {
    const g = new Game();
    expect(g.offerDraw('w').ok).toBe(true);
    expect(g.offerDraw('b')).toEqual({ ok: false, error: 'DRAW_OFFER_PENDING' });
    expect(g.acceptDraw('w')).toEqual({ ok: false, error: 'DRAW_OFFER_NONE' });
    expect(g.acceptDraw('b').ok).toBe(true);
    expect(g.result).toBe('1/2-1/2');
    expect(g.endReason).toBe('draw_agreement');
  });

  it('decline, and moving implicitly declines the opponent’s offer only', () => {
    const g = new Game();
    g.offerDraw('w');
    expect(g.declineDraw('b').ok).toBe(true);
    expect(g.drawOffer).toBeNull();

    g.offerDraw('w');
    play(g, ['e4']); // the offering side moves: offer stays
    expect(g.drawOffer).toBe('w');
    play(g, ['e5']); // the receiving side moves: offer is declined
    expect(g.drawOffer).toBeNull();
  });

  it('limits draw offers per player', () => {
    const g = new Game({ maxDrawOffersPerPlayer: 2 });
    for (let i = 0; i < 2; i++) {
      expect(g.offerDraw('b').ok).toBe(true);
      g.declineDraw('w');
    }
    expect(g.offerDraw('b')).toEqual({ ok: false, error: 'DRAW_OFFER_LIMIT' });
    expect(g.offerDraw('w').ok).toBe(true);
  });
});

describe('Game: clock (D-017, D-018)', () => {
  const tc = { initialMs: 60_000, incrementMs: 2_000 };

  /** Both first moves played; White's clock starts at t = 9 000. */
  function started(): Game {
    const g = new Game({ timeControl: tc, now: 0 });
    play(g, ['e4'], 5_000);
    play(g, ['e5'], 9_000);
    return g;
  }

  it('the first move of each side is not charged and gets no increment', () => {
    const g = new Game({ timeControl: tc, now: 0 });
    const r = g.move('e4', 5_000);
    expect(r.ok && r.value.spentMs).toBe(5_000);
    expect(g.remainingMs('w', 5_000)).toBe(60_000);
    expect(g.clock?.running).toBeNull();
    g.move('e5', 9_000);
    expect(g.remainingMs('b', 9_000)).toBe(60_000);
    expect(g.clock?.running).toBe('w');
    expect(g.remainingMs('w', 10_000)).toBe(59_000);
  });

  it('charges thinking time and adds the increment once both sides have moved', () => {
    const g = started();
    const r = g.move('Nf3', 12_000);
    expect(r.ok && r.value.spentMs).toBe(3_000);
    expect(g.remainingMs('w', 12_000)).toBe(59_000);
    expect(g.remainingMs('b', 20_000)).toBe(52_000);
    expect(g.nextDeadline()).toBe(72_000);
  });

  it('a move arriving after the flag fell loses on time', () => {
    const g = started();
    expect(g.move('Nf3', 69_000)).toEqual({ ok: false, error: 'GAME_OVER' });
    expect(g.result).toBe('0-1');
    expect(g.endReason).toBe('timeout');
    expect(g.history).toHaveLength(2);
  });

  it('the server can end the game on time without any move (checkTime)', () => {
    const g = started();
    expect(g.nextDeadline()).toBe(69_000);
    expect(g.checkTime(68_999)).toBe(false);
    expect(g.checkTime(69_000)).toBe(true);
    expect(g.result).toBe('0-1');
    expect(g.remainingMs('w', 70_000)).toBe(0);
  });

  it('aborts the game if White does not make the first move in time', () => {
    const g = new Game({ timeControl: tc, now: 1_000 });
    expect(g.firstMoveDeadline()).toBe(31_000);
    expect(g.nextDeadline()).toBe(31_000);
    expect(g.checkTime(30_999)).toBe(false);
    expect(g.checkTime(31_000)).toBe(true);
    expect(g.result).toBe('*');
    expect(g.endReason).toBe('first_move_timeout');
    expect(g.move('e4', 31_000)).toEqual({ ok: false, error: 'GAME_OVER' });
  });

  it('aborts the game if Black does not make the first move in time', () => {
    const g = new Game({ timeControl: tc, now: 0 });
    play(g, ['e4'], 10_000);
    expect(g.firstMoveDeadline()).toBe(40_000);
    expect(g.move('e5', 40_000)).toEqual({ ok: false, error: 'GAME_OVER' });
    expect(g.result).toBe('*');
    expect(g.endReason).toBe('first_move_timeout');
  });

  it('the first-move limit is configurable and can be disabled', () => {
    const g = new Game({ timeControl: tc, now: 0, firstMoveTimeoutMs: 10_000 });
    expect(g.nextDeadline()).toBe(10_000);
    const h = new Game({ timeControl: tc, now: 0, firstMoveTimeoutMs: null });
    expect(h.nextDeadline()).toBeNull();
    expect(h.checkTime(10_000_000)).toBe(false);
    expect(h.move('e4', 10_000_000).ok).toBe(true);
    expect(() => new Game({ timeControl: tc, now: 0, firstMoveTimeoutMs: -1 })).toThrow();
  });

  it('a game starting with Black to move: the clock starts with Black after both first moves', () => {
    const g = new Game({ fen: '4k3/8/8/8/8/8/8/R3K3 b - - 0 1', timeControl: tc, now: 0 });
    play(g, ['Kd7'], 1_000);
    expect(g.clock?.running).toBeNull();
    play(g, ['Ke2'], 2_000);
    expect(g.clock?.running).toBe('b');
    expect(g.checkTime(62_000)).toBe(true);
    expect(g.result).toBe('1-0');
    expect(g.endReason).toBe('timeout');
  });

  it('timeout is a draw if the opponent cannot checkmate (FIDE exception, D-015)', () => {
    const g = new Game({ fen: '4k3/8/8/8/8/8/8/R3K3 w - - 0 1', timeControl: tc, now: 0 });
    play(g, ['Ke2'], 1_000);
    play(g, ['Kd7'], 2_000);
    g.checkTime(62_000);
    expect(g.result).toBe('1/2-1/2');
    expect(g.endReason).toBe('timeout_vs_insufficient_material');
  });

  it('stops the clock when the game ends', () => {
    const g = new Game({ timeControl: tc, now: 0 });
    play(g, ['f3'], 1_000);
    play(g, ['e5'], 2_000);
    play(g, ['g4'], 3_000);
    play(g, ['Qh4#'], 4_000);
    expect(g.clock?.running).toBeNull();
    expect(g.nextDeadline()).toBeNull();
    expect(g.checkTime(1_000_000)).toBe(false);
    expect(g.result).toBe('0-1');
  });

  it('timed games require a timestamp', () => {
    const g = new Game({ timeControl: tc, now: 0 });
    expect(() => g.move('e4')).toThrow(TypeError);
    expect(() => new Game({ timeControl: tc })).toThrow(TypeError);
  });

  it('untimed games need no timestamp and have no first-move limit', () => {
    const g = new Game();
    expect(g.move('e4').ok).toBe(true);
    expect(g.remainingMs('w', 0)).toBeNull();
    expect(g.checkTime()).toBe(false);
    expect(g.nextDeadline()).toBeNull();
  });
});
