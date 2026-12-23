/**
 * Pictures of the special laws, as data: a 4 × 4 corner of a board (x 0–3 left to right, y 0–3 top
 * to bottom), White playing up. `LawIcon` draws them. Drawn for this project (no license to track).
 */
type Point = readonly [x: number, y: number];
type Arrow = readonly [x1: number, y1: number, x2: number, y2: number];

export interface LawArt {
  /** 'wP' = white pawn, then its square. */
  readonly pieces: ReadonlyArray<readonly [piece: string, x: number, y: number]>;
  /** Moves the law adds or leaves (blue). */
  readonly move?: readonly Arrow[];
  /** Captures the law adds (red). */
  readonly take?: readonly Arrow[];
  /** What the law forbids (grey, dashed, ending in a cross). */
  readonly ban?: readonly Arrow[];
  /** Highlighted squares. */
  readonly glow?: readonly Point[];
  /** Squares that may not be entered. */
  readonly closed?: readonly Point[];
  /** Pieces that cannot be captured. */
  readonly shield?: readonly Point[];
  /** Pieces that may not move. */
  readonly lock?: readonly Point[];
  /** Reaching this square wins. */
  readonly win?: Point;
  /** The border between the two halves of the board. */
  readonly border?: boolean;
}

const CENTRE: readonly Point[] = [
  [1, 1],
  [2, 1],
  [1, 2],
  [2, 2],
];
const row = (y: number): Point[] => [0, 1, 2, 3].map((x) => [x, y]);
const column = (x: number): Point[] => [0, 1, 2, 3].map((y) => [x, y]);
const LIGHT = [0, 1, 2, 3].flatMap((y) => row(y).filter(([x]) => (x + y) % 2 === 0));

const DIAGONAL: readonly Point[] = [
  [-1, -1],
  [1, -1],
  [-1, 1],
  [1, 1],
];
const STRAIGHT: readonly Point[] = [
  [0, -1],
  [1, 0],
  [0, 1],
  [-1, 0],
];
const from = (x: number, y: number, steps: readonly Point[]): Arrow[] =>
  steps.map(([dx, dy]) => [x, y, x + dx, y + dy]);
/** The knight's jumps that stay on the picture, from a piece on b1. */
const JUMPS: readonly Arrow[] = [
  [1, 3, 0, 1],
  [1, 3, 2, 1],
  [1, 3, 3, 2],
];

