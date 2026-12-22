/**
 * The M6 laws (docs/LAWS.md "Bộ luật M6", PLAN-M6 E-01): one block per law, numbered like the
 * test cases in LAWS.md. Laws are switched on with `initialActive`; votes are pushed far away.
 */
import { describe, expect, it } from 'vitest';
import { Game, getLaw, isInsufficientMaterial, parseFen } from '../src/index.js';

const NO_VOTE = { voteEveryRounds: 1000 };
function withLaws(fen: string, ids: string[], remaining = 9): Game {
  return new Game({
    fen,
    laws: { seed: 1, ...NO_VOTE, initialActive: ids.map((id) => ({ id, remaining })) },
  });
}
/** Legal moves; a finished game would make every "not contain" check pass for nothing. */
function ucis(g: Game): string[] {
  if (g.isOver) throw new Error(`game over: ${g.endReason}`);
  return g.legalMoves().map((m) => m.uci);
}
let clock = 0;
function play(g: Game, ...moves: string[]): void {
  for (const m of moves) {
    const r = g.move(m, (clock += 1000));
    if (!r.ok) throw new Error(`${m}: ${r.error}`);
  }
}
const fenField = (g: Game, i: number): string => g.fen.split(' ')[i]!;
const eligible = (id: string, fen: string): boolean => getLaw(id)!.isEligible(parseFen(fen));
const mated = (g: Game): boolean => g.inCheck && g.legalMoves().length === 0;

describe('L-011 King’s Stride', () => {
  it('1. two squares in a straight line through an empty square', () => {
    const m = ucis(withLaws('4k3/p7/8/8/3K4/8/7P/8 w - - 0 1', ['L-011']));
    for (const t of ['d4d6', 'd4f6', 'd4f4', 'd4b2', 'd4d2']) expect(m).toContain(t);
  });
  it('2. blocked by a piece in between; never captures', () => {
    const m = ucis(withLaws('4k3/8/3n4/3P4/3K4/8/8/8 w - - 0 1', ['L-011']));
    expect(m).not.toContain('d4d6');
    const c = ucis(withLaws('4k3/p7/3n4/8/3K4/8/7P/8 w - - 0 1', ['L-011']));
    expect(c).not.toContain('d4d6');
  });
  it('3. no sideways two-step from e1 (it would look like castling)', () => {
    const m = ucis(withLaws('4k3/p7/8/8/8/8/7P/4K3 w - - 0 1', ['L-011']));
    expect(m).not.toContain('e1g1');
    expect(m).not.toContain('e1c1');
    expect(m).toContain('e1e3');
    expect(m).toContain('e1g3');
  });
  it('4. never onto an attacked square', () => {
    expect(ucis(withLaws('4k3/8/r7/8/3K4/8/8/8 w - - 0 1', ['L-011']))).not.toContain('d4d6');
  });
});

describe('L-012 Rook Vault', () => {
  it('1. jumps over the adjacent piece onto the empty square behind', () => {
    expect(ucis(withLaws('4k3/8/8/8/8/8/P7/R3K3 w - - 0 1', ['L-012']))).toContain('a1a3');
  });
  it('2. never captures by vaulting', () => {
    expect(ucis(withLaws('4k3/8/8/8/8/p7/P7/R3K3 w - - 0 1', ['L-012']))).not.toContain('a1a3');
  });
  it('3. only over an adjacent piece', () => {
    expect(ucis(withLaws('4k3/8/8/8/P7/8/8/R3K3 w - - 0 1', ['L-012']))).not.toContain('a1a5');
  });
  it('4. vaulting loses the castling right of that rook', () => {
    const g = withLaws('4k3/8/8/8/8/8/7P/4K2R w K - 0 1', ['L-012']);
    play(g, 'h1h3');
    expect(fenField(g, 2)).toBe('-');
  });
});

