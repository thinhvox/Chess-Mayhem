import { fileURLToPath } from 'node:url';
import { Worker } from 'node:worker_threads';
import type { AnalysisLevel, GameAnalysis, GameCommand, GameOptions } from '@chess/engine';

export interface AnalysisJob {
  readonly options: GameOptions;
  readonly commands: readonly GameCommand[];
  readonly level: AnalysisLevel;
}

export interface RunningAnalysis {
  /** Rejects with `AnalysisCancelled` when cancelled. */
  readonly result: Promise<GameAnalysis>;
  cancel(): void;
}

export class AnalysisCancelled extends Error {}

/** Runs one analysis job; replaced in tests if needed. */
export type AnalysisRunner = (
  job: AnalysisJob,
  progress: (done: number, total: number) => void,
) => RunningAnalysis;

/**
 * Each job runs in its own worker thread (PLAN-M7 F-11), apart from the AI's thread, so neither
 * slows the server's event loop or the computer opponents; cancelling stops the thread at once.
 */
export const workerRunner: AnalysisRunner = (job, progress) => {
  const worker = new Worker(fileURLToPath(new URL('./worker.ts', import.meta.url)), {
    execArgv: ['--import', 'tsx'],
    workerData: job,
  });
  let settled = false;
  let cancel = (): void => undefined;
  const result = new Promise<GameAnalysis>((resolve, reject) => {
    const finish = (fn: () => void) => {
      if (settled) return;
      settled = true;
      fn();
      void worker.terminate();
    };
    cancel = () => finish(() => reject(new AnalysisCancelled()));
    worker.on(
      'message',
      (
        msg:
          | { type: 'progress'; done: number; total: number }
          | { type: 'done'; result: GameAnalysis }
          | { type: 'error'; error: string },
      ) => {
        if (msg.type === 'progress') {
          if (!settled) progress(msg.done, msg.total);
        } else if (msg.type === 'done') finish(() => resolve(msg.result));
        else finish(() => reject(new Error(msg.error)));
      },
    );
    worker.on('error', (err) => finish(() => reject(err)));
    worker.on('exit', (code) =>
      finish(() => reject(new Error(`analysis worker exited (${code})`))),
    );
  });
  return { result, cancel: () => cancel() };
};
