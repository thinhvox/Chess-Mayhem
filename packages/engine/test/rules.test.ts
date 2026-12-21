import { describe, expect, it } from 'vitest';
import { BLACK, WHITE } from '../src/core/constants.js';
import {
  cannotCheckmate,
  generateLegalMoves,
  isInsufficientMaterial,
  moveToUci,
  parseFen,
  positionStatus,
} from '../src/index.js';

const uciMoves = (fen: string): string[] => generateLegalMoves(parseFen(fen)).map(moveToUci).sort();

describe('game-ending positions', () => {
  it('detects checkmate (fool’s mate)', () => {
    expect(
      positionStatus(parseFen('rnb1kbnr/pppp1ppp/8/4p3/6Pq/5P2/PPPPP2P/RNBQKBNR w KQkq - 1 3')),
    ).toBe('checkmate');
  });

  it('detects stalemate', () => {
    expect(positionStatus(parseFen('7k/5Q2/6K1/8/8/8/8/8 b - - 0 1'))).toBe('stalemate');
  });

  it('checkmate takes precedence over the fifty-move rule', () => {
    expect(positionStatus(parseFen('7k/6Q1/6K1/8/8/8/8/8 b - - 100 80'))).toBe('checkmate');
  });

  it('fifty-move rule applies at 100 half-moves', () => {
    expect(positionStatus(parseFen('7k/8/8/8/8/8/1R6/K7 b - - 99 80'))).toBe('ongoing');
    expect(positionStatus(parseFen('7k/8/8/8/8/8/1R6/K7 b - - 100 80'))).toBe('fifty_move_rule');
  });
});

describe('insufficient material', () => {
  it.each([
    ['K vs K', '8/8/8/4k3/8/8/8/4K3 w - - 0 1', true],
    ['K+N vs K', '8/8/8/4k3/8/8/8/4KN2 w - - 0 1', true],
    ['K+B vs K', '8/8/8/4k3/8/8/8/4KB2 w - - 0 1', true],
    ['K+B vs K+B same color', '8/8/8/4k3/8/3b4/8/4KB2 w - - 0 1', true],
    ['K+B vs K+B opposite color', '8/8/8/4k3/8/2b5/8/4KB2 w - - 0 1', false],
    ['K+N vs K+N', '8/8/8/4k1n1/8/8/8/4KN2 w - - 0 1', false],
    ['K+2N vs K', '8/8/8/4k3/8/8/8/3NKN2 w - - 0 1', false],
    ['K+P vs K', '8/8/8/4k3/8/8/4P3/4K3 w - - 0 1', false],
    ['K+R vs K', '8/8/8/4k3/8/8/8/4KR2 w - - 0 1', false],
  ])('%s → %s', (_name, fen, expected) => {
    expect(isInsufficientMaterial(parseFen(fen))).toBe(expected);
  });

  it('per side: a lone king cannot mate, K+N can mate a king that has a pawn', () => {
    const pos = parseFen('8/8/8/4k3/8/8/4p3/4KN2 w - - 0 1');
    expect(cannotCheckmate(pos, WHITE)).toBe(false);
    expect(cannotCheckmate(pos, BLACK)).toBe(false);
    const bare = parseFen('8/8/8/4k3/8/8/8/4KQ2 w - - 0 1');
    expect(cannotCheckmate(bare, BLACK)).toBe(true);
    expect(cannotCheckmate(bare, WHITE)).toBe(false);
  });
});

