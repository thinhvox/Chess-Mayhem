import type { Color } from '@chess/engine';
import type { GameSound } from '../sound.js';
import type { LocalMatch } from './merge.js';

export interface Cue {
  readonly sound?: GameSound;
  /** Play the tune of this law. */
  readonly law?: string;
}

/** What a new state sounds like. Nothing for the first state (joining, reloading, rejoining). */
export function cuesFor(before: LocalMatch | null, after: LocalMatch, me: Color | null): Cue[] {
  if (!before) return [];
  const { state } = after;
  if (before.state.status === 'active' && state.status !== 'active') {
    const result = state.game.result;
    if (state.status === 'cancelled' || result === '1/2-1/2' || !me) return [{ sound: 'draw' }];
    return [{ sound: result === (me === 'w' ? '1-0' : '0-1') ? 'win' : 'lose' }];
  }
  const cues: Cue[] = [];
  const move = after.moves.length > before.moves.length ? after.moves.at(-1) : undefined;
  if (move) {
    cues.push({
      sound: state.game.checkedSquare ? 'check' : move.san.includes('x') ? 'capture' : 'move',
    });
  }
  for (const notice of state.notices) {
    if (notice.type !== 'law') continue;
    const e = notice.event;
    if (e.type === 'vote_started') cues.push({ sound: 'vote' });
    else if (e.type === 'vote_cast' && !e.random) cues.push({ sound: 'voteCast' });
    else if (e.type === 'law_announced' || e.type === 'law_activated') cues.push({ law: e.lawId });
    else if (e.type === 'law_expired') cues.push({ sound: 'lawExpired' });
  }
  return cues;
}
