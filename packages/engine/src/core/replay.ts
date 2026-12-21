import type { Color } from './clock.js';
import type { ActionResult, Game, GameOptions } from './game.js';
import { Game as GameClass } from './game.js';

/**
 * An accepted input to a game, with the server time used to decide it. The server stores these
 * in its event log; replaying them with the same options (seed, engine version) rebuilds the
 * game exactly (PLAN-M3 P-02). `tick` records a moment when time alone changed the game
 * (flag fall, first-move limit, vote deadline).
 */
export type GameCommand =
  | { readonly type: 'move'; readonly uci: string; readonly at: number }
  | { readonly type: 'vote'; readonly color: Color; readonly lawId: string; readonly at: number }
  | { readonly type: 'resign'; readonly color: Color; readonly at: number }
  | { readonly type: 'draw_offer'; readonly color: Color; readonly at: number }
  | { readonly type: 'draw_accept'; readonly color: Color; readonly at: number }
  | { readonly type: 'draw_decline'; readonly color: Color; readonly at: number }
  | { readonly type: 'tick'; readonly at: number };

/** Applies one command. `tick` always succeeds (it may or may not change anything). */
export function applyCommand(game: Game, cmd: GameCommand): ActionResult<unknown> {
  switch (cmd.type) {
    case 'move':
      return game.move(cmd.uci, cmd.at);
    case 'vote':
      return game.vote(cmd.color, cmd.lawId, cmd.at);
    case 'resign':
      return game.resign(cmd.color, cmd.at);
    case 'draw_offer':
      return game.offerDraw(cmd.color, cmd.at);
    case 'draw_accept':
      return game.acceptDraw(cmd.color, cmd.at);
    case 'draw_decline':
      return game.declineDraw(cmd.color, cmd.at);
    case 'tick':
      game.checkTime(cmd.at);
      return { ok: true, value: undefined };
  }
}

/**
 * Rebuilds a game from its options and accepted commands. Throws if a command is rejected:
 * the log does not belong to these options (or was tampered with), which must never be
 * silently ignored.
 */
export function replayGame(options: GameOptions, commands: readonly GameCommand[]): Game {
  const game = new GameClass(options);
  commands.forEach((cmd, i) => {
    const r = applyCommand(game, cmd);
    if (!r.ok) throw new Error(`Replay rejected command #${i} (${cmd.type}): ${r.error}`);
  });
  return game;
}
