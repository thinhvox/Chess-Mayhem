/**
 * Terminal chess for two players on one keyboard (Milestone 1 demo of the engine).
 *   npm run cli -- [--lang vi|en] [--time 5+3] [--fen "<FEN>"] [--no-laws] [--seed <n>]
 * Special laws are on by default (vote after every 5 rounds); --no-laws plays standard chess.
 * Moves can also be piped: echo "e4\ne5\nquit" | npm run cli
 */
import { randomInt } from 'node:crypto';
import { createInterface } from 'node:readline';
import { EngineError } from '@chess/engine';
import { DEFAULT_LOCALE, isLocale, translate, type Locale } from '@chess/i18n';
import { CliSession, parseTimeArg, type SessionOptions } from './session.js';

function parseArgs(argv: string[]): SessionOptions {
  const options: SessionOptions = { locale: DEFAULT_LOCALE, now: () => Date.now() };
  let locale: Locale = DEFAULT_LOCALE;
  let laws = true;
  let seed = randomInt(2 ** 31);
  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i]!;
    const value = argv[i + 1];
    if (arg === '--lang' && value && isLocale(value)) {
      locale = value;
      i++;
    } else if (arg === '--time' && value) {
      const tc = parseTimeArg(value);
      if (!tc) fail(locale, 'cli.invalidTimeArg');
      options.timeControl = tc;
      i++;
    } else if (arg === '--no-laws') {
      laws = false;
    } else if (arg === '--seed' && value) {
      seed = Number(value);
      if (!Number.isSafeInteger(seed)) fail(locale, 'cli.invalidSeedArg');
      i++;
    } else if (arg === '--fen' && value) {
      options.fen = value;
      i++;
    } else {
      fail(locale, 'cli.unknownArg', { arg });
    }
  }
  options.locale = locale;
  if (laws) options.laws = { seed };
  return options;
}

function fail(locale: Locale, key: string, params?: Record<string, string>): never {
  console.error(translate(locale, key, params));
  process.exit(1);
}

async function main(): Promise<void> {
  const options = parseArgs(process.argv.slice(2));
  let session: CliSession;
  try {
    session = new CliSession(options);
  } catch (e) {
    if (e instanceof EngineError) fail(options.locale, `errors.${e.code}`);
    throw e;
  }
  const interactive = process.stdin.isTTY === true;
  const rl = createInterface({ input: process.stdin, terminal: interactive });
  console.log(session.intro().join('\n'));
  if (options.laws) console.log(translate(options.locale, 'cli.lawsOn'));
  if (interactive) process.stdout.write('> ');
  for await (const line of rl) {
    const reply = session.handle(line);
    console.log(reply.lines.join('\n'));
    if (reply.quit) break;
    if (interactive) process.stdout.write('> ');
  }
  rl.close();
}

void main();
