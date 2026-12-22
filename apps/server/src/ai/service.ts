import type { AiLevel, Color, GameCommand, GameOptions } from '@chess/engine';
import { fileURLToPath } from 'node:url';
import { Worker } from 'node:worker_threads';

/** What the computer must decide (PLAN-M4): its move, its vote, or its answer to a draw offer. */
export interface AiRequest {
  readonly kind: 'move' | 'vote' | 'draw';
  readonly level: AiLevel;
  readonly color: Color;
  readonly seed: number;
  readonly thinkMs: number;
  /** The game, rebuilt in the worker by replaying the match's commands. */
  readonly options: GameOptions;
  readonly commands: readonly GameCommand[];
}

export type AiAnswer =
  | { readonly kind: 'move'; readonly uci: string }
  | { readonly kind: 'vote'; readonly lawId: string }
  | { readonly kind: 'draw'; readonly accept: boolean };

export interface AiService {
  think(request: AiRequest): Promise<AiAnswer>;
  close(): Promise<void>;
}

/**
 * Runs the AI in one worker thread (PLAN-M4 A-03), so a long search never blocks the server's
 * event loop. Requests are answered in order.
 */
export function createWorkerAi(): AiService {
  let worker: Worker | null = null;
  let closed = false;
  let nextId = 1;
  const pending = new Map<number, { resolve(a: AiAnswer): void; reject(e: Error): void }>();
  const failAll = (err: Error) => {
    for (const p of pending.values()) p.reject(err);
    pending.clear();
    worker = null;
  };
  const start = (): Worker => {
    const w = new Worker(fileURLToPath(new URL('./worker.ts', import.meta.url)), {
      execArgv: ['--import', 'tsx'],
    });
    w.on('message', (msg: { id: number; answer?: AiAnswer; error?: string }) => {
      const p = pending.get(msg.id);
      if (!p) return;
      pending.delete(msg.id);
      if (msg.answer) p.resolve(msg.answer);
      else p.reject(new Error(msg.error ?? 'AI worker failed'));
    });
    w.on('error', (err) => failAll(err));
    w.on('exit', (code) => failAll(new Error(`AI worker exited (${code})`)));
    w.unref();
    return w;
  };
  return {
    think(request) {
      if (closed) return Promise.reject(new Error('AI service closed'));
      worker ??= start();
      const id = nextId++;
      const w = worker;
      return new Promise<AiAnswer>((resolve, reject) => {
        pending.set(id, { resolve, reject });
        w.postMessage({ id, request });
      });
    },
    async close() {
      closed = true;
      const w = worker;
      worker = null;
      failAll(new Error('AI service closed'));
      if (w) await w.terminate();
    },
  };
}