describe('L-013 Pawn Sidestep', () => {
  it('1. one square sideways; the fifty-move counter is not reset', () => {
    const g = withLaws('4k3/8/8/8/4P3/8/8/4K3 w - - 5 1', ['L-013']);
    expect(ucis(g)).toEqual(expect.arrayContaining(['e4d4', 'e4f4']));
    play(g, 'e4d4');
    expect(fenField(g, 4)).toBe('6');
  });
  it('2. not onto an occupied square, never across the board edge', () => {
    const m = ucis(withLaws('4k3/8/8/8/P2nP3/8/8/4K3 w - - 0 1', ['L-013']));
    expect(m).not.toContain('e4d4');
    expect(m).toContain('a4b4');
    expect(m.filter((u) => u.startsWith('a4'))).toEqual(['a4a5', 'a4b4']);
  });
  it('3. works for Black', () => {
    expect(ucis(withLaws('4k3/8/8/3p4/8/8/8/4K3 b - - 0 1', ['L-013']))).toContain('d5c5');
  });
});

describe('L-014 Queen’s Leap', () => {
  it('1. the queen also moves and captures like a knight', () => {
    const m = ucis(withLaws('4k3/8/4n3/8/3Q4/8/8/4K3 w - - 0 1', ['L-014']));
    expect(m).toEqual(expect.arrayContaining(['d4e6', 'd4c2', 'd4f3']));
  });
  it('2. a knight-leap of the queen gives check (G-03)', () => {
    expect(withLaws('8/8/4k3/8/3Q4/8/8/4K3 b - - 0 1', ['L-014']).inCheck).toBe(true);
  });
  it('3. not offered unless both sides have a queen', () => {
    expect(eligible('L-014', '3qk3/8/8/8/8/8/8/3QK3 w - - 0 1')).toBe(true);
    expect(eligible('L-014', '4k3/8/8/8/8/8/8/3QK3 w - - 0 1')).toBe(false);
  });
});

describe('L-015 Nimble Knights', () => {
  it('1. knights also step one square like a king, capturing too', () => {
    const m = ucis(withLaws('4k3/8/8/3p4/3N4/8/8/4K3 w - - 0 1', ['L-015']));
    expect(m).toEqual(expect.arrayContaining(['d4d5', 'd4e4', 'd4c3']));
  });
  it('2. a king step of a knight gives check', () => {
    expect(withLaws('8/8/8/3k4/3N4/8/8/4K3 b - - 0 1', ['L-015']).inCheck).toBe(true);
  });
  it('3. king + knight is not insufficient material while active (conservative G-10)', () => {
    const fen = '4k3/8/8/8/3N4/8/8/4K3 w - - 0 1';
    const g = withLaws(fen, ['L-015']);
    expect(isInsufficientMaterial(g.position(), g.rules)).toBe(false);
    expect(isInsufficientMaterial(parseFen(fen))).toBe(true);
  });
});

describe('L-016 Rook Diagonal Step', () => {
  it('1. rooks also move and capture one square diagonally', () => {
    const m = ucis(withLaws('4k3/8/8/4p3/3R4/8/8/4K3 w - - 0 1', ['L-016']));
    expect(m).toEqual(expect.arrayContaining(['d4e5', 'd4c5', 'd4c3', 'd4e3']));
  });
  it('2. a diagonal step gives check', () => {
    expect(withLaws('8/8/8/4k3/3R4/8/8/4K3 b - - 0 1', ['L-016']).inCheck).toBe(true);
  });
});

describe('L-017 Pawn Slant', () => {
  it('1. one square diagonally forward onto an empty square, no en passant square', () => {
    const g = withLaws('4k3/8/8/8/4P3/8/8/4K3 w - - 0 1', ['L-017']);
    expect(ucis(g)).toEqual(expect.arrayContaining(['e4d5', 'e4f5']));
    play(g, 'e4d5');
    expect(fenField(g, 3)).toBe('-');
  });
  it('2. never onto the last rank', () => {
    const m = ucis(withLaws('1k6/4P3/8/8/8/8/8/4K3 w - - 0 1', ['L-017']));
    expect(m.some((u) => u.startsWith('e7d8') || u.startsWith('e7f8'))).toBe(false);
  });
  it('3. not onto an own piece', () => {
    expect(ucis(withLaws('4k3/8/8/3N4/4P3/8/8/4K3 w - - 0 1', ['L-017']))).not.toContain('e4d5');
  });
});

