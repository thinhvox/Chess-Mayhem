import type { GameSnapshot } from '@chess/engine';
import type { OpponentView } from './profile.js';
import type { TimeControlInput } from './rest.js';

/** PLAN-M7 F-10: who may watch a match. */
export const MATCH_PRIVACY = ['public', 'friends', 'private'] as const;
export type MatchPrivacy = (typeof MATCH_PRIVACY)[number];

/** A viewer counts as watching while they asked for the view within this time. */
export const SPECTATOR_TTL_MS = 15_000;
/** How often the web client asks for the delayed view. */
export const SPECTATE_POLL_MS = 2_000;

/** A match in progress I may watch. */
export interface LiveMatchView {
  readonly id: string;
  readonly mode: 'friend' | 'random' | 'ai';
  readonly white: OpponentView;
  readonly black: OpponentView;
  readonly timeControl: TimeControlInput;
  readonly laws: boolean;
  readonly privacy: MatchPrivacy;
  readonly createdAt: string;
  readonly viewers: number;
}

/**
 * The match as it was `delaySec` seconds ago, rebuilt from its event log: moves, votes and laws
 * are all equally late. Individual votes and legal moves are not shown to viewers.
 */
export interface SpectateView {
  readonly id: string;
  readonly mode: 'friend' | 'random' | 'ai';
  readonly white: OpponentView;
  readonly black: OpponentView;
  readonly timeControl: TimeControlInput;
  readonly delaySec: number;
  /** Server clock when the view was made; clocks count down from it while running. */
  readonly serverNow: number;
  readonly status: 'active' | 'finished' | 'cancelled';
  readonly viewers: number;
  readonly game: GameSnapshot;
}
