/**
 * One block per law, following the test cases of docs/LAWS.md (same numbering).
 * Laws are switched on directly with `initialActive` and votes are pushed far away, so each test
 * looks at one law in a fixed position.
 */
import { describe, expect, it } from 'vitest';
import {
  Game,
  LAW_CATALOG,
  getLaw,
  ineligibleReason,
  parseFen,
  type LawDefinition,
} from '../src/index.js';

const NO_VOTE = { voteEveryRounds: 1000 };

function withLaws(fen: string, ids: string[], remaining = 9): Game {
  return new Game({
    fen,
    laws: { seed: 1, ...NO_VOTE, initialActive: ids.map((id) => ({ id, remaining })) },
  });
}
const standard = (fen: string): Game => new Game({ fen });
const ucis = (g: Game): string[] => g.legalMoves().map((m) => m.uci);
const law = (id: string): LawDefinition => getLaw(id)!;
let clock = 0;
function play(g: Game, ...moves: string[]): void {
  for (const m of moves) {
    const r = g.move(m, (clock += 1000));
    if (!r.ok) throw new Error(`${m}: ${r.error}`);
  }
}
const fenField = (g: Game, i: number): string => g.fen.split(' ')[i]!;

describe('catalog', () => {
  it('starts with the 10 approved laws with the specified rarity, duration and priority', () => {
    const summary = LAW_CATALOG.slice(0, 10).map((l) => [
      l.id,
      l.rarity,
      l.duration,
      l.power,
      l.priority,
    ]);
    expect(summary).toEqual([
      ['L-001', 'common', 4, 2, 100],
      ['L-002', 'common', 3, 2, 200],
      ['L-003', 'common', 5, 2, 100],
      ['L-004', 'common', 6, 2, 200],
      ['L-005', 'uncommon', 4, 3, 100],
      ['L-006', 'uncommon', 6, 2, 100],
      ['L-007', 'uncommon', 3, 3, 100],
      ['L-008', 'rare', 5, 3, 200],
      ['L-009', 'rare', 4, 4, 100],
      ['L-010', 'very_rare', 4, 5, 300],
    ]);
  });

  it('the M6 laws follow LAWS.md (rarity, duration, power, priority)', () => {
    const summary = LAW_CATALOG.slice(10).map((l) => [
      l.id,
      l.rarity,
      l.duration,
      l.power,
      l.priority,
    ]);
    expect(summary).toEqual([
      ['L-011', 'common', 4, 2, 100],
      ['L-012', 'common', 4, 2, 100],
      ['L-013', 'common', 4, 1, 100],
      ['L-014', 'uncommon', 3, 3, 100],
      ['L-015', 'uncommon', 4, 3, 100],
      ['L-016', 'uncommon', 4, 3, 100],
      ['L-017', 'common', 4, 2, 100],
      ['L-018', 'rare', 3, 3, 100],
      ['L-019', 'common', 3, 2, 200],
      ['L-020', 'common', 4, 2, 200],
      ['L-021', 'uncommon', 3, 3, 200],
      ['L-022', 'uncommon', 4, 3, 200],
      ['L-023', 'common', 5, 2, 200],
      ['L-024', 'uncommon', 4, 3, 200],
      ['L-025', 'uncommon', 4, 3, 200],
      ['L-026', 'common', 4, 2, 200],
      ['L-027', 'uncommon', 3, 3, 200],
      ['L-028', 'common', 4, 2, 200],
      ['L-029', 'uncommon', 3, 3, 200],
      ['L-030', 'common', 3, 2, 200],
      ['L-031', 'rare', 4, 3, 200],
      ['L-032', 'common', 5, 1, 200],
      ['L-033', 'uncommon', 3, 3, 100],
      ['L-034', 'rare', 3, 3, 100],
      ['L-035', 'rare', 3, 4, 100],
      ['L-036', 'common', 3, 2, 100],
      ['L-037', 'uncommon', 4, 3, 100],
      ['L-038', 'rare', 3, 3, 200],
      ['L-039', 'rare', 3, 3, 200],
      ['L-040', 'uncommon', 4, 3, 200],
      ['L-041', 'very_rare', 4, 5, 300],
      ['L-042', 'very_rare', 4, 5, 300],
      ['L-043', 'very_rare', 3, 5, 300],
      ['L-044', 'uncommon', 5, 2, 200],
      ['L-045', 'common', 5, 1, 200],
      ['L-046', 'common', 5, 1, 200],
      ['L-047', 'common', 3, 2, 200],
      ['L-048', 'uncommon', 3, 3, 200],
      ['L-049', 'common', 4, 1, 200],
      ['L-050', 'very_rare', 5, 4, 300],
    ]);
    expect(LAW_CATALOG).toHaveLength(50);
    const byRarity = (r: string) => LAW_CATALOG.filter((l) => l.rarity === r).length;
    expect([
      byRarity('common'),
      byRarity('uncommon'),
      byRarity('rare'),
      byRarity('very_rare'),
    ]).toEqual([20, 17, 8, 5]);
    // Every win law reports its own end reason.
    expect(LAW_CATALOG.filter((l) => l.effects.win).map((l) => l.effects.winReason)).toEqual([
      'king_of_the_hill',
      'deep_pawn',
      'royal_march',
      'queen_hunt',
      'bare_king',
    ]);
    expect(new Set(LAW_CATALOG.map((l) => l.id)).size).toBe(LAW_CATALOG.length);
  });

  it('conflicts are symmetric and refer to existing laws', () => {
    for (const l of LAW_CATALOG) {
      for (const c of l.conflictsWith) {
        expect(getLaw(c), `${l.id} → ${c}`).toBeDefined();
        expect(law(c).conflictsWith, `${c} ↔ ${l.id}`).toContain(l.id);
      }
    }
    expect(LAW_CATALOG.filter((l) => l.conflictsWith.length > 0).map((l) => l.id)).toEqual([
      'L-001',
      'L-002',
      'L-003',
      'L-007',
      'L-009',
      'L-010',
      'L-012',
      'L-016',
      'L-027',
      'L-028',
      'L-035',
      'L-046',
      'L-047',
    ]);
  });
});

