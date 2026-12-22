import { parentPort, workerData } from 'node:worker_threads';
import { analyzeGame } from '@chess/engine';
import type { AnalysisJob } from './runner.js';

// One analysis per worker thread (PLAN-M7 F-11); cancelling terminates the thread.
const job = workerData as AnalysisJob;
try {
  const result = analyzeGame(job.options, job.commands, job.level, (done, total) =>
    parentPort!.postMessage({ type: 'progress', done, total }),
  );
  parentPort!.postMessage({ type: 'done', result });
} catch (err) {
  parentPort!.postMessage({
    type: 'error',
    error: err instanceof Error ? err.message : String(err),
  });
}
