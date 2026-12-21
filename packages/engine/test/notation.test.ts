import { describe, expect, it } from 'vitest';
import {
  Game,
  generateLegalMoves,
  moveToSan,
  moveToUci,
  parseFen,
  parseMove,
} from '../src/index.js';

function sanOf(fen: string, uci: string): string {
  const pos = parseFen(fen);
  const move = generateLegalMoves(pos).find((m) => moveToUci(m) === uci);
  if (!move) throw new Error(`no legal move ${uci}`);
  return moveToSan(pos, move);
}

describe('SAN output', () => {
  it('disambiguates by file, by rank, or by both', () => {
    expect(sanOf('k7/8/8/8/8/8/8/K1N1N3 w - - 0 1', 'c1d3')).toBe('Ncd3');
    expect(sanOf('k7/8/8/1N6/8/8/8/KN6 w - - 0 1', 'b1a3')).toBe('N1a3');
    const queens = '2k5/8/8/K7/4Q2Q/8/8/7Q w - - 0 1';
    expect(sanOf(queens, 'h4e1')).toBe('Qh4e1');
    expect(sanOf(queens, 'e4e1')).toBe('Qee1');
    expect(sanOf(queens, 'h1e1')).toBe('Q1e1');
  });

  it('does not disambiguate against a pinned piece', () => {
    // Knights on b3 and e2 both reach d4, but e2 is pinned by the e8 rook, so no disambiguation.
    expect(sanOf('4r2k/8/8/8/8/1N6/4N3/4K3 w - - 0 1', 'b3d4')).toBe('Nd4');
  });

  it('writes castling, promotion, en passant, check and mate', () => {
    expect(sanOf('r3k2r/8/8/8/8/8/8/R3K2R w KQkq - 0 1', 'e1g1')).toBe('O-O');
    expect(sanOf('r3k2r/8/8/8/8/8/8/R3K2R w KQkq - 0 1', 'e1c1')).toBe('O-O-O');
    expect(sanOf('1r5k/P7/8/8/8/8/8/K7 w - - 0 1', 'a7a8q')).toBe('a8=Q');
    expect(sanOf('1r5k/P7/8/8/8/8/8/K7 w - - 0 1', 'a7b8n')).toBe('axb8=N');
    expect(sanOf('1r5k/P7/8/8/8/8/8/K7 w - - 0 1', 'a7b8q')).toBe('axb8=Q+');
    expect(sanOf('rnbqkbnr/ppp1pppp/8/3pP3/8/8/PPPP1PPP/RNBQKBNR w KQkq d6 0 3', 'e5d6')).toBe(
      'exd6',
    );
    expect(sanOf('rnbqkbnr/ppppp1pp/5p2/8/4P3/8/PPPP1PPP/RNBQKBNR w KQkq - 0 2', 'd1h5')).toBe(
      'Qh5+',
    );
    expect(sanOf('rnbqkbnr/pppp1ppp/8/4p3/6P1/5P2/PPPPP2P/RNBQKBNR b KQkq - 0 2', 'd8h4')).toBe(
      'Qh4#',
    );
  });
});

describe('move parsing', () => {
  const start = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1';
  const parse = (fen: string, text: string): string | null => {
    const m = parseMove(parseFen(fen), text);
    return m ? moveToUci(m) : null;
  };

  it('accepts UCI and SAN', () => {
    expect(parse(start, 'g1f3')).toBe('g1f3');
    expect(parse(start, 'Nf3')).toBe('g1f3');
    expect(parse(start, 'e4')).toBe('e2e4');
    expect(parse(start, ' e4 ')).toBe('e2e4');
  });

  it('accepts castling with O or zero, and promotion with or without "="', () => {
    const fen = 'r3k2r/P7/8/8/8/8/8/R3K2R w KQkq - 0 1';
    expect(parse(fen, 'O-O')).toBe('e1g1');
    expect(parse(fen, '0-0-0')).toBe('e1c1');
    const promo = '7k/P7/8/8/8/8/8/K7 w - - 0 1';
    expect(parse(promo, 'a8=Q+')).toBe('a7a8q');
    expect(parse(promo, 'a8Q')).toBe('a7a8q');
    expect(parse(promo, 'a8=N')).toBe('a7a8n');
    expect(parse(promo, 'a7a8r')).toBe('a7a8r');
  });

  it('rejects illegal or malformed input', () => {
    expect(parse(start, 'e2e5')).toBeNull();
    expect(parse(start, 'Nf4')).toBeNull();
    expect(parse(start, 'O-O')).toBeNull();
    expect(parse(start, '')).toBeNull();
    expect(parse('7k/P7/8/8/8/8/8/K7 w - - 0 1', 'a7a8')).toBeNull(); // promotion piece missing
  });

  it('Game.move records SAN', () => {
    const g = new Game();
    g.move('e2e4');
    g.move('e5');
    g.move('Nf3');
    expect(g.history.map((m) => m.san)).toEqual(['e4', 'e5', 'Nf3']);
  });
});
