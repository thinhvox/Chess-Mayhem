import type { Color } from './clock.js';
import type { ActiveLaw, EndReason, Game, GameResult, MoveRecord } from './game.js';

/**
 * Everything a player's screen needs, as plain JSON. Never contains the RNG seed (D-014).
 * Clock values are the remaining times at `now`; the client counts down from them.
 */
export interface GameSnapshot {
  readonly fen: string;
  readonly turn: Color;
  readonly status: 'active' | 'voting' | 'over';
  readonly result: GameResult | null;
  readonly endReason: EndReason | null;
  readonly checkedSquare: string | null;
  readonly moves: readonly MoveRecord[];
  readonly legalMoves: readonly string[];
  readonly drawOffer: Color | null;
  readonly clock: {
    readonly w: number;
    readonly b: number;
    readonly running: Color | null;
    readonly firstMoveDeadline: number | null;
  } | null;
  readonly nextDeadline: number | null;
  readonly laws: {
    readonly roundsCompleted: number;
    readonly active: readonly ActiveLaw[];
    readonly pending: {
      readonly id: string;
      readonly activatesAfterRound: number;
      readonly side?: 'w';
    } | null;
    readonly vote: {
      readonly round: number;
      readonly options: readonly string[];
      readonly deadline: number;
      readonly votes: Readonly<Partial<Record<Color, string>>>;
    } | null;
  } | null;
}

export function gameSnapshot(game: Game, now: number): GameSnapshot {
  const vote = game.currentVote;
  return {
    fen: game.fen,
    turn: game.turn,
    status: game.isOver ? 'over' : vote ? 'voting' : 'active',
    result: game.result,
    endReason: game.endReason,
    checkedSquare: game.checkedKingSquare(),
    moves: game.history,
    legalMoves: game.legalUci(),
    drawOffer: game.drawOffer,
    clock: game.clock
      ? {
          w: game.remainingMs('w', now)!,
          b: game.remainingMs('b', now)!,
          running: game.clock.running,
          firstMoveDeadline: game.firstMoveDeadline(),
        }
      : null,
    nextDeadline: game.nextDeadline(),
    laws: game.lawsEnabled
      ? {
          roundsCompleted: game.roundsCompleted,
          active: game.activeLaws,
          pending: game.pendingLaw,
          vote: vote
            ? {
                round: vote.round,
                options: vote.options,
                deadline: vote.deadline,
                votes: vote.votes,
              }
            : null,
        }
      : null,
  };
}