describe('L-001 Pawn Charge', () => {
  it('1. two squares from any rank, without an en passant square', () => {
    const g = withLaws('4k3/8/3p4/8/4P3/8/8/4K3 w - - 0 1', ['L-001']);
    play(g, 'e4e6');
    expect(fenField(g, 3)).toBe('-');
    expect(ucis(g)).not.toContain('d6e5');
  });
  it('2. no promotion by a double step', () => {
    const g = withLaws('k7/8/4P3/8/8/8/8/4K3 w - - 0 1', ['L-001']);
    expect(ucis(g)).not.toContain('e6e8q');
    expect(ucis(g)).toContain('e6e7');
  });
  it('3. blocked by a piece in front', () => {
    expect(ucis(withLaws('k7/8/8/8/4n3/4P3/8/4K3 w - - 0 1', ['L-001']))).not.toContain('e3e5');
  });
  it('4. the standard double step still creates an en passant square', () => {
    const g = withLaws('k7/8/8/8/8/8/4P3/4K3 w - - 0 1', ['L-001']);
    play(g, 'e2e4');
    expect(fenField(g, 3)).toBe('e3');
  });
  it('5. a double step can block a check', () => {
    expect(ucis(withLaws('k7/8/8/K6r/8/3P4/8/8 w - - 0 1', ['L-001']))).toContain('d3d5');
    expect(ucis(standard('k7/8/8/K6r/8/3P4/8/8 w - - 0 1'))).not.toContain('d3d5');
  });
});

