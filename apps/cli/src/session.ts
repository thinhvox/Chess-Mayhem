import { Game, type Color, type EndReason, type TimeControl } from '@chess/engine';
import { isLocale, translate, type Locale } from '@chess/i18n';

export interface SessionOptions {
  locale: Locale;
  fen?: string;
  timeControl?: TimeControl;
  /** Time source (injected so tests can control time). */
  now: () => number;
}

export interface Reply {
  lines: string[];
  quit: boolean;
}

const HELP_KEYS = [
  'move',
  'moves',
  'board',
  'flip',
  'fen',
  'draw',
  'accept',
  'decline',
  'resign',
  'lang',
  'quit',
] as const;

/** Formats milliseconds as m:ss (or h:mm:ss). */
export function formatClock(ms: number): string {
  const total = Math.ceil(Math.max(0, ms) / 1000);
  const h = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  const s = String(total % 60).padStart(2, '0');
  return h > 0 ? `${h}:${String(m).padStart(2, '0')}:${s}` : `${m}:${s}`;
}

/**
 * A hot-seat game in the terminal. Pure input -> output (no I/O), so it can be tested;
 * main.ts wires it to stdin/stdout. Every user-facing string goes through i18n.
 */
export class CliSession {
  readonly game: Game;
  private locale: Locale;
  private flipped = false;
  private readonly now: () => number;

  constructor(options: SessionOptions) {
    this.locale = options.locale;
    this.now = options.now;
    this.game = new Game({
      ...(options.fen !== undefined ? { fen: options.fen } : {}),
      ...(options.timeControl ? { timeControl: options.timeControl, now: options.now() } : {}),
    });
  }

  private t(key: string, params?: Record<string, string | number>): string {
    return translate(this.locale, key, params);
  }

  private colorName(c: Color): string {
    return this.t(`color.${c}`);
  }

  intro(): string[] {
    return [
      this.t('cli.welcome'),
      this.t('cli.helpHint'),
      '',
      ...this.boardLines(),
      ...this.status(),
    ];
  }

  handle(input: string): Reply {
    const line = input.trim();
    const [command = '', arg] = line.split(/\s+/);
    const timedOut = this.game.checkTime(this.game.clock ? this.now() : undefined);
    if (timedOut) return { lines: this.status(), quit: false };

    switch (command.toLowerCase()) {
      case '':
        return { lines: this.status(), quit: false };
      case 'help':
        return { lines: HELP_KEYS.map((k) => `  ${this.t(`cli.help.${k}`)}`), quit: false };
      case 'quit':
      case 'exit':
        return { lines: [this.t('cli.bye')], quit: true };
      case 'board':
        return { lines: [...this.boardLines(), ...this.status()], quit: false };
      case 'flip':
        this.flipped = !this.flipped;
        return { lines: [this.t('cli.flipped'), ...this.boardLines()], quit: false };
      case 'fen':
        return { lines: [this.game.fen], quit: false };
      case 'moves': {
        const moves = this.game.legalMoves().map((m) => m.san);
        return {
          lines: [this.t('cli.legalMoves', { count: moves.length, moves: moves.join(' ') })],
          quit: false,
        };
      }
      case 'lang':
        if (arg && isLocale(arg)) {
          this.locale = arg;
          return { lines: [this.t('cli.langChanged')], quit: false };
        }
        return { lines: [this.t('cli.unknownLanguage')], quit: false };
      case 'resign': {
        const side = this.game.turn;
        return this.result(this.game.resign(side, this.timestamp()));
      }
      case 'draw': {
        const side = this.game.turn;
        const r = this.game.offerDraw(side, this.timestamp());
        if (!r.ok) return this.error(r.error);
        return {
          lines: [
            this.t('cli.drawOffered', {
              color: this.colorName(side),
              opponent: this.colorName(side === 'w' ? 'b' : 'w'),
            }),
          ],
          quit: false,
        };
      }
      case 'accept':
        return this.result(this.game.acceptDraw(this.game.turn, this.timestamp()));
      case 'decline': {
        const side = this.game.turn;
        const r = this.game.declineDraw(side, this.timestamp());
        if (!r.ok) return this.error(r.error);
        return {
          lines: [this.t('cli.drawDeclined', { color: this.colorName(side) })],
          quit: false,
        };
      }
      default: {
        const mover = this.game.turn;
        const r = this.game.move(line, this.timestamp());
        if (!r.ok) return this.result(r);
        return {
          lines: [
            this.t('cli.moveMade', { color: this.colorName(mover), san: r.value.san }),
            '',
            ...this.boardLines(),
            ...this.status(),
          ],
          quit: false,
        };
      }
    }
  }

  private timestamp(): number | undefined {
    return this.game.clock ? this.now() : undefined;
  }

  private error(code: string): Reply {
    return { lines: [this.t(`errors.${code}`)], quit: false };
  }

  private result(r: { ok: true } | { ok: false; error: string }): Reply {
    if (!r.ok) {
      const lines = [this.t(`errors.${r.error}`)];
      if (this.game.isOver) lines.push(...this.status());
      return { lines, quit: false };
    }
    return { lines: this.status(), quit: false };
  }

  /** Status lines: game result, or side to move + check + clocks. */
  status(): string[] {
    const lines: string[] = [];
    if (this.game.clock) {
      const now = this.now();
      lines.push(
        this.t('cli.clock', {
          white: formatClock(this.game.remainingMs('w', now) ?? 0),
          black: formatClock(this.game.remainingMs('b', now) ?? 0),
        }),
      );
    }
    if (this.game.isOver) {
      const result = this.game.result;
      const resultKey =
        result === '1-0'
          ? 'result.whiteWins'
          : result === '0-1'
            ? 'result.blackWins'
            : result === '*'
              ? 'result.aborted'
              : 'result.draw';
      lines.push(
        this.t('cli.gameOver', {
          result: this.t(resultKey),
          reason: this.t(`endReason.${this.game.endReason as EndReason}`),
        }),
        this.t('cli.gameOverHint'),
      );
      return lines;
    }
    if (this.game.inCheck) lines.push(this.t('cli.check'));
    lines.push(this.t('cli.toMove', { color: this.colorName(this.game.turn) }));
    return lines;
  }

  boardLines(): string[] {
    const grid = new Map(this.game.pieces().map((p) => [p.square, p]));
    const files = 'abcdefgh'.split('');
    const ranks = [8, 7, 6, 5, 4, 3, 2, 1];
    const f = this.flipped ? [...files].reverse() : files;
    const r = this.flipped ? [...ranks].reverse() : ranks;
    const out = ['   +-----------------+'];
    for (const rank of r) {
      const cells = f.map((file) => {
        const p = grid.get(`${file}${rank}`);
        if (!p) return '.';
        return p.color === 'w' ? p.type.toUpperCase() : p.type;
      });
      out.push(` ${rank} | ${cells.join(' ')} |`);
    }
    out.push('   +-----------------+', `     ${f.join(' ')}`);
    return out;
  }
}

/** Parses "5+3" (minutes + seconds increment) into a time control. */
export function parseTimeArg(value: string): TimeControl | null {
  const m = /^(\d+(?:\.\d+)?)\+(\d+)$/.exec(value);
  if (!m) return null;
  const initialMs = Math.round(Number(m[1]) * 60_000);
  const incrementMs = Number(m[2]) * 1000;
  if (initialMs <= 0) return null;
  return { initialMs, incrementMs };
}