describe('castling', () => {
  const base = 'r3k2r/8/8/8/8/8/8/R3K2R w KQkq - 0 1';

  it('allows both sides when legal', () => {
    expect(uciMoves(base)).toEqual(expect.arrayContaining(['e1g1', 'e1c1']));
  });

  it('is not allowed while in check', () => {
    const moves = uciMoves('r3k2r/8/8/8/8/8/4r3/R3K2R w KQkq - 0 1');
    expect(moves).not.toContain('e1g1');
    expect(moves).not.toContain('e1c1');
  });

  it('is not allowed through or into an attacked square', () => {
    // Black rook on f8 attacks f1 (king-side transit); black rook on c8 attacks c1 (destination).
    const moves = uciMoves('2r1kr2/8/8/8/8/8/8/R3K2R w KQ - 0 1');
    expect(moves).not.toContain('e1g1');
    expect(moves).not.toContain('e1c1');
  });

  it('queen-side is allowed when only b1 is attacked', () => {
    expect(uciMoves('1r2k3/8/8/8/8/8/8/R3K3 w Q - 0 1')).toContain('e1c1');
  });

  it('is blocked by a piece between king and rook', () => {
    expect(uciMoves('r3k2r/8/8/8/8/8/8/RN2K1NR w KQkq - 0 1')).not.toContain('e1g1');
    expect(uciMoves('r3k2r/8/8/8/8/8/8/RN2K2R w KQkq - 0 1')).not.toContain('e1c1');
  });

  it('rights are lost after the king or rook moves or the rook is captured', async () => {
    const { Game } = await import('../src/index.js');
    const g = new Game({ fen: base });
    g.move('a1a8'); // captures the a8 rook: White loses Q, Black loses q
    expect(g.fen.split(' ')[2]).toBe('Kk');
    g.move('e8e7');
    expect(g.fen.split(' ')[2]).toBe('K');
  });
});

describe('en passant', () => {
  it('is available only right after the double push', async () => {
    const { Game } = await import('../src/index.js');
    const g = new Game({ fen: 'rnbqkbnr/pppppppp/8/4P3/8/8/PPPP1PPP/RNBQKBNR b KQkq - 0 2' });
    g.move('d5');
    expect(g.legalMoves().map((m) => m.uci)).toContain('e5d6');
    g.move('Nf3');
    g.move('Nf6');
    expect(g.legalMoves().map((m) => m.uci)).not.toContain('e5d6');
  });

  it('removes the captured pawn', async () => {
    const { Game } = await import('../src/index.js');
    const g = new Game({ fen: 'rnbqkbnr/ppp1pppp/8/3pP3/8/8/PPPP1PPP/RNBQKBNR w KQkq d6 0 3' });
    const r = g.move('exd6');
    expect(r.ok).toBe(true);
    expect(g.fen).toBe('rnbqkbnr/ppp1pppp/3P4/8/8/8/PPPP1PPP/RNBQKBNR b KQkq - 0 3');
  });

  it('is illegal when it would expose the king along the rank', () => {
    expect(uciMoves('8/8/8/KPp4r/8/8/8/7k w - c6 0 1')).not.toContain('b5c6');
  });
});

describe('promotion', () => {
  it('offers all four pieces, including on capture', () => {
    const moves = uciMoves('1r5k/P7/8/8/8/8/8/K7 w - - 0 1');
    expect(moves).toEqual(
      expect.arrayContaining([
        'a7a8q',
        'a7a8r',
        'a7a8b',
        'a7a8n',
        'a7b8q',
        'a7b8r',
        'a7b8b',
        'a7b8n',
      ]),
    );
    expect(moves.filter((m) => m.startsWith('a7'))).toHaveLength(8);
  });

  it('places the chosen piece', async () => {
    const { Game } = await import('../src/index.js');
    const g = new Game({ fen: '1r5k/P7/8/8/8/8/8/K7 w - - 0 1' });
    expect(g.move('a7b8n').ok).toBe(true);
    expect(g.fen.startsWith('1N5k/')).toBe(true);
  });
});

describe('check and pins', () => {
  it('a pinned piece cannot leave the pin line', () => {
    // White knight on e2 is pinned by the rook on e8.
    expect(uciMoves('4r2k/8/8/8/8/8/4N3/4K3 w - - 0 1').some((m) => m.startsWith('e2'))).toBe(
      false,
    );
  });

  it('only check-evading moves are legal', () => {
    const moves = uciMoves('4k3/8/8/8/8/8/3q4/4K3 w - - 0 1');
    expect(moves).toEqual(['e1d2', 'e1f1']);
  });
});
