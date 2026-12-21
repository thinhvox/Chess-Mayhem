import type { MoveRecord } from '@chess/engine';
import type { MatchState } from '@chess/shared';

/** What the client holds for one match: the last state, every move, and when it arrived. */
export interface LocalMatch {
  readonly state: MatchState;
  readonly moves: readonly MoveRecord[];
  /** Client clock (performance.now) when `state` arrived; clocks count down from it. */
  readonly receivedAt: number;
}

export type MergeResult =
  | { readonly kind: 'apply'; readonly match: LocalMatch }
  | { readonly kind: 'ignore' }
  /** A state is missing: ask the server for the full state (`match:sync`). */
  | { readonly kind: 'resync' };

/**
 * Applies a `match:state` the way the protocol says (ARCHITECTURE §6, M3.1): a full state
 * (`movesFrom` 0) replaces everything; a partial one must be exactly the next `seq` and its new
 * moves are appended at `movesFrom`.
 */
export function mergeState(
  local: LocalMatch | null,
  incoming: MatchState,
  receivedAt: number,
): MergeResult {
  if (local && local.state.matchId !== incoming.matchId) local = null;
  if (incoming.movesFrom === 0) {
    if (local && incoming.seq < local.state.seq) return { kind: 'ignore' };
    return { kind: 'apply', match: { state: incoming, moves: incoming.game.moves, receivedAt } };
  }
  if (!local) return { kind: 'resync' };
  if (incoming.seq <= local.state.seq) return { kind: 'ignore' };
  if (incoming.seq !== local.state.seq + 1 || incoming.movesFrom > local.moves.length) {
    return { kind: 'resync' };
  }
  return {
    kind: 'apply',
    match: {
      state: incoming,
      moves: [...local.moves.slice(0, incoming.movesFrom), ...incoming.game.moves],
      receivedAt,
    },
  };
}
