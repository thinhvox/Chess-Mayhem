// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { I18nextProvider } from 'react-i18next';
import type { ReactNode } from 'react';
import type { Notification } from '@chess/shared';
import { api, ApiFailure } from '../src/api.js';
import { appearance } from '../src/appearance.js';
import { motionBetween } from '../src/board/motion.js';
import { AppearanceCard } from '../src/components/AppearanceCard.js';
import { Board } from '../src/components/Board.js';
import { Notifications } from '../src/components/Notifications.js';
import { RematchControl, useRematch } from '../src/components/RematchControl.js';
import { i18n, setLocale } from '../src/i18n.js';
import { BAR_SECONDS, FORM, barNotes, music } from '../src/music.js';
import TutorialPage from '../src/pages/TutorialPage.js';
import { LESSONS, gameOf, tryLesson } from '../src/tutorial/lessons.js';

// Slide and capture effects, board look, rematch, music and the tutorial.
const handlers = new Set<(n: Notification) => void>();
vi.mock('../src/socket.js', () => ({
  getSocket: () => ({
    on: (e: string, f: (n: Notification) => void) => e === 'notify' && handlers.add(f),
    off: (e: string, f: (n: Notification) => void) => e === 'notify' && handlers.delete(f),
  }),
}));
const notify = (n: Notification) => act(() => handlers.forEach((h) => h(n)));
const ui = (node: ReactNode) => render(<I18nextProvider i18n={i18n}>{node}</I18nextProvider>);

beforeEach(() => {
  setLocale('en');
  localStorage.clear();
  window.location.hash = '';
});
afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

const START = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1';
const E4 = 'rnbqkbnr/pppppppp/8/8/4P3/8/PPPP1PPP/RNBQKBNR b KQkq - 0 1';

describe('what moved between two positions', () => {
  it('a move, a capture, en passant, castling and a promotion', () => {
    expect(motionBetween(START, E4, 'e2e4')).toEqual({
      slides: [{ from: 'e2', to: 'e4' }],
      gone: [],
    });
    expect(motionBetween('4k3/8/8/3p4/4P3/8/8/4K3 w', '4k3/8/8/3P4/8/8/8/4K3 b', 'e4d5')).toEqual({
      slides: [{ from: 'e4', to: 'd5' }],
      gone: [{ square: 'd5', piece: { color: 'b', type: 'p' } }],
    });
    expect(motionBetween('4k3/8/8/3pP3/8/8/8/4K3 w', '4k3/8/3P4/8/8/8/8/4K3 b', 'e5d6')).toEqual({
      slides: [{ from: 'e5', to: 'd6' }],
      gone: [{ square: 'd5', piece: { color: 'b', type: 'p' } }],
    });
    expect(
      motionBetween('4k3/8/8/8/8/8/8/4K2R w', '4k3/8/8/8/8/8/8/5RK1 b', 'e1g1').slides,
    ).toEqual([
      { from: 'e1', to: 'g1' },
      { from: 'h1', to: 'f1' },
    ]);
    expect(motionBetween('8/P7/8/8/8/8/8/K1k5 w', 'Q7/8/8/8/8/8/8/K1k5 b', 'a7a8q')).toEqual({
      slides: [{ from: 'a7', to: 'a8' }],
      gone: [],
    });
  });
  it('a jump to another part of the game does not move at all', () => {
    expect(motionBetween(START, '4k3/8/8/8/8/8/8/4K3 w - - 0 1', null)).toEqual({
      slides: [],
      gone: [],
    });
    expect(motionBetween(START, START, 'e2e4').slides).toEqual([]);
  });
});

describe('Board animation', () => {
  const board = (fen: string, last: string | null, orientation: 'w' | 'b' = 'w') => (
    <I18nextProvider i18n={i18n}>
      <Board
        fen={fen}
        orientation={orientation}
        legalMoves={fen === START ? ['e2e4'] : []}
        lastMove={last}
        checkedSquare={null}
        onMove={() => {}}
      />
    </I18nextProvider>
  );
  const slide = () => document.querySelector<HTMLElement>('[data-square="e4"] .slide');
  it('slides from the old square, the right way round for each side', () => {
    const w = render(board(START, null));
    expect(document.querySelector('.slide')).toBeNull();
    w.rerender(board(E4, 'e2e4'));
    expect(slide()!.style.getPropertyValue('--dy')).toBe('200%');
    expect(slide()!.style.getPropertyValue('--dx')).toBe('0%');
    cleanup();
    const b = render(board(START, null, 'b'));
    b.rerender(board(E4, 'e2e4', 'b'));
    expect(slide()!.style.getPropertyValue('--dy')).toBe('-200%');
  });
  it('a piece dropped by hand is already there and does not slide again', () => {
    const w = render(board(START, null));
    const data = new Map<string, string>();
    const dataTransfer = {
      setData: (k: string, v: string) => data.set(k, v),
      getData: (k: string) => data.get(k) ?? '',
    };
    const sq = (s: string) => document.querySelector(`[data-square="${s}"]`)!;
    fireEvent.dragStart(sq('e2'), { dataTransfer });
    fireEvent.drop(sq('e4'), { dataTransfer });
    w.rerender(board(E4, 'e2e4'));
    expect(slide()).toBeNull();
    expect(sq('e4').querySelectorAll('svg')).toHaveLength(1);
  });
});

