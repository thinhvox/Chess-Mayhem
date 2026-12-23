import { Game } from '@chess/engine';

/** One page of the tutorial. The texts are in i18n under `web.tutorial.lessons.<id>`. */
export interface Lesson {
  readonly id: string;
  readonly chapter: 'chess' | 'laws' | 'play';
  /** A position to play in; without one the page is text only. */
  readonly fen?: string;
  /** The special law in force on the board. */
  readonly law?: string;
  /** The move that solves it (UCI). Without one the board is only a picture. */
  readonly move?: string;
  /** Any move that does the job; default: only `move`. */
  accepts?(uci: string, after: Game): boolean;
  /** Laws to choose from, for the page about voting. */
  readonly vote?: readonly string[];
}

const START = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1';

export const LESSONS: readonly Lesson[] = [
  { id: 'goal', chapter: 'chess', fen: START },
  { id: 'pawn', chapter: 'chess', fen: '4k3/pp6/8/8/8/8/4P3/4K3 w - - 0 1', move: 'e2e4' },
  { id: 'rook', chapter: 'chess', fen: '6k1/5ppp/2n5/8/8/8/5PPP/2R3K1 w - - 0 1', move: 'c1c6' },
  { id: 'bishop', chapter: 'chess', fen: '6k1/5pp1/7n/8/8/8/5PPP/2B3K1 w - - 0 1', move: 'c1h6' },
  { id: 'queen', chapter: 'chess', fen: '6k1/5ppp/8/7r/8/8/5PPP/3Q2K1 w - - 0 1', move: 'd1h5' },
  { id: 'knight', chapter: 'chess', fen: START, move: 'g1f3' },
  {
    id: 'check',
    chapter: 'chess',
    fen: '4r1k1/5ppp/8/8/8/8/3P1P2/3QKB2 w - - 0 1',
    move: 'f1e2',
    accepts: () => true, // the engine only allows moves that end the check
  },
  { id: 'castle', chapter: 'chess', fen: '4k3/pp6/8/8/8/8/5PPP/4K2R w K - 0 1', move: 'e1g1' },
  {
    id: 'mate',
    chapter: 'chess',
    fen: '6k1/5ppp/8/8/8/8/5PPP/R5K1 w - - 0 1',
    move: 'a1a8',
    accepts: (_, after) => after.endReason === 'checkmate',
  },
  { id: 'vote', chapter: 'laws', vote: ['L-011', 'L-001', 'L-004', 'L-010'] },
  {
    id: 'law',
    chapter: 'laws',
    fen: '4k3/pp6/8/8/3K4/8/6PP/8 w - - 0 1',
    law: 'L-011',
    move: 'd4d6',
    accepts: (uci) =>
      Math.max(
        Math.abs(uci.charCodeAt(0) - uci.charCodeAt(2)),
        Math.abs(Number(uci[1]) - Number(uci[3])),
      ) === 2 && uci.startsWith('d4'),
  },
  { id: 'duration', chapter: 'laws' },
  { id: 'opponent', chapter: 'play' },
  { id: 'tools', chapter: 'play' },
  { id: 'after', chapter: 'play' },
];

/** The rules on the board are the engine's own, the same as in a real match. */
export function gameOf(lesson: Lesson): Game | null {
  if (!lesson.fen) return null;
  return new Game({
    fen: lesson.fen,
    ...(lesson.law && {
      laws: {
        seed: 1,
        voteEveryRounds: 1_000,
        initialActive: [{ id: lesson.law, remaining: 5 }],
      },
    }),
  });
}

/** Plays `uci` on a fresh board. `null` if it is not legal there. */
export function tryLesson(lesson: Lesson, uci: string): { solved: boolean; game: Game } | null {
  const game = gameOf(lesson);
  if (!game || !game.move(uci, 0).ok) return null;
  const solved = lesson.accepts ? lesson.accepts(uci, game) : uci === lesson.move;
  return { solved, game };
}
