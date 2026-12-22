import {
  Game,
  getLaw,
  lawDescriptionKey,
  lawNameKey,
  type Color,
  type EndReason,
  type LawEvent,
  type TimeControl,
} from '@chess/engine';
import { isLocale, translate, type Locale } from '@chess/i18n';

export interface SessionOptions {
  locale: Locale;
  fen?: string;
  timeControl?: TimeControl;
  /** Time source (injected so tests can control time). */
  now: () => number;
  /** Special laws on (with this RNG seed) or off (standard chess). */
  laws?: { seed: number; catalogIds?: readonly string[] };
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
  'vote',
  'laws',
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
  /** Law events already shown. */
  private eventsShown = 0;

  constructor(options: SessionOptions) {
    this.locale = options.locale;
    this.now = options.now;
    this.game = new Game({
      ...(options.fen !== undefined ? { fen: options.fen } : {}),
      ...(options.timeControl ? { timeControl: options.timeControl, now: options.now() } : {}),
      ...(options.laws ? { laws: { ...options.laws } } : {}),
    });
  }

  private lawName(id: string): string {
    return this.t(lawNameKey(id));
  }

  /** Lines for the law events that happened since the last reply. */
  private newEventLines(): string[] {
    const events = this.game.lawEvents.slice(this.eventsShown);
    this.eventsShown = this.game.lawEvents.length;
    return events.flatMap((e) => this.eventLines(e));
  }

  private eventLines(e: LawEvent): string[] {
    switch (e.type) {
      case 'vote_cast':
        return e.random
          ? [
              this.t('cli.voteRandom', {
                color: this.colorName(e.color),
                name: this.lawName(e.lawId),
              }),
            ]
          : [];
      case 'vote_resolved':
        return [
          this.t('cli.voteResolved', { name: this.lawName(e.lawId) }) +
            (e.tieBreak ? ` ${this.t('cli.voteTie')}` : ''),
        ];
      case 'law_activated':
        return [
          this.t('cli.lawActivated', {
            name: this.lawName(e.lawId),
            rounds: e.remaining,
            description: this.t(lawDescriptionKey(e.lawId)),
          }),
        ];
      case 'law_announced':
        return [
          this.t('cli.lawAnnounced', {
            name: this.lawName(e.lawId),
            round: e.activatesAfterRound,
            description: this.t(lawDescriptionKey(e.lawId)),
          }),
        ];
      case 'law_cancelled':
        return [this.t('cli.lawCancelled', { name: this.lawName(e.lawId) })];
      case 'law_expired':
        return [this.t('cli.lawExpired', { name: this.lawName(e.lawId) })];
      case 'vote_skipped':
        return [this.t(e.reason === 'max_active' ? 'cli.voteSkippedMax' : 'cli.voteSkippedNone')];
      case 'pool_refreshed':
        return [this.t('cli.poolRefreshed')];
      case 'vote_started':
        return []; // shown by status()
    }
  }

  private lawLines(): string[] {
    if (!this.game.lawsEnabled) return [this.t('cli.lawsOff')];
    const active = this.game.activeLaws;
    const pending = this.game.pendingLaw;
    const pendingLines = pending
      ? [
          this.t('cli.pendingLine', {
            name: this.lawName(pending.id),
            round: pending.activatesAfterRound,
          }),
        ]
      : [];
    if (active.length === 0) return [this.t('cli.noActiveLaws'), ...pendingLines];
    return [
      ...pendingLines,
      this.t('cli.activeLaws'),
      ...active.map((a) =>
        this.t('cli.lawLine', {
          name: this.lawName(a.id),
          rounds: a.remaining,
          description: this.t(lawDescriptionKey(a.id)),
        }),
      ),
    ];
  }

  private voteLines(): string[] {
    const vote = this.game.currentVote;
    if (!vote) return [];
    const seconds = Math.max(0, Math.ceil((vote.deadline - this.now()) / 1000));
    const voted = (c: Color): string => {
      const id = vote.votes[c];
      return id === undefined ? '—' : this.lawName(id);
    };
    return [
      this.t('cli.voteHeader', { round: vote.round, seconds }),
      ...vote.options.map((id, i) =>
        this.t('cli.voteOption', {
          n: i + 1,
          name: this.lawName(id),
          description: this.t(lawDescriptionKey(id)),
          rounds: getLaw(id)?.duration ?? 0,
        }),
      ),
      this.t('cli.votesSoFar', { white: voted('w'), black: voted('b') }),
      this.t('cli.voteHint'),
    ];
  }

  private castVote(colorArg: string | undefined, nArg: string | undefined): Reply {
    const vote = this.game.currentVote;
    const n = Number(nArg);
    if (!vote) return this.error('VOTE_NOT_ACTIVE');
    if ((colorArg !== 'w' && colorArg !== 'b') || !Number.isInteger(n)) {
      return { lines: [this.t('cli.invalidVote')], quit: false };
    }
    const id = vote.options[n - 1];
    if (id === undefined) return this.error('VOTE_INVALID_OPTION');
    const r = this.game.vote(colorArg, id, this.now());
    if (!r.ok) return this.result(r);
    return {
      lines: [this.t('cli.voteCast', { color: this.colorName(colorArg), name: this.lawName(id) })],
      quit: false,
    };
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
    const reply = this.dispatch(input);
    const events = this.newEventLines();
    if (events.length === 0) return reply;
    // Law events go just before the status block (added if the reply has none).
    const status = this.status();
    const tail = reply.lines.slice(-status.length);
    const hasStatus = status.length > 0 && tail.join('\n') === status.join('\n');
    const body = hasStatus ? reply.lines.slice(0, -status.length) : reply.lines;
    return { ...reply, lines: [...body, ...events, ...status] };
  }

  private dispatch(input: string): Reply {
    const line = input.trim();
    const [command = '', arg, arg2] = line.split(/\s+/);
    const timedOut = this.game.checkTime(this.timestamp());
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
      case 'laws':
        return { lines: this.lawLines(), quit: false };
      case 'vote':
        return this.castVote(arg, arg2);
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
    return this.game.clock || this.game.lawsEnabled ? this.now() : undefined;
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
    if (this.game.currentVote) return [...lines, ...this.voteLines()];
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
