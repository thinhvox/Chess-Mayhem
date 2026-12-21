/**
 * Runs perft for a batch of positions and prints JSON results.
 * Input (stdin): [{ "fen": "...", "depth": 4 }, ...]   Output (stdout): [nodes, ...]
 *
 * Used by test/perft.test.ts for deep perft: under Vitest's module transform the engine runs
 * ~10x slower than under plain Node, so deep counts are computed in a child process.
 * Also usable by hand: echo '[{"fen":"...","depth":5}]' | npx tsx packages/engine/scripts/perft-batch.ts
 */
import { parseFen, perft } from '../src/index.js';

let input = '';
process.stdin.setEncoding('utf8');
process.stdin.on('data', (chunk) => (input += chunk));
process.stdin.on('end', () => {
  const cases = JSON.parse(input) as Array<{ fen: string; depth: number }>;
  const results = cases.map(({ fen, depth }) => perft(parseFen(fen), depth));
  process.stdout.write(JSON.stringify(results));
});
