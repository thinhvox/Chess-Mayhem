/**
 * Property test (ARCHITECTURE §5): random matches with special laws must never break the board
 * invariants, must always end, and must replay identically from their seed.
 * The suite runs 500 matches per mode in worker threads outside Vitest (Vitest makes the engine
 * ~10x slower). The full 10 000-match runs: `npm run test:property`.
 */
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { LAW_CATALOG } from '../src/index.js';
import { playRandomMatch, replayDiffers } from '../scripts/random-match.js';

interface Summary {
  games: number;
  failureCount: number;
  failures: string[];
  maxSimultaneous: number;
  replays: number;
  activations: Record<string, number>;
}

function batch(count: number, first: number, mode: 'votes' | 'combo'): Summary {
  const script = fileURLToPath(new URL('../scripts/law-property.ts', import.meta.url));
  let out: string;
  try {
    out = execFileSync(
      process.execPath,
      ['--import', 'tsx', script, String(count), String(first), mode],
      { cwd: fileURLToPath(new URL('..', import.meta.url)), encoding: 'utf8' },
    );
  } catch (e) {
    out = (e as { stdout?: string }).stdout ?? '';
  }
  return JSON.parse(out) as Summary;
}

describe('special-law property test', () => {
  it('one match in-process: invariants hold, it ends, and it replays identically', () => {
    const report = playRandomMatch(7, true);
    expect(report.violations).toEqual([]);
    expect(report.result).not.toBeNull();
    expect(replayDiffers(report)).toBeNull();
  });

  it('500 matches with laws from real votes', { timeout: 300_000 }, () => {
    const s = batch(500, 1, 'votes');
    expect(s.failures).toEqual([]);
    expect(s.games).toBe(500);
    expect(s.replays).toBe(50);
    expect(Object.keys(s.activations).sort()).toHaveLength(LAW_CATALOG.length); // every law was played
  });

  it('500 matches with 1–4 laws combined from the start', { timeout: 300_000 }, () => {
    const s = batch(500, 100_001, 'combo');
    expect(s.failures).toEqual([]);
    expect(s.games).toBe(500);
    expect(s.maxSimultaneous).toBe(4);
  });
});