describe('L-002 Pawn Truce', () => {
  it('1. pawns cannot capture', () => {
    const fen = '4k3/8/8/3n4/4P3/8/8/4K3 w - - 0 1';
    expect(ucis(withLaws(fen, ['L-002']))).not.toContain('e4d5');
    expect(ucis(standard(fen))).toContain('e4d5');
  });
  it('2. no en passant', () => {
    const fen = '4k3/8/8/3pP3/8/8/8/4K3 w - d6 0 1';
    expect(ucis(withLaws(fen, ['L-002']))).not.toContain('e5d6');
    expect(ucis(standard(fen))).toContain('e5d6');
  });
  it('3. pawns still control their diagonal squares (G-03)', () => {
    const moves = ucis(withLaws('8/8/8/4k3/4P3/8/8/4K3 b - - 0 1', ['L-002']));
    expect(moves).not.toContain('e5d5');
    expect(moves).not.toContain('e5f5');
    expect(moves).toContain('e5e4');
  });
  it('4. a check that only a pawn capture could answer becomes mate', () => {
    const fen = 'k7/8/8/8/8/6n1/6PP/6RK w - - 0 1';
    expect(ucis(standard(fen))).toEqual(['h2g3']);
    const g = withLaws(fen, ['L-002']);
    expect(g.result).toBe('0-1');
    expect(g.endReason).toBe('checkmate');
  });
  it('5. promotion only by a straight push', () => {
    const moves = ucis(withLaws('r3k3/1P6/8/8/8/8/8/4K3 w - - 0 1', ['L-002']));
    expect(moves).toContain('b7b8q');
    expect(moves).not.toContain('b7a8q');
  });
});

describe('L-003 Pawn Retreat', () => {
  it('1. one square back; does not reset the fifty-move counter', () => {
    const g = withLaws('4k3/8/8/8/4P3/8/8/4K3 w - - 5 1', ['L-003']);
    play(g, 'e4e3');
    expect(fenField(g, 4)).toBe('6');
  });
  it('2. never onto the own first rank', () => {
    expect(ucis(withLaws('4k3/8/8/8/8/8/4P3/K7 w - - 0 1', ['L-003']))).not.toContain('e2e1');
  });
  it('3. a pawn back on its start rank may double-step with en passant', () => {
    const g = withLaws('4k3/8/8/8/8/4P3/8/K7 w - - 0 1', ['L-003']);
    play(g, 'e3e2', 'e8d8', 'e2e4');
    expect(fenField(g, 3)).toBe('e3');
  });
  it('4. a retreat can uncover a check', () => {
    const g = withLaws('6k1/8/8/3P4/8/1B6/8/K7 w - - 0 1', ['L-003']);
    play(g, 'd5d4');
    expect(g.history.at(-1)?.san).toBe('d4+');
    expect(g.inCheck).toBe(true);
  });
  it('5. works for Black; never onto rank 8', () => {
    const moves = ucis(withLaws('k7/4p3/8/4p3/8/8/8/K7 b - - 0 1', ['L-003']));
    expect(moves).toContain('e5e6');
    expect(moves).not.toContain('e7e8');
  });
  it('two pawns reaching the same square are told apart in SAN', () => {
    // e2 pushes to e3 and e4 retreats to e3.
    const g = withLaws('4k3/8/8/8/4P3/8/4P3/K7 w - - 0 1', ['L-003']);
    const sans = g
      .legalMoves()
      .filter((m) => m.to === 'e3')
      .map((m) => m.san);
    expect(sans.sort()).toEqual(['e2e3', 'e4e3']);
    play(g, 'e4e3');
    expect(g.history.at(-1)?.uci).toBe('e4e3');
  });
});

describe('L-004 Sanctuary', () => {
  it('1. a piece in the centre cannot be captured', () => {
    expect(ucis(withLaws('4k3/2b5/8/4N3/8/8/8/4K3 b - - 0 1', ['L-004']))).not.toContain('c7e5');
  });
  it('2. no en passant capture of a pawn standing on d5', () => {
    const g = withLaws('4k3/3p4/8/4P3/8/8/8/4K3 b - - 0 1', ['L-004']);
    play(g, 'd7d5');
    expect(ucis(g)).not.toContain('e5d6');
  });
  it('3. a checking queen in the centre cannot be captured', () => {
    const g = withLaws('4k3/8/5n2/8/4Q3/8/8/4K3 b - - 0 1', ['L-004']);
    expect(g.inCheck).toBe(true);
    expect(ucis(g)).not.toContain('f6e4');
    expect(g.isOver).toBe(false);
  });
  it('4. leaving the centre removes the protection', () => {
    const g = withLaws('4k3/p7/8/4N3/8/8/P7/4K3 w - - 0 1', ['L-004']);
    play(g, 'e5f7');
    expect(ucis(g)).toContain('e8f7');
  });
  it('5. not offered without a non-king piece in the centre', () => {
    expect(ineligibleReason(law('L-004'), parseFen('4k3/8/8/8/8/8/8/4K3 w - - 0 1'), [])).toBe(
      'condition',
    );
  });
});

