import type { Color, GameAnalysis, MoveAnalysis, MoveLabel } from '@chess/engine';

/** Best first: the order of the summary table. */
export const LABELS: readonly MoveLabel[] = [
  'brilliant',
  'best',
  'excellent',
  'good',
  'inaccuracy',
  'mistake',
  'blunder',
];

/** The usual chess annotation symbols (not text to translate). */
export const SYMBOLS: Readonly<Record<MoveLabel, string>> = {
  brilliant: '!!',
  best: '★',
  excellent: '!',
  good: '✓',
  inaccuracy: '?!',
  mistake: '?',
  blunder: '??',
};

export const isError = (label: MoveLabel): boolean =>
  label === 'inaccuracy' || label === 'mistake' || label === 'blunder';

/** Scores this large mean a forced mate, not material. */
const MATE_FROM = 20_000;

/** Evaluation after each half-move, in centipawns, positive = White is better. Index = ply. */
export function whiteScores(analysis: GameAnalysis, total: number): Array<number | null> {
  const out: Array<number | null> = Array.from({ length: total + 1 }, () => null);
  for (const m of analysis.moves) {
    out[m.ply] = m.color === 'w' ? m.playedScore : -m.playedScore;
    // The start position: what the best first move was worth.
    if (m.ply === 1) out[0] = m.bestScore;
  }
  return out;
}

/** White's share of the evaluation bar, 0–100. About 60 for one pawn up, 82 for four. */
export const whiteShare = (cp: number): number => 100 / (1 + Math.exp(-cp / 260));

/** "+1.3", "−0.4", or "M" for a forced mate. */
export function scoreText(cp: number): string {
  const sign = cp > 0 ? '+' : cp < 0 ? '−' : '';
  if (Math.abs(cp) >= MATE_FROM) return `${sign}M`;
  return `${sign}${(Math.abs(cp) / 100).toFixed(1)}`;
}

export function countLabels(
  moves: readonly MoveAnalysis[],
): Record<Color, Record<MoveLabel, number>> {
  const none = () => Object.fromEntries(LABELS.map((l) => [l, 0])) as Record<MoveLabel, number>;
  const out = { w: none(), b: none() };
  for (const m of moves) out[m.color][m.label]++;
  return out;
}

/** The nearest error before (-1) or after (1) this ply, or null. */
export function nextError(
  moves: readonly MoveAnalysis[],
  ply: number,
  direction: 1 | -1,
): number | null {
  const plies = moves.filter((m) => isError(m.label)).map((m) => m.ply);
  return direction === 1
    ? (plies.find((p) => p > ply) ?? null)
    : (plies.filter((p) => p < ply).at(-1) ?? null);
}