export const LAW_ART: Readonly<Record<string, LawArt>> = {
  'L-001': { pieces: [['wp', 1, 3]], move: [[1, 3, 1, 1]] },
  'L-002': {
    pieces: [
      ['wp', 1, 2],
      ['bp', 2, 1],
    ],
    ban: [[1, 2, 2, 1]],
  },
  'L-003': { pieces: [['wp', 1, 1]], move: [[1, 1, 1, 2]] },
  'L-004': {
    pieces: [
      ['wn', 1, 2],
      ['br', 1, 0],
    ],
    glow: CENTRE,
    shield: [[1, 2]],
    ban: [[1, 0, 1, 2]],
  },
  'L-005': {
    pieces: [['wn', 0, 3]],
    move: [
      [0, 3, 1, 0],
      [0, 3, 3, 2],
    ],
  },
  'L-006': { pieces: [['wb', 1, 2]], move: from(1, 2, STRAIGHT) },
  'L-007': {
    pieces: [
      ['wp', 1, 2],
      ['bn', 0, 2],
      ['bp', 2, 2],
    ],
    take: [
      [1, 2, 0, 2],
      [1, 2, 2, 2],
    ],
  },
  'L-008': {
    pieces: [
      ['wk', 1, 3],
      ['wn', 2, 2],
      ['br', 2, 0],
    ],
    glow: [
      [0, 3],
      [0, 2],
      [1, 2],
      [2, 2],
      [2, 3],
    ],
    shield: [[2, 2]],
    ban: [[2, 0, 2, 2]],
  },
  'L-009': {
    pieces: [['wr', 2, 1]],
    move: [
      [2, 1, 3.45, 1],
      [-0.45, 1, 1, 1],
    ],
  },
  'L-010': { pieces: [['wk', 0, 3]], glow: CENTRE, move: [[0, 3, 1, 2]], win: [1, 2] },
  'L-011': {
    pieces: [['wk', 1, 3]],
    move: [
      [1, 3, 1, 1],
      [1, 3, 3, 1],
    ],
  },
  'L-012': {
    pieces: [
      ['wr', 1, 3],
      ['bp', 1, 2],
    ],
    move: [[1, 3, 1, 1]],
  },
  'L-013': {
    pieces: [['wp', 1, 2]],
    move: [
      [1, 2, 0, 2],
      [1, 2, 2, 2],
    ],
  },
  'L-014': { pieces: [['wq', 1, 3]], move: JUMPS },
  'L-015': { pieces: [['wn', 1, 2]], move: from(1, 2, [...STRAIGHT, ...DIAGONAL]) },
  'L-016': { pieces: [['wr', 1, 2]], move: from(1, 2, DIAGONAL) },
  'L-017': {
    pieces: [['wp', 1, 2]],
    move: [
      [1, 2, 0, 1],
      [1, 2, 2, 1],
    ],
  },
  'L-018': { pieces: [['wk', 1, 3]], move: JUMPS },
  'L-019': {
    pieces: [
      ['wq', 0, 3],
      ['bp', 3, 0],
    ],
    ban: [[0, 3, 3, 0]],
  },
  'L-020': {
    pieces: [
      ['wn', 1, 3],
      ['bp', 2, 1],
    ],
    ban: [[1, 3, 2, 1]],
  },
  'L-021': {
    pieces: [
      ['wr', 0, 3],
      ['bp', 0, 0],
      ['wq', 2, 3],
      ['bn', 2, 1],
    ],
    ban: [
      [0, 3, 0, 0],
      [2, 3, 2, 1],
    ],
  },
  'L-022': {
    pieces: [
      ['wn', 1, 3],
      ['wp', 2, 2],
      ['br', 1, 0],
    ],
    glow: [...row(2), ...row(3)],
    shield: [
      [1, 3],
      [2, 2],
    ],
    ban: [[1, 0, 1, 3]],
  },
  'L-023': {
    pieces: [
      ['wr', 0, 3],
      ['wn', 3, 1],
      ['bb', 2, 0],
    ],
    glow: [...column(0), ...column(3)],
    shield: [
      [0, 3],
      [3, 1],
    ],
    ban: [[2, 0, 3, 1]],
  },
  'L-024': {
    pieces: [
      ['wp', 1, 2],
      ['br', 1, 0],
      ['bp', 2, 1],
    ],
    shield: [[1, 2]],
    ban: [[1, 0, 1, 2]],
    take: [[2, 1, 1, 2]],
  },
  'L-025': {
    pieces: [
      ['wn', 0, 3],
      ['br', 1, 1],
      ['wq', 3, 3],
      ['bp', 3, 1],
    ],
    take: [[0, 3, 1, 1]],
    ban: [[3, 3, 3, 1]],
  },
  'L-026': {
    pieces: [
      ['wk', 1, 2],
      ['bp', 2, 1],
    ],
    ban: [[1, 2, 2, 1]],
  },
  'L-027': { pieces: [['wr', 1, 1]], move: [[1, 1, 1, 0]], ban: [[1, 1, 1, 3]] },
  'L-028': { pieces: [['wn', 0, 3]], closed: CENTRE },
  'L-029': {
    pieces: [
      ['wq', 1, 2],
      ['br', 1, 0],
    ],
    shield: [[1, 2]],
    ban: [[1, 0, 1, 2]],
  },
  'L-030': {
    pieces: [
      ['wr', 1, 2],
      ['bb', 3, 0],
    ],
    shield: [[1, 2]],
    ban: [[3, 0, 1, 2]],
  },
  'L-031': {
    pieces: [
      ['wp', 1, 3],
      ['wn', 2, 2],
      ['br', 2, 0],
    ],
    glow: [[1, 3]],
    shield: [[2, 2]],
    ban: [[2, 0, 2, 2]],
  },
  'L-032': {
    pieces: [
      ['wn', 1, 2],
      ['bp', 2, 1],
    ],
    shield: [[1, 2]],
    ban: [[2, 1, 1, 2]],
  },
  'L-033': {
    pieces: [
      ['wp', 0, 3],
      ['bn', 2, 1],
    ],
    take: [[0, 3, 2, 1]],
  },
  'L-034': {
    pieces: [
      ['wk', 1, 3],
      ['br', 1, 1],
    ],
    take: [[1, 3, 1, 1]],
  },
  'L-035': {
    pieces: [
      ['wr', 1, 3],
      ['wp', 1, 2],
      ['bq', 1, 0],
    ],
    take: [[1, 3, 1, 0]],
  },
  'L-036': {
    pieces: [
      ['wp', 1, 2],
      ['bp', 1, 1],
    ],
    take: [[1, 2, 1, 1]],
  },
  'L-037': {
    pieces: [
      ['wb', 1, 2],
      ['bn', 1, 1],
      ['bp', 2, 2],
    ],
    take: [
      [1, 2, 1, 1],
      [1, 2, 2, 2],
    ],
  },
  'L-038': { pieces: [['wr', 1, 2]], closed: [...column(0), ...column(3)] },
  'L-039': { pieces: [['wr', 1, 3]], border: true, ban: [[1, 3, 1, 1]] },
  'L-040': {
    pieces: [
      ['wn', 2, 2],
      ['br', 2, 0],
    ],
    glow: LIGHT,
    shield: [[2, 2]],
    ban: [[2, 0, 2, 2]],
  },
  'L-041': { pieces: [['wp', 1, 2]], glow: row(1), move: [[1, 2, 1, 1]], win: [1, 1] },
  'L-042': { pieces: [['wk', 1, 2]], border: true, move: [[1, 2, 1, 1]], win: [1, 1] },
  'L-043': {
    pieces: [
      ['wr', 2, 3],
      ['bq', 2, 1],
    ],
    take: [[2, 3, 2, 1]],
    win: [2, 1],
  },
  'L-044': {
    pieces: [
      ['wp', 1, 2],
      ['wn', 1, 0],
    ],
    glow: row(0),
    move: [[1, 2, 1, 0]],
  },
  'L-045': {
    pieces: [
      ['wk', 0, 3],
      ['wr', 3, 3],
    ],
    ban: [[0, 3, 3, 3]],
  },
  'L-046': { pieces: [['wp', 1, 3]], ban: [[1, 3, 1, 1]] },
  'L-047': { pieces: [['wr', 1, 2]], lock: [[1, 2]] },
  'L-048': {
    pieces: [['wq', 0, 3]],
    move: [
      [0, 3, 0, 1],
      [0, 3, 2, 1],
      [0, 3, 2, 3],
    ],
    closed: [
      [0, 0],
      [3, 0],
      [3, 3],
    ],
  },
  'L-049': {
    pieces: [['wk', 1, 2]],
    move: from(1, 2, DIAGONAL),
    closed: [
      [1, 1],
      [2, 2],
      [1, 3],
      [0, 2],
    ],
  },
  'L-050': {
    pieces: [
      ['bk', 2, 1],
      ['wq', 0, 2],
      ['wr', 1, 3],
    ],
    glow: [[2, 1]],
    win: [2, 1],
  },
};

/** What a law mostly does; chooses the timbre of its sound. */
export type LawKind = 'win' | 'defense' | 'attack' | 'limit' | 'move';

export function lawKind(id: string): LawKind {
  const art = LAW_ART[id];
  if (!art) return 'move';
  if (art.win) return 'win';
  if (art.shield) return 'defense';
  if (art.take) return 'attack';
  if (art.ban || art.closed || art.lock) return 'limit';
  return 'move';
}
