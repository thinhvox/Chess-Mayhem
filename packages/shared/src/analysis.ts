import type { AnalysisLevel, GameAnalysis } from '@chess/engine';
import { z } from 'zod';

export type AnalysisStatus = 'queued' | 'running' | 'done' | 'failed' | 'cancelled';

/** PLAN-M7 F-11: the latest analysis of one level for a match (players only). */
export interface AnalysisView {
  readonly level: AnalysisLevel;
  readonly status: AnalysisStatus;
  /** Moves analysed so far, while running. */
  readonly progress: { readonly done: number; readonly total: number } | null;
  readonly result: GameAnalysis | null;
  /** Who asked (null for the automatic Basic analysis). */
  readonly requestedBy: string | null;
  readonly createdAt: string;
  readonly finishedAt: string | null;
}

/** Only Advanced and Deep are requested; Basic runs by itself when the match ends. */
export const requestAnalysisBodySchema = z.strictObject({
  level: z.enum(['advanced', 'deep']),
});

export interface AnalysisProgress {
  readonly matchId: string;
  readonly level: AnalysisLevel;
  readonly done: number;
  readonly total: number;
}
