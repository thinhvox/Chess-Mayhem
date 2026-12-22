/**
 * AI-vs-AI balance measurement (D-019, PLAN-M4 M4.2): the same AI level plays both sides, with
 * special laws (real votes, both AIs voting strategically) and without, over worker threads.
 * Run from packages/engine:
 *   node --import tsx scripts/ai-match.ts [gamesPerMode] [level] [firstSeed] [both|laws|plain]
 *     [catalog: all|legacy] [balance: off|c|cb]
 * `legacy` = the ten M2 laws; `c` = the D-021 C filter; `cb` = C plus B, the alternating first
 * mover (default: all laws with C and B, as new matches on the server).
 * Prints a JSON summary per mode. Reproducible: node limits only, no time limit.
 */
import { availableParallelism } from 'node:os';
import { fileURLToPath } from 'node:url';
import { Worker, isMainThread, parentPort, workerData } from 'node:worker_threads';
import {
  Game,
  LEGACY_LAW_IDS,
  chooseMove,
  chooseVote,
  type AiLevel,
  type LawOptions,
} from '../src/index.js';

const MAX_PLIES = 300;

interface Job {
  readonly seeds: number[];
  readonly laws: boolean;
  readonly level: AiLevel;
  readonly lawSettings: Omit<LawOptions, 'seed'>;
}
interface Outcome {
  readonly result: string;
  readonly reason: string;
  readonly plies: number;
  readonly lawsActivated: string[];
  readonly lawWins: number;
}

function playOne(
  seed: number,
  laws: boolean,
  level: AiLevel,
  lawSettings: Omit<LawOptions, 'seed'>,
): Outcome {
  const g = new Game(laws ? { now: 0, laws: { ...lawSettings, seed } } : {});
  let t = 0;
  let plies = 0;
  while (!g.isOver && plies < MAX_PLIES) {
    t += 1_000;
    const vote = g.currentVote;
    if (vote) {
      for (const c of ['w', 'b'] as const) {
        if (!vote.votes[c]) g.vote(c, chooseVote(g, c, level, { seed: seed * 7919 + plies }), t);
      }
      continue;
    }
    const m = chooseMove(g, level, { seed: seed * 104_729 + plies });
    const r = g.move(m.uci, t);
    if (!r.ok) throw new Error(`seed ${seed}: AI played an illegal move ${m.uci}`);
    plies++;
  }
  return {
    result: g.result ?? 'unfinished',
    reason: g.endReason ?? `max_${MAX_PLIES}_plies`,
    plies,
    lawsActivated: g.lawEvents.flatMap((e) => (e.type === 'law_activated' ? [e.lawId] : [])),
    lawWins: ['king_of_the_hill', 'deep_pawn', 'royal_march', 'queen_hunt', 'bare_king'].includes(
      g.endReason ?? '',
    )
      ? 1
      : 0,
  };
}

function summarize(outcomes: Outcome[]) {
  const count = (pred: (o: Outcome) => boolean) => outcomes.filter(pred).length;
  const n = outcomes.length;
  const white = count((o) => o.result === '1-0');
  const black = count((o) => o.result === '0-1');
  const draws = n - white - black;
  const score = (white + draws / 2) / n;
  const reasons: Record<string, number> = {};
  const laws: Record<string, number> = {};
  for (const o of outcomes) {
    reasons[o.reason] = (reasons[o.reason] ?? 0) + 1;
    for (const id of o.lawsActivated) laws[id] = (laws[id] ?? 0) + 1;
  }
  return {
    games: n,
    whiteWins: white,
    blackWins: black,
    drawsOrUnfinished: draws,
    whiteScorePct: +(score * 100).toFixed(1),
    // 95% interval of White's score (normal approximation).
    whiteScoreCi95: +(1.96 * Math.sqrt((score * (1 - score)) / n) * 100).toFixed(1),
    avgPlies: Math.round(outcomes.reduce((s, o) => s + o.plies, 0) / n),
    reasons,
    lawsActivated: laws,
  };
}

if (isMainThread) {
  const games = Number(process.argv[2] ?? 200);
  const level = (process.argv[3] ?? 'medium') as AiLevel;
  const first = Number(process.argv[4] ?? 1);
  const mode = process.argv[5] ?? 'both';
  const lawSettings: Omit<LawOptions, 'seed'> = {
    ...(process.argv[6] === 'legacy' && { catalogIds: LEGACY_LAW_IDS }),
    balanceFilter: (process.argv[7] ?? 'cb').startsWith('c'),
    alternateFirstMover: (process.argv[7] ?? 'cb') === 'cb',
  };
  const workers = Math.max(1, availableParallelism() - 1);
  const run = async (laws: boolean) => {
    const seeds = Array.from({ length: games }, (_, i) => first + i);
    const chunks: number[][] = Array.from({ length: workers }, () => []);
    seeds.forEach((s, i) => chunks[i % workers]!.push(s));
    const parts = await Promise.all(
      chunks
        .filter((c) => c.length > 0)
        .map(
          (c) =>
            new Promise<Outcome[]>((resolve, reject) => {
              const w = new Worker(fileURLToPath(import.meta.url), {
                workerData: { seeds: c, laws, level, lawSettings } satisfies Job,
                execArgv: ['--import', 'tsx'],
              });
              w.once('message', resolve);
              w.once('error', reject);
            }),
        ),
    );
    return parts.flat();
  };
  const started = performance.now();
  const withLaws = mode === 'plain' ? [] : await run(true);
  const plain = mode === 'laws' ? [] : await run(false);
  console.log(
    JSON.stringify(
      {
        level,
        firstSeed: first,
        lawSettings,
        ...(withLaws.length > 0 && { withLaws: summarize(withLaws) }),
        ...(plain.length > 0 && { withoutLaws: summarize(plain) }),
        seconds: Math.round((performance.now() - started) / 1000),
      },
      null,
      2,
    ),
  );
} else {
  const job = workerData as Job;
  parentPort!.postMessage(job.seeds.map((s) => playOne(s, job.laws, job.level, job.lawSettings)));
}