describe('L-005 Camel Knights', () => {
  it('1. camel leaps, with normal SAN', () => {
    const g = withLaws('4k3/8/8/8/8/8/8/1N2K3 w - - 0 1', ['L-005']);
    const leaps = g.legalMoves().filter((m) => m.from === 'b1');
    expect(leaps.map((m) => m.uci)).toEqual(expect.arrayContaining(['b1c4', 'b1e2']));
    expect(leaps.find((m) => m.uci === 'b1c4')?.san).toBe('Nc4');
  });
  it('2. a camel leap gives check', () => {
    expect(withLaws('4k3/8/8/8/2n5/8/8/3K4 w - - 0 1', ['L-005']).inCheck).toBe(true);
  });
  it('3. a square attacked by a camel leap prevents castling', () => {
    const fen = '4k3/8/8/8/7n/8/8/4K2R w K - 0 1';
    expect(ucis(standard(fen))).toContain('e1g1');
    expect(ucis(withLaws(fen, ['L-005']))).not.toContain('e1g1');
  });
  it('4. not offered when a white knight would attack the black king (G-05b)', () => {
    const pos = parseFen('4k3/8/8/3N4/8/8/8/n3K3 w - - 0 1');
    expect(ineligibleReason(law('L-005'), pos, [])).toBe('opponent_in_check');
  });
  it('5. a knight in the corner: only the leaps that stay on the board', () => {
    const g = withLaws('4k3/8/8/8/8/8/8/N3K3 w - - 0 1', ['L-005']);
    const from = g
      .legalMoves()
      .filter((m) => m.from === 'a1')
      .map((m) => m.to);
    expect(from.sort()).toEqual(['b3', 'b4', 'c2', 'd2']);
  });
  it('king + knight is not an automatic draw while the law is active (conservative G-10)', () => {
    expect(standard('4k3/8/8/8/8/8/8/N3K3 w - - 0 1').endReason).toBe('insufficient_material');
    expect(withLaws('4k3/8/8/8/8/8/8/N3K3 w - - 0 1', ['L-005']).isOver).toBe(false);
  });
});

describe('L-006 Bishop Shift', () => {
  it('1. one orthogonal step onto an empty square', () => {
    expect(ucis(withLaws('4k3/p7/8/8/8/3B4/P7/4K3 w - - 0 1', ['L-006']))).toContain('d3d4');
  });
  it('2. the orthogonal step never captures', () => {
    expect(ucis(withLaws('4k3/8/8/8/3n4/3B4/8/4K3 w - - 0 1', ['L-006']))).not.toContain('d3d4');
  });
  it('3. same-colour bishops are not a draw while active; the draw comes at expiry', () => {
    const fen = '4k3/8/7b/8/8/8/8/2B1K3 w - - 0 1';
    expect(standard(fen).endReason).toBe('insufficient_material');
    const g = withLaws(fen, ['L-006'], 1);
    expect(g.isOver).toBe(false);
    play(g, 'e1d1', 'e8d8');
    expect(g.activeLaws).toEqual([]);
    expect(g.result).toBe('1/2-1/2');
    expect(g.endReason).toBe('insufficient_material');
  });
  it('4. an orthogonal step can block a check', () => {
    expect(ucis(withLaws('4k3/8/8/8/8/8/2B5/K6r w - - 0 1', ['L-006']))).toContain('c2c1');
  });
});

