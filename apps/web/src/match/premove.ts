/** A move entered during the opponent's turn. Lives only in this browser until it is played. */
export interface Premove {
  readonly from: string;
  readonly to: string;
}

/**
 * The move to send when our turn comes, or null if the premove is not legal in the new position.
 * A pawn becomes a queen when it may; under L-044 (knights only) it takes what the law allows.
 */
export function resolvePremove(premove: Premove, legalMoves: readonly string[]): string | null {
  const options = legalMoves.filter((m) => m.slice(0, 4) === premove.from + premove.to);
  return options.find((m) => m[4] === 'q') ?? options[0] ?? null;
}
