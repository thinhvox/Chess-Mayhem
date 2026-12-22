import type { TFunction as T } from 'i18next';
import type { Color, LawEvent } from '@chess/engine';
import type { MatchNotice, MatchState } from '@chess/shared';
import { playerName } from './names.js';

export interface NoticeText {
  readonly key: string;
  readonly params: Record<string, string | number>;
}

/**
 * The message for a notice, or null for notices with nothing to say (a vote cast by a player is
 * already visible in the vote panel). Names of laws and colours are translated here.
 */
export function noticeText(notice: MatchNotice, state: MatchState, t: T): NoticeText | null {
  const name = (c: Color) => playerName(state.players[c], t);
  switch (notice.type) {
    case 'draw_declined':
      return { key: 'web.notice.draw_declined', params: {} };
    case 'presence':
      return {
        key: notice.connected ? 'web.notice.back' : 'web.notice.left',
        params: { name: name(notice.color) },
      };
    case 'recovered':
      return null; // shown permanently from state.lastOutage
    case 'law':
      return lawNoticeText(notice.event, t);
  }
}

/** The message for a special-law event (null when there is nothing to say). */
export function lawNoticeText(e: LawEvent, t: T): NoticeText | null {
  const law = (id: string) => t(`laws.${id}.name`);
  const color = (c: Color) => t(`color.${c}`);

  switch (e.type) {
    case 'vote_started':
      return { key: 'web.notice.vote_started', params: {} };
    case 'vote_cast':
      return e.random
        ? {
            key: 'web.notice.vote_random',
            params: { color: color(e.color), law: law(e.lawId) },
          }
        : null;
    case 'law_announced':
      // D-021 B: a law with side 'w' takes effect after White's move in the round after.
      return e.side === 'w'
        ? {
            key: 'web.notice.law_announced_white',
            params: { law: law(e.lawId), round: e.activatesAfterRound + 1 },
          }
        : {
            key: 'web.notice.law_announced',
            params: { law: law(e.lawId), round: e.activatesAfterRound },
          };
    case 'law_activated':
      return {
        key: 'web.notice.law_activated',
        params: { law: law(e.lawId), rounds: e.remaining },
      };
    case 'law_expired':
      return { key: 'web.notice.law_expired', params: { law: law(e.lawId) } };
    case 'law_cancelled':
      return { key: 'web.notice.law_cancelled', params: { law: law(e.lawId) } };
    case 'vote_skipped':
      return { key: 'web.notice.vote_skipped', params: {} };
    default:
      return null;
  }
}
