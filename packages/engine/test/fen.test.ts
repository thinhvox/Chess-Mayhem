import { describe, expect, it } from 'vitest';
import { EngineError, START_FEN, parseFen, toFen } from '../src/index.js';

function fenError(fen: string): string | undefined {
  try {
    parseFen(fen);
    return undefined;
  } catch (e) {
    return e instanceof EngineError ? e.code : 'UNEXPECTED';
  }
}

describe('FEN', () => {
  it.each([
    START_FEN,
    'r3k2r/p1ppqpb1/bn2pnp1/3PN3/1p2P3/2N2Q1p/PPPBBPPP/R3K2R w KQkq - 0 1',
    'rnbqkbnr/ppp1p1pp/8/3pPp2/8/8/PPPP1PPP/RNBQKBNR w KQkq f6 0 3',
    '8/8/8/8/8/8/8/K6k b - - 37 80',
  ])('round-trips %s', (fen) => {
    expect(toFen(parseFen(fen))).toBe(fen);
  });

  it('accepts 4-field FEN with default counters', () => {
    expect(toFen(parseFen('8/8/8/8/8/8/8/K6k w - -'))).toBe('8/8/8/8/8/8/8/K6k w - - 0 1');
  });

  it.each([
    ['', 'FEN_INVALID_FORMAT'],
    ['8/8/8/8/8/8/8/K6k w - - 0', 'FEN_INVALID_FORMAT'],
    ['8/8/8/8/8/8/K6k w - - 0 1', 'FEN_INVALID_PLACEMENT'],
    ['8/8/8/8/8/8/8/K6kk w - - 0 1', 'FEN_INVALID_PLACEMENT'],
    ['8/8/8/8/8/8/8/K5xk w - - 0 1', 'FEN_INVALID_PLACEMENT'],
    ['8/8/8/8/8/8/8/K7 w - - 0 1', 'FEN_INVALID_KINGS'],
    ['8/8/8/8/8/8/8/KK5k w - - 0 1', 'FEN_INVALID_KINGS'],
    ['P7/8/8/8/8/8/8/K6k w - - 0 1', 'FEN_PAWN_ON_BACK_RANK'],
    ['8/8/8/8/8/8/8/K6k x - - 0 1', 'FEN_INVALID_TURN'],
    ['8/8/8/8/8/8/8/K6k w KQ - 0 1', 'FEN_INVALID_CASTLING'],
    ['r3k2r/8/8/8/8/8/8/R3K2R w QK - 0 1', 'FEN_INVALID_CASTLING'],
    ['8/8/8/8/8/8/8/K6k w - e3 0 1', 'FEN_INVALID_EN_PASSANT'],
    ['8/8/8/8/8/8/8/K6k w - e6 0 1', 'FEN_INVALID_EN_PASSANT'],
    ['8/8/8/8/8/8/8/K6k w - - -1 1', 'FEN_INVALID_COUNTERS'],
    ['8/8/8/8/8/8/8/K6k w - - 0 0', 'FEN_INVALID_COUNTERS'],
    ['k6R/8/8/8/8/8/8/K7 w - - 0 1', 'FEN_OPPONENT_IN_CHECK'],
  ])('rejects %j with %s', (fen, code) => {
    expect(fenError(fen)).toBe(code);
  });
});
