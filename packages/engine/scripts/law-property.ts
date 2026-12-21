/**
 * Large property test: N random matches with special laws (default 10 000), split over worker
 * threads. Run from packages/engine:
 *   node --import tsx scripts/law-property.ts [count] [firstSeed] [votes|combo]
 * "votes" (default): laws come only from real votes. "combo": 1–4 random laws active from the start.
 * Prints a JSON summary; exit code 1 if any invariant was violated or a replay differed.
 */
import { availableParallelism } from 'node:os';
import { fileURLToPath } from 'node:url';
import { Worker, isMainThread, parentPort, workerData } from 'node:worker_threads';
import { playRandomMatch, replayDiffers } from './random-match.js';

interface Chunk {
  first: number;
  count: number;
  combo: boolean;
}
interface Partial {
  games: number;
  plies: number;
  maxRounds: number;
  results: Record<string, number>;
  reasons: Record<string, number>;
  activations: Record<string, number>;
  maxSimultaneous: number;
  replays: number;
  failures: string[];
}

function runChunk({ first, count, combo }: Chunk): Partial {
  const p: Partial = {
    games: 0,
    plies: 0,
    maxRounds: 0,
    results: {},
    reasons: {},
    activations: {},
    maxSimultaneous: 0,
    replays: 0,
    failures: [],
  };
  for (let seed = first; seed < first + count; seed++) {
    const r = playRandomMatch(seed, combo);
    p.games++;
    p.plies += r.plies;
    p.maxRounds = Math.max(p.maxRounds, r.rounds);
    p.results[r.result ?? 'none'] = (p.results[r.result ?? 'none'] ?? 0) + 1;
    p.reasons[r.endReason ?? 'none'] = (p.reasons[r.endReason ?? 'none'] ?? 0) + 1;
    for (const id of r.activations) p.activations[id] = (p.activations[id] ?? 0) + 1;
    p.maxSimultaneous = Math.max(p.maxSimultaneous, r.maxSimultaneous);
    for (const v of r.violations) p.failures.push(`seed ${seed}: ${v}`);
    if (seed % 10 === 0) {
      p.replays++;
      const diff = replayDiffers(r);
      if (diff) p.failures.push(`seed ${seed}: replay differs (${diff})`);
    }
  }
  return p;
}

function merge(parts: Partial[]): Partial {
  const add = (a: Record<string, number>, b: Record<string, number>) => {
    for (const [k, v] of Object.entries(b)) a[k] = (a[k] ?? 0) + v;
  };
  const out = runChunk({ first: 0, count: 0, combo: false });
  for (const p of parts) {
    out.games += p.games;
    out.plies += p.plies;
    out.maxRounds = Math.max(out.maxRounds, p.maxRounds);
    add(out.results, p.results);
    add(out.reasons, p.reasons);
    add(out.activations, p.activations);
    out.maxSimultaneous = Math.max(out.maxSimultaneous, p.maxSimultaneous);
    out.replays += p.replays;
    out.failures.push(...p.failures);
  }
  return out;
}

if (isMainThread) {
  const total = Number(process.argv[2] ?? 10_000);
  const first = Number(process.argv[3] ?? 1);
  const combo = process.argv[4] === 'combo';
  const workers = Math.max(1, Math.min(availableParallelism() - 1, 8));
  const size = Math.ceil(total / workers);
  const started = Date.now();
  const chunks: Chunk[] = [];
  for (let i = 0; i < workers; i++) {
    const count = Math.min(size, total - i * size);
    if (count > 0) chunks.push({ first: first + i * size, count, combo });
  }
  const parts = await Promise.all(
    chunks.map(
      (chunk) =>
        new Promise<Partial>((resolve, reject) => {
          const w = new Worker(fileURLToPath(import.meta.url), {
            workerData: chunk,
            execArgv: ['--import', 'tsx'],
          });
          w.once('message', resolve);
          w.once('error', reject);
        }),
    ),
  );
  const summary = merge(parts);
  const seconds = Math.round((Date.now() - started) / 1000);
  console.log(
    JSON.stringify(
      {
        mode: combo ? 'combo' : 'votes',
        ...summary,
        failures: summary.failures.slice(0, 20),
        failureCount: summary.failures.length,
        seconds,
        workers: chunks.length,
      },
      null,
      2,
    ),
  );
  process.exit(summary.failures.length > 0 ? 1 : 0);
} else {
  parentPort!.postMessage(runChunk(workerData as Chunk));
}