describe('L-018 Royal Knight', () => {
  it('1. the king also moves and captures like a knight', () => {
    const m = ucis(withLaws('4k3/p7/8/8/8/5n2/7P/4K3 w - - 0 1', ['L-018']));
    expect(m).toEqual(expect.arrayContaining(['e1f3', 'e1d3', 'e1g2', 'e1c2']));
  });
  it('2. kings may not stand a knight jump apart', () => {
    expect(ucis(withLaws('8/p7/8/8/6k1/8/7P/4K3 w - - 0 1', ['L-018']))).not.toContain('e1f2');
  });
  it('3. a knight jump of the king loses castling rights', () => {
    const g = withLaws('4k3/8/8/8/8/8/8/R3K2R w KQ - 0 1', ['L-018']);
    play(g, 'e1f3');
    expect(fenField(g, 2)).toBe('-');
  });
});

describe('L-019 Queen’s Peace', () => {
  it('1. queens cannot capture', () => {
    expect(ucis(withLaws('4k3/8/8/3p4/8/8/3Q4/4K3 w - - 0 1', ['L-019']))).not.toContain('d2d5');
  });
  it('2. queens still give check (G-03)', () => {
    expect(withLaws('3k4/8/8/8/8/8/3Q4/4K3 b - - 0 1', ['L-019']).inCheck).toBe(true);
  });
  it('3. not offered unless both sides have a queen', () => {
    expect(eligible('L-019', '4k3/8/8/8/8/8/8/3QK3 w - - 0 1')).toBe(false);
  });
});

describe('L-020 Knight Truce', () => {
  it('1. knights cannot capture', () => {
    const m = ucis(withLaws('4k3/8/8/4p3/8/3N4/8/4K3 w - - 0 1', ['L-020']));
    expect(m).not.toContain('d3e5');
    expect(m).toContain('d3f4');
  });
  it('2. knights still give check (G-03)', () => {
    expect(withLaws('8/8/8/8/2k5/8/3N4/4K3 b - - 0 1', ['L-020']).inCheck).toBe(true);
  });
});

describe('L-021 Heavy Truce', () => {
  it('1. rooks and queens cannot capture; other pieces can', () => {
    const m = ucis(withLaws('4k3/p7/1B6/8/8/8/8/R3K2Q w - - 0 1', ['L-021']));
    expect(m).not.toContain('a1a7');
    expect(m).toContain('b6a7');
  });
});

describe('L-022 Home Fortress', () => {
  it('1. a piece on its own first two ranks cannot be captured', () => {
    expect(ucis(withLaws('4k3/1p6/B7/8/8/8/8/4K3 w - - 0 1', ['L-022']))).not.toContain('a6b7');
    expect(ucis(withLaws('4k3/8/8/8/8/8/1P6/b3K3 b - - 0 1', ['L-022']))).not.toContain('a1b2');
  });
  it('2. further up the board it can', () => {
    expect(ucis(withLaws('4k3/8/1p6/B7/8/8/8/4K3 w - - 0 1', ['L-022']))).toContain('a5b6');
  });
});

describe('L-023 Edge Shield', () => {
  it('1. pieces on the a- and h-files cannot be captured; elsewhere they can', () => {
    expect(ucis(withLaws('4k3/8/8/p7/8/8/8/R3K3 w - - 0 1', ['L-023']))).not.toContain('a1a5');
    expect(ucis(withLaws('4k3/8/8/1p6/8/8/8/1R2K3 w - - 0 1', ['L-023']))).toContain('b1b5');
  });
  it('2. not offered unless both sides have a non-king piece on an edge file', () => {
    expect(eligible('L-023', '4k3/p7/8/8/8/8/7P/4K3 w - - 0 1')).toBe(true);
    expect(eligible('L-023', '4k3/1p6/8/8/8/8/7P/4K3 w - - 0 1')).toBe(false);
  });
});

