import type { Color } from '../core/clock.js';
import type { Rng } from '../rng.js';

/** A special-law vote in progress (SPEC §12). Votes are public. */
export interface VoteState {
  /** Complete round after which the vote takes place. */
  readonly round: number;
  readonly options: readonly string[];
  /** Server time after which missing votes are filled at random. */
  readonly deadline: number;
  readonly votes: Readonly<Partial<Record<Color, string>>>;
}

export type VoteError = 'VOTE_INVALID_OPTION' | 'VOTE_ALREADY_CAST';

/** Records one vote. A vote is final (Q-15): a second vote by the same player is rejected. */
export function castVote(state: VoteState, color: Color, lawId: string): VoteState | VoteError {
  if (!state.options.includes(lawId)) return 'VOTE_INVALID_OPTION';
  if (state.votes[color] !== undefined) return 'VOTE_ALREADY_CAST';
  return { ...state, votes: { ...state.votes, [color]: lawId } };
}

export const voteComplete = (state: VoteState): boolean =>
  state.votes.w !== undefined && state.votes.b !== undefined;

export interface VoteOutcome {
  readonly winner: string;
  readonly votes: Readonly<Record<Color, string>>;
  /** Players whose vote was assigned at random because they did not vote in time. */
  readonly randomFor: readonly Color[];
  /** True if the winner was drawn at random among tied options. */
  readonly tieBreak: boolean;
}

/**
 * Resolves a vote: missing votes become a random option (White first, then Black, so replays
 * consume the RNG identically); most votes wins; a tie is broken at random.
 */
export function resolveVote(state: VoteState, rng: Rng): VoteOutcome {
  const randomFor: Color[] = [];
  const pick = (c: Color): string => {
    const v = state.votes[c];
    if (v !== undefined) return v;
    randomFor.push(c);
    return state.options[rng.int(state.options.length)]!;
  };
  const votes = { w: pick('w'), b: pick('b') };
  const tally = state.options.map((id) => (votes.w === id ? 1 : 0) + (votes.b === id ? 1 : 0));
  const best = Math.max(...tally);
  const top = state.options.filter((_, i) => tally[i] === best);
  const tieBreak = top.length > 1;
  const winner = tieBreak ? top[rng.int(top.length)]! : top[0]!;
  return { winner, votes, randomFor, tieBreak };
}
