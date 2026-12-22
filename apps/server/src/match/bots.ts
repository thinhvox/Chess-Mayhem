import type { AiLevel } from '@chess/engine';

/** Fixed ids of the computer opponents created by migration 0002 (PLAN-M4 A-04). */
export const BOT_IDS: Readonly<Record<AiLevel, string>> = {
  easy: '00000000-0000-4000-8000-0000000000e1',
  medium: '00000000-0000-4000-8000-0000000000e2',
  hard: '00000000-0000-4000-8000-0000000000e3',
};
