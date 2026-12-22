import type { TFunction as T } from 'i18next';
import type { PlayerView } from '@chess/shared';

/** A player's display name: computer opponents are named in the user's language (PLAN-M4). */
export function playerName(player: Pick<PlayerView, 'username' | 'bot'>, t: T): string {
  return player.bot ? t(`web.bot.${player.bot}`) : player.username;
}
