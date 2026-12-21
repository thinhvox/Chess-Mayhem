/**
 * Plays one random match with special laws and real votes, checking the invariants after every
 * move and every vote (ARCHITECTURE §5 property test). Shared by the Vitest test and the large
 * batch script (law-property.ts).
 */
import {
  Game,
  LAW_CATALOG,
  createRng,
  generateLegalMoves,
  getLaw,
  invariantViolations,
  moveToUci,
} from '../src/index.js';

export type Action =
  | { readonly kind: 'move'; readonly uci: string; readonly at: number }
  | {
      readonly kind: 'vote';
      readonly color: 'w' | 'b';
      readonly lawId: string;
      readonly at: number;
    }
  | { readonly kind: 'tick'; readonly at: number };

export interface MatchReport {
  readonly seed: number;
  /** Laws active from the start ("combo" mode), in activation order. */
  readonly initialActive: ReadonlyArray<{ readonly id: string; readonly remaining: number }>;
  readonly plies: number;
  readonly rounds: number;
  readonly result: string | null;
  readonly endReason: string | null;
  readonly activations: readonly string[];
  readonly maxSimultaneous: number;
  readonly violations: readonly string[];
  readonly actions: readonly Action[];
  readonly finalFen: string;
  readonly eventsJson: string;
}

const MAX_ROUNDS = 300;

function apply(g: Game, a: Action): void {
  const r =
    a.kind === 'move'
      ? g.move(a.uci, a.at)
      : a.kind === 'vote'
        ? g.vote(a.color, a.lawId, a.at)
        : null;
  if (a.kind === 'tick') g.checkTime(a.at);
  else if (r && !r.ok) throw new Error(`${a.kind} rejected: ${r.error}`);
}

function check(g: Game, where: string, out: string[], initial: ReadonlyMap<string, number>): void {
  for (const v of invariantViolations(g.position(), g.rules)) out.push(`${where}: ${v}`);
  const active = g.activeLaws;
  if (active.length > 4) out.push(`${where}: ${active.length} active laws`);
  for (const a of active) {
    const law = getLaw(a.id)!;
    const limit = Math.max(law.duration, initial.get(a.id) ?? 0);
    if (a.remaining < 1 || a.remaining > limit)
      out.push(`${where}: ${a.id} remaining ${a.remaining}`);
    for (const b of active) {
      if (law.conflictsWith.includes(b.id)) out.push(`${where}: conflict ${a.id} + ${b.id}`);
    }
  }
  if (!g.isOver && !g.currentVote && generateLegalMoves(g.position(), g.rules).length === 0) {
    out.push(`${where}: no legal move but the game is not over`);
  }
}

/**
 * Combo mode: 1–4 random non-conflicting laws are active from the first move for 20–120 rounds,
 * so every combination of up to 4 laws gets played (votes alone rarely stack more than 2).
 */
function randomCombo(rng: ReturnType<typeof createRng>): Array<{ id: string; remaining: number }> {
  const size = 1 + rng.int(4);
  const chosen: Array<{ id: string; remaining: number }> = [];
  const pool = [...LAW_CATALOG];
  while (chosen.length < size && pool.length > 0) {
    const law = pool.splice(rng.int(pool.length), 1)[0]!;
    if (chosen.some((c) => law.conflictsWith.includes(c.id))) continue;
    chosen.push({ id: law.id, remaining: 20 + rng.int(101) });
  }
  return chosen;
}

export function playRandomMatch(seed: number, combo = false): MatchReport {
  const rng = createRng(seed ^ 0x5bd1e995);
  const initialActive = combo ? randomCombo(rng) : [];
  const g = new Game({ laws: { seed, maxRounds: MAX_ROUNDS, initialActive } });
  const initialMap = new Map(initialActive.map((a) => [a.id, a.remaining]));
  const actions: Action[] = [];
  const violations: string[] = [];
  const activations: string[] = [];
  let maxSimultaneous = 0;
  let now = 0;
  const run = (a: Action): void => {
    actions.push(a);
    apply(g, a);
  };

  for (let guard = 0; !g.isOver && guard < 4 * MAX_ROUNDS; guard++) {
    now += 1_000;
    const vote = g.currentVote;
    if (vote) {
      // Each player votes with probability 0.8; otherwise the deadline assigns a random vote.
      for (const color of ['w', 'b'] as const) {
        if (rng.next() < 0.8)
          run({ kind: 'vote', color, lawId: vote.options[rng.int(vote.options.length)]!, at: now });
      }
      if (g.currentVote) run({ kind: 'tick', at: vote.deadline });
      check(g, `after vote (round ${g.roundsCompleted})`, violations, initialMap);
      continue;
    }
    const legal = generateLegalMoves(g.position(), g.rules);
    run({ kind: 'move', uci: moveToUci(legal[rng.int(legal.length)]!), at: now });
    check(g, `ply ${g.history.length}`, violations, initialMap);
    maxSimultaneous = Math.max(maxSimultaneous, g.activeLaws.length);
  }
  for (const e of g.lawEvents) if (e.type === 'law_activated') activations.push(e.lawId);
  if (!g.isOver) violations.push('the game did not end');
  if (g.roundsCompleted > MAX_ROUNDS) violations.push(`${g.roundsCompleted} rounds`);

  return {
    seed,
    initialActive,
    plies: g.history.length,
    rounds: g.roundsCompleted,
    result: g.result,
    endReason: g.endReason,
    activations,
    maxSimultaneous,
    violations,
    actions,
    finalFen: g.fen,
    eventsJson: JSON.stringify(g.lawEvents),
  };
}

/** Replays recorded actions with the same seed; returns a difference description or null. */
export function replayDiffers(report: MatchReport): string | null {
  const g = new Game({
    laws: { seed: report.seed, maxRounds: MAX_ROUNDS, initialActive: report.initialActive },
  });
  for (const a of report.actions) apply(g, a);
  if (g.fen !== report.finalFen) return 'final position';
  if (g.result !== report.result || g.endReason !== report.endReason) return 'result';
  if (JSON.stringify(g.lawEvents) !== report.eventsJson) return 'law events';
  return null;
}