describe('L-007 Pawn Sidestrike', () => {
  it('1. captures sideways', () => {
    const g = withLaws('4k3/8/8/8/3nP3/8/8/4K3 w - - 0 1', ['L-007']);
    play(g, 'e4d4');
    expect(g.history.at(-1)?.san).toBe('exd4');
    expect(fenField(g, 0)).toBe('4k3/8/8/8/3P4/8/8/4K3');
  });
  it('2. no sideways move to an empty square', () => {
    expect(ucis(withLaws('4k3/8/8/8/4P3/8/8/4K3 w - - 0 1', ['L-007']))).not.toContain('e4d4');
  });
  it('3. a sideways pawn gives check; the king may not step next to a pawn', () => {
    const g = withLaws('8/8/8/2kpP3/8/8/8/4K3 w - - 0 1', ['L-007']);
    play(g, 'e5d5');
    expect(g.history.at(-1)?.san).toBe('exd5+');
    const fen = '8/8/6k1/4P3/8/8/8/4K3 b - - 0 1';
    expect(ucis(standard(fen))).toContain('g6f5');
    expect(ucis(withLaws(fen, ['L-007']))).not.toContain('g6f5');
  });
  it('4. after a double step: both en passant and the direct sideways capture', () => {
    const g = withLaws('4k3/3p4/8/4P3/8/8/8/4K3 b - - 0 1', ['L-007']);
    play(g, 'd7d5');
    expect(ucis(g)).toEqual(expect.arrayContaining(['e5d6', 'e5d5']));
  });
  it('5. not offered while L-002 is active', () => {
    const pos = parseFen('4k3/4p3/8/8/8/8/4P3/4K3 w - - 0 1');
    expect(ineligibleReason(law('L-007'), pos, [law('L-002')])).toBe('conflict');
    expect(ineligibleReason(law('L-002'), pos, [law('L-007')])).toBe('conflict');
  });
});

describe('L-008 Royal Guard', () => {
  it('1. a piece next to its king cannot be captured', () => {
    expect(ucis(withLaws('3Q1rk1/8/8/8/8/8/8/4K3 w - - 0 1', ['L-008']))).not.toContain('d8f8');
  });
  it('2. away from the king it can', () => {
    expect(ucis(withLaws('r5k1/8/8/8/8/8/8/Q3K3 w - - 0 1', ['L-008']))).toContain('a1a8');
  });
  it('3. a guarded checking queen makes mate', () => {
    const fen = '6k1/6Q1/4n2K/8/8/8/8/8 b - - 0 1';
    expect(ucis(standard(fen))).toEqual(['e6g7']);
    const g = withLaws(fen, ['L-008']);
    expect(g.result).toBe('1-0');
    expect(g.endReason).toBe('checkmate');
  });
  it('4. pawns are not guarded', () => {
    expect(ucis(withLaws('6k1/6p1/8/8/8/8/8/6RK w - - 0 1', ['L-008']))).toContain('g1g7');
  });
  it('5. protection follows the king', () => {
    expect(ucis(withLaws('5rk1/8/8/8/8/8/8/5RK1 w - - 0 1', ['L-008']))).not.toContain('f1f8');
    const g = withLaws('5rk1/8/8/8/8/8/8/5RK1 b - - 0 1', ['L-008']);
    play(g, 'g8h7');
    expect(ucis(g)).toContain('f1f8');
  });
});

describe('L-009 Wraparound', () => {
  it('1. a rook wraps from a1 to the h-file', () => {
    const moves = ucis(withLaws('4k3/8/8/8/8/8/8/RN2K3 w - - 0 1', ['L-009']));
    expect(moves).toEqual(expect.arrayContaining(['a1h1', 'a1g1', 'a1f1']));
    expect(moves).not.toContain('a1e1');
  });
  it('2. check across the edge', () => {
    const fen = '4k3/8/8/8/K2P2Pr/8/8/8 w - - 0 1';
    expect(standard(fen).inCheck).toBe(false);
    expect(withLaws(fen, ['L-009']).inCheck).toBe(true);
  });
  it('3. no wrapping along diagonals', () => {
    const moves = ucis(withLaws('4k3/8/8/8/8/8/1P6/Q3K3 w - - 0 1', ['L-009']));
    expect(moves).toContain('a1h1');
    // From a1 only the a-file and rank 1 (wrapping): never a diagonal wrap such as a1h2.
    expect(moves.filter((m) => m.startsWith('a1') && m[2] !== 'a' && m[3] !== '1')).toEqual([]);
  });
  it('4. on an empty rank: exactly 7 sideways moves, never back to the start square', () => {
    const g = withLaws('4k3/8/8/8/8/7K/8/3R4 w - - 0 1', ['L-009']);
    expect(ucis(g).filter((m) => m.startsWith('d1') && m.endsWith('1'))).toHaveLength(7);
  });
  it('5. not offered when a white rook would attack the black king across the edge', () => {
    const pos = parseFen('7r/8/8/R2P3k/8/8/8/4K3 w - - 0 1');
    expect(ineligibleReason(law('L-009'), pos, [])).toBe('opponent_in_check');
  });
});

