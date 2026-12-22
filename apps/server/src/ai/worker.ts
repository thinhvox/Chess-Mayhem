import { parentPort } from 'node:worker_threads';
import type { AiRequest } from './service.js';
import { think } from './think.js';

parentPort!.on('message', ({ id, request }: { id: number; request: AiRequest }) => {
  try {
    parentPort!.postMessage({ id, answer: think(request) });
  } catch (err) {
    parentPort!.postMessage({ id, error: err instanceof Error ? err.message : String(err) });
  }
});