describe('board look', () => {
  it('changes the colours and the pieces at once and remembers them', () => {
    ui(<AppearanceCard onChange={appearance.set} />);
    fireEvent.click(screen.getByRole('radio', { name: 'Wood' }));
    fireEvent.click(screen.getByRole('radio', { name: 'Modern' }));
    expect(document.documentElement.dataset.board).toBe('wood');
    expect(screen.getByRole('radio', { name: 'Modern' }).getAttribute('aria-checked')).toBe('true');
    expect(JSON.parse(localStorage.getItem('chess-mayhem.appearance')!)).toEqual({
      boardTheme: 'wood',
      pieceStyle: 'modern',
    });
    // Anything unknown falls back to the default.
    act(() => appearance.set({ boardTheme: 'neon' as never, pieceStyle: 'classic' }));
    expect(appearance.get()).toEqual({ boardTheme: 'blue', pieceStyle: 'classic' });
  });
});

describe('rematch', () => {
  const Demo = () => <RematchControl rematch={useRematch('m1')} opponentName="bob" />;
  const from = { username: 'bob', avatar: 'n-green' } as const;
  it('ask, wait, refused, ask again', async () => {
    const send = vi.spyOn(api, 'rematch').mockResolvedValue({ status: 'offered' });
    ui(<Demo />);
    fireEvent.click(screen.getByRole('button', { name: 'Rematch' }));
    const waiting = await screen.findByRole('button', { name: 'Waiting for bob…' });
    expect((waiting as HTMLButtonElement).disabled).toBe(true);
    notify({ type: 'rematch_declined', matchId: 'another' });
    notify({ type: 'rematch_declined', matchId: 'm1' });
    expect(screen.getByText('bob declined the rematch.')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Rematch' })).toBeTruthy();
    expect(send).toHaveBeenCalledWith('m1', true);
  });
  it('accepting opens the new match; an error is shown', async () => {
    ui(<Demo />);
    notify({ type: 'rematch_offer', matchId: 'm1', from });
    const send = vi
      .spyOn(api, 'rematch')
      .mockRejectedValueOnce(new ApiFailure('OPPONENT_OFFLINE'))
      .mockResolvedValue({ status: 'started', matchId: 'm2' });
    fireEvent.click(screen.getByRole('button', { name: 'Accept' }));
    expect(await screen.findByText('Your opponent is no longer online.')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Rematch' }));
    await waitFor(() => expect(window.location.hash).toBe('#/match/m2'));
    expect(send).toHaveBeenCalledTimes(2);
  });
  it('away from the match page: a card, and the player is taken to the new match', async () => {
    ui(<Notifications me="alice" />);
    notify({ type: 'rematch_offer', matchId: 'm1', from });
    const send = vi.spyOn(api, 'rematch').mockResolvedValue({ status: 'declined' });
    fireEvent.click(screen.getByRole('button', { name: 'Decline' }));
    expect(send).toHaveBeenCalledWith('m1', false);
    expect(screen.queryByRole('alertdialog')).toBeNull();
    notify({ type: 'rematch_started', matchId: 'm2', previousId: 'm1' });
    expect(window.location.hash).toBe('#/match/m2');
    // Busy in another match: only a link.
    window.location.hash = '#/match/other';
    notify({ type: 'rematch_started', matchId: 'm3', previousId: 'm1' });
    expect(window.location.hash).toBe('#/match/other');
    expect(screen.getByRole('link', { name: 'Open' }).getAttribute('href')).toBe('#/match/m3');
  });
});

describe('music', () => {
  it('calm intro, build-up, then the drop; every note fits its bar', () => {
    const has = (bar: number, voice: string) => barNotes(bar).some((n) => n.voice === voice);
    for (let bar = 0; bar < 320; bar++) {
      const part = bar % FORM.end;
      const drop = part >= FORM.build;
      expect(has(bar, 'kick'), `bar ${bar}`).toBe(drop);
      expect(has(bar, 'lead')).toBe(drop);
      expect(has(bar, 'snare')).toBe(part >= FORM.intro);
      for (const n of barNotes(bar)) {
        expect(n.at).toBeLessThan(BAR_SECONDS);
        expect(n.hz).toBeGreaterThan(40);
        expect(n.hz).toBeLessThan(9_000);
        expect(n.gain).toBeGreaterThan(0);
        expect(n.gain).toBeLessThan(1);
      }
    }
  });
  it('in the drop everything lands together and nothing rubs', () => {
    const semitone = (hz: number) => Math.round(12 * Math.log2(hz / 349.23));
    for (let bar = FORM.build; bar < FORM.end; bar++) {
      const pitched = barNotes(bar).filter((n) => ['lead', 'pad', 'sub'].includes(n.voice));
      const steps = new Set(pitched.map((n) => n.at.toFixed(3)));
      expect(steps.size).toBe(3);
      for (const at of steps) {
        const together = pitched.filter((n) => n.at.toFixed(3) === at).map((n) => semitone(n.hz));
        for (const x of together) {
          // Only the notes of F major, and never two of them a semitone apart.
          expect([0, 2, 4, 5, 7, 9, 11]).toContain((((x + 12 * 5) % 12) + 12) % 12);
          for (const y of together) expect([1, 11]).not.toContain((((x - y) % 12) + 12) % 12);
        }
      }
    }
  });
  it('plays only after a gesture, on a page with music, while switched on', () => {
    vi.useFakeTimers();
    const param = () => ({
      value: 0,
      setValueAtTime: vi.fn(),
      linearRampToValueAtTime: vi.fn(),
      exponentialRampToValueAtTime: vi.fn(),
      cancelScheduledValues: vi.fn(),
      setTargetAtTime: vi.fn(),
    });
    class FakeContext {
      state = 'running';
      currentTime = 0;
      destination = {};
      node = () => ({
        connect: (x: unknown) => x,
        disconnect: vi.fn(),
        start: vi.fn(),
        stop: vi.fn(),
        gain: param(),
        frequency: param(),
        detune: param(),
        Q: param(),
        context: this,
      });
      createGain = this.node;
      createOscillator = this.node;
      createBiquadFilter = this.node;
      createBufferSource = this.node;
      sampleRate = 100;
      createBuffer = () => ({ getChannelData: () => new Float32Array(20) });
    }
    vi.stubGlobal('AudioContext', FakeContext);
    music.want(true);
    expect(music.isPlaying()).toBe(false);
    fireEvent.pointerDown(window);
    expect(music.isPlaying()).toBe(true);
    music.set({ on: false });
    expect(music.isPlaying()).toBe(false);
    music.set({ on: true });
    expect(music.isPlaying()).toBe(true);
    music.want(false);
    expect(music.isPlaying()).toBe(false);
    vi.runAllTimers();
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });
});

describe('tutorial', () => {
  it('every exercise is solved by its hint, under the rules of the engine', () => {
    for (const lesson of LESSONS) {
      if (!lesson.move) continue;
      expect(tryLesson(lesson, lesson.move)?.solved, lesson.id).toBe(true);
    }
    expect(tryLesson(LESSONS[0]!, 'e2e5')).toBeNull();
    const mate = LESSONS.find((l) => l.id === 'mate')!;
    expect(tryLesson(mate, 'a1a7')?.solved).toBe(false);
    // Without the law the king could not do that.
    const law = LESSONS.find((l) => l.id === 'law')!;
    expect(gameOf({ ...law, law: undefined } as never)!.move(law.move!, 0).ok).toBe(false);
  });
  it.each(['vi', 'en'] as const)('has a text for every page (%s)', (locale) => {
    setLocale(locale);
    for (const l of LESSONS) {
      for (const k of ['title', 'body', ...(l.move ? ['task'] : [])]) {
        expect(i18n.exists(`web.tutorial.lessons.${l.id}.${k}`), `${l.id}.${k}`).toBe(true);
      }
    }
  });
  it('wrong move, try again, hint, right move, next page; remembers the page', () => {
    ui(<TutorialPage />);
    const sq = (s: string) => document.querySelector<HTMLElement>(`[data-square="${s}"]`)!;
    fireEvent.click(screen.getByRole('button', { name: 'Continue' }));
    fireEvent.click(sq('e2'));
    fireEvent.click(sq('e3'));
    expect(screen.getByText(/not the one asked for/)).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Try again' }));
    fireEvent.click(screen.getByRole('button', { name: 'Hint' }));
    expect(document.querySelectorAll('.drawings.hint path')).toHaveLength(1);
    fireEvent.click(sq('e2'));
    fireEvent.click(sq('e4'));
    expect(screen.getByText('That’s it!')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Continue' }));
    expect(screen.getByRole('heading', { name: 'The rook' })).toBeTruthy();
    cleanup();
    ui(<TutorialPage />);
    expect(screen.getByRole('heading', { name: 'The rook' })).toBeTruthy();
  });
});