describe('L-024 Pawn Wall', () => {
  it('1. pawns can only be captured by pawns', () => {
    expect(ucis(withLaws('4k3/8/8/3p4/8/8/8/3RK3 w - - 0 1', ['L-024']))).not.toContain('d1d5');
    expect(ucis(withLaws('4k3/8/8/3p4/4P3/8/8/4K3 w - - 0 1', ['L-024']))).toContain('e4d5');
  });
});

describe('L-025 Fair Trade', () => {
  it('1. no capture of a lower-value piece', () => {
    expect(ucis(withLaws('4k3/8/8/3p4/8/8/8/3QK3 w - - 0 1', ['L-025']))).not.toContain('d1d5');
  });
  it('2. equal or higher value may be captured; kings capture anything', () => {
    expect(ucis(withLaws('4k3/8/8/3q4/4P3/8/8/4K3 w - - 0 1', ['L-025']))).toContain('e4d5');
    expect(ucis(withLaws('4k3/8/8/3b4/8/4N3/8/4K3 w - - 0 1', ['L-025']))).toContain('e3d5');
    expect(ucis(withLaws('4k3/8/8/8/8/8/3p4/4K3 w - - 0 1', ['L-025']))).toContain('e1d2');
  });
});

describe('L-026 Gentle Kings', () => {
  it('1. kings cannot capture', () => {
    expect(ucis(withLaws('4k3/8/8/8/8/8/3p4/4K3 w - - 0 1', ['L-026']))).not.toContain('e1d2');
  });
  it('2. a check the king could only answer by capturing becomes mate', () => {
    // An unprotected queen on g2: normally Kxg2, now mate.
    expect(mated(withLaws('4k3/8/8/8/8/8/6q1/7K w - - 0 1', ['L-026']))).toBe(true);
    expect(ucis(new Game({ fen: '4k3/8/8/8/8/8/6q1/7K w - - 0 1' }))).toEqual(['h1g2']);
  });
});

describe('L-027 No Retreat', () => {
  it('1. pieces cannot move back; forward and sideways are allowed', () => {
    const m = ucis(withLaws('4k3/8/8/8/R2N4/8/8/4K3 w - - 0 1', ['L-027']));
    for (const t of ['d4c2', 'd4e2', 'd4b3', 'd4f3', 'a4a3']) expect(m).not.toContain(t);
    for (const t of ['d4b5', 'd4c6', 'a4b4', 'a4a8']) expect(m).toContain(t);
  });
  it('2. the king may retreat', () => {
    expect(ucis(withLaws('4k3/p7/8/8/4K3/8/7P/8 w - - 0 1', ['L-027']))).toContain('e4e3');
  });
  it('3. for Black, back means up the board', () => {
    const m = ucis(withLaws('4k3/p7/8/3n4/8/8/7P/4K3 b - - 0 1', ['L-027']));
    expect(m).not.toContain('d5c7');
    expect(m).toContain('d5c3');
  });
});

describe('L-028 Centre Lock', () => {
  it('1. no move onto a centre square, captures included', () => {
    const m = ucis(withLaws('4k3/8/8/8/8/8/4P3/4K3 w - - 0 1', ['L-028']));
    expect(m).not.toContain('e2e4');
    expect(m).toContain('e2e3');
    expect(ucis(withLaws('4k3/8/8/8/3p4/4P3/8/4K3 w - - 0 1', ['L-028']))).not.toContain('e3d4');
  });
  it('2. conflicts with King of the Hill', () => {
    expect(getLaw('L-028')!.conflictsWith).toContain('L-010');
  });
});

describe('L-029 Untouchable Queens', () => {
  it('1. queens cannot be captured', () => {
    expect(ucis(withLaws('4k3/8/8/3q4/8/8/8/3RK3 w - - 0 1', ['L-029']))).not.toContain('d1d5');
  });
  it('2. a queen checking next to the king is mate when there is no escape', () => {
    expect(mated(withLaws('4k3/8/8/8/8/8/3q4/3K4 w - - 0 1', ['L-029']))).toBe(true);
  });
});

describe('L-030 Iron Rooks', () => {
  it('1. rooks cannot be captured', () => {
    expect(ucis(withLaws('4k3/8/8/3r4/8/8/8/3QK3 w - - 0 1', ['L-030']))).not.toContain('d1d5');
  });
});
