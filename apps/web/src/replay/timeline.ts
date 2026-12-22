import type { TFunction as T } from 'i18next';
import type { Color, LawEvent } from '@chess/engine';
import type { ReplayEvent, ReplayView } from '@chess/shared';
import { lawNoticeText } from '../match/notices.js';

export interface TimelineItem {
  /** Moves played when it happened (0 = before the first move). */
  readonly ply: number;
  readonly text: string;
}

/** Playback speeds (moves per second = 1000 / delay). */
export const SPEEDS = [0.5, 1, 2, 4] as const;
export const BASE_DELAY_MS = 1_000;

export const clampPly = (r: ReplayView, ply: number): number =>
  Math.max(0, Math.min(r.moves.length, Math.round(ply)));

export function fenAt(r: ReplayView, ply: number): string {
  return ply === 0 ? r.startFen : r.moves[ply - 1]!.fenAfter;
}

export function lastMoveAt(r: ReplayView, ply: number): string | null {
  return ply === 0 ? null : r.moves[ply - 1]!.uci;
}

/** Laws in force and the announced law at a position, in the shape of the live laws panel. */
export function lawsAt(r: ReplayView, ply: number) {
  const m = ply === 0 ? null : r.moves[ply - 1]!;
  return {
    roundsCompleted: Math.floor(ply / 2),
    active: m?.activeLaws ?? [],
    pending: m?.pendingLaw ?? null,
    vote: null,
  };
}

function lawEventText(e: LawEvent, t: T): string | null {
  const law = (id: string) => t(`laws.${id}.name`);
  const color = (c: Color) => t(`color.${c}`);
  switch (e.type) {
    case 'vote_started':
      return t('web.replay.vote_started', {
        round: e.round,
        options: e.options.map(law).join(', '),
      });
    case 'vote_cast':
      return t(e.random ? 'web.replay.vote_cast_random' : 'web.replay.vote_cast', {
        color: color(e.color),
        law: law(e.lawId),
      });
    case 'vote_resolved':
      return t(e.tieBreak ? 'web.replay.vote_resolved_tie' : 'web.replay.vote_resolved', {
        law: law(e.lawId),
      });
    case 'pool_refreshed':
      return null;
    default: {
      const n = lawNoticeText(e, t);
      return n ? t(n.key, n.params) : null;
    }
  }
}

function eventText(e: ReplayEvent, t: T): string {
  if (e.type === 'cancelled') return t('web.replay.cancelled');
  return t(`web.replay.${e.type}`, { color: t(`color.${e.color}`) });
}

/** Law events (with every vote) and draw / resignation events, in order. */
export function timelineOf(r: ReplayView, t: T): TimelineItem[] {
  const items: TimelineItem[] = [];
  for (const e of r.lawEvents) {
    const text = lawEventText(e, t);
    if (text) items.push({ ply: e.ply, text });
  }
  for (const e of r.events) items.push({ ply: e.ply, text: eventText(e, t) });
  // Stable: law events keep their order, game events come after law events of the same move.
  return items
    .map((item, i) => ({ item, i }))
    .sort((a, b) => a.item.ply - b.item.ply || a.i - b.i)
    .map(({ item }) => item);
}