describe('L-010 King of the Hill', () => {
  it('1. a king reaching the centre wins at once', () => {
    const g = withLaws('k7/7p/8/8/8/4K3/7P/8 w - - 0 1', ['L-010']);
    play(g, 'e3e4');
    expect(g.result).toBe('1-0');
    expect(g.endReason).toBe('king_of_the_hill');
  });
  it('2. the king still cannot step onto an attacked square', () => {
    expect(ucis(withLaws('k7/8/8/3p4/8/4K3/8/8 w - - 0 1', ['L-010']))).not.toContain('e3e4');
  });
  it('3. not offered when a king is closer than 3 to the centre', () => {
    expect(ineligibleReason(law('L-010'), parseFen('k7/7p/8/8/8/8/4K2P/8 w - - 0 1'), [])).toBe(
      'condition',
    );
    expect(ineligibleReason(law('L-010'), parseFen('8/7p/2k5/8/8/8/7P/4K3 w - - 0 1'), [])).toBe(
      'condition',
    );
    expect(
      ineligibleReason(law('L-010'), parseFen('k7/7p/8/8/8/8/7P/4K3 w - - 0 1'), []),
    ).toBeNull();
  });
  it('4. a king move on the last round of the law still wins (Black)', () => {
    const g = withLaws('8/7p/8/8/8/2k5/7P/K7 w - - 0 1', ['L-010'], 1);
    play(g, 'a1a2', 'c3d4');
    expect(g.result).toBe('0-1');
    expect(g.endReason).toBe('king_of_the_hill');
  });
  it('5. after expiry the centre no longer wins', () => {
    const g = withLaws('k7/7p/8/8/8/8/4K2P/8 w - - 0 1', ['L-010'], 1);
    play(g, 'e2e3', 'a8b8');
    expect(g.activeLaws).toEqual([]);
    play(g, 'e3e4');
    expect(g.isOver).toBe(false);
  });
});

describe('general rules', () => {
  it('G-05c: a law that gives White a new mate in one is not offered', () => {
    // Under L-009 Rh1-h8 mates across the edge; under standard rules there is no mate.
    const pos = parseFen('k1b5/pp6/8/3r4/8/4K3/8/7R w - - 0 1');
    expect(ineligibleReason(law('L-009'), pos, [])).toBe('instant_win');
    const g = withLaws('k1b5/pp6/8/3r4/8/4K3/8/7R w - - 0 1', ['L-009']);
    play(g, 'h1h8');
    expect(g.endReason).toBe('checkmate');
  });
  it('a law whose activation would end the game at once is not offered', () => {
    const pos = parseFen('k7/p7/8/8/8/6n1/6PP/6RK w - - 0 1');
    expect(ineligibleReason(law('L-002'), pos, [])).toBe('ends_game');
  });
  it('G-07: active laws are part of the repetition key', () => {
    const g = withLaws('4k3/8/8/8/8/8/8/4K2R w - - 0 1', ['L-009']);
    expect(g.lawsEnabled).toBe(true);
    expect(g.rules?.key).toBe('L-009');
  });
  it('G-09: a restriction wins over an added capture (L-007 + L-004)', () => {
    const fen = '4k3/8/8/8/3nP3/8/8/4K3 w - - 0 1';
    expect(ucis(withLaws(fen, ['L-007']))).toContain('e4d4');
    expect(ucis(withLaws(fen, ['L-007', 'L-004']))).not.toContain('e4d4');
    expect(ucis(withLaws(fen, ['L-004', 'L-007']))).not.toContain('e4d4');
  });
  it('L-004 + L-008: protected if either law protects', () => {
    const g = withLaws('3Q1rk1/8/8/8/8/8/8/4K3 w - - 0 1', ['L-004', 'L-008']);
    expect(ucis(g)).not.toContain('d8f8');
  });
});
