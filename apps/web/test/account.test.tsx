// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { I18nextProvider } from 'react-i18next';
import type { ReactNode } from 'react';
import { ApiFailure, api } from '../src/api.js';
import { AuthPage } from '../src/pages/AuthPage.js';
import { ProfilePage } from '../src/pages/ProfilePage.js';
import { ReplayViewer } from '../src/pages/ReplayPage.js';
import { SettingsPage } from '../src/pages/SettingsPage.js';
import { i18n, setLocale } from '../src/i18n.js';
import { timelineOf } from '../src/replay/timeline.js';
import { replayFixture } from './replay-fixture.js';

const ui = (node: ReactNode) => render(<I18nextProvider i18n={i18n}>{node}</I18nextProvider>);
const law = (id: string) => i18n.getFixedT('en')(`laws.${id}.name`);
const button = (name: string | RegExp) => screen.getByRole('button', { name });

beforeEach(() => {
  setLocale('en');
  window.location.hash = '';
});
afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  vi.useRealTimers();
});

describe('replay timeline', () => {
  it('lists votes (each player’s, random and tie-break), laws and game events in order', () => {
    const items = timelineOf(replayFixture(), i18n.getFixedT('en'));
    expect(items.map((i) => [i.ply, i.text])).toEqual([
      [1, 'White offered a draw'],
      [2, `Vote 1: ${law('L-001')}, ${law('L-002')}`],
      [2, `White voted for ${law('L-001')}`],
      [2, `Black did not vote: ${law('L-002')} chosen at random`],
      [2, `${law('L-001')} won the vote (tie broken at random)`],
      [2, `${law('L-001')} won the vote and takes effect after round 2.`],
      [4, `${law('L-001')} is now in force for 3 rounds.`],
      [4, 'Black resigned'],
    ]);
    const vi_ = timelineOf(replayFixture(), i18n.getFixedT('vi'));
    expect(vi_[0]!.text).toBe('Trắng xin hòa');
  });
});

describe('replay viewer', () => {
  const position = () => document.querySelector('.replay-position')!.textContent;

  it('opens at the end; steps, jumps, slider and move list move the board', () => {
    ui(<ReplayViewer replay={replayFixture()} />);
    expect(screen.getByRole('heading', { level: 1 }).textContent).toBe(
      'Replay: alice vs Computer (Easy)',
    );
    expect(screen.getByText('White wins — resignation')).toBeTruthy();
    expect(position()).toBe('Move 4 of 4 · Qxd5');
    expect((button('Next move') as HTMLButtonElement).disabled).toBe(true);
    // The law in force after move 4.
    expect(document.querySelector('.laws-panel')!.textContent).toContain(law('L-001'));
    expect(document.querySelector('.laws-panel')!.textContent).toContain('3 rounds left');

    fireEvent.click(button('Previous move'));
    expect(position()).toBe('Move 3 of 4 · exd5');
    expect(document.querySelector('.laws-panel')!.textContent).toContain(
      'Takes effect after round 2',
    );
    expect(document.querySelector('[data-square="d5"]')!.getAttribute('aria-label')).toBe(
      'd5, white pawn',
    );

    fireEvent.click(button('Go to start'));
    expect(position()).toBe('Starting position');
    expect(document.querySelector('[data-square="e2"]')!.getAttribute('aria-label')).toBe(
      'e2, white pawn',
    );
    expect((button('Previous move') as HTMLButtonElement).disabled).toBe(true);

    fireEvent.change(screen.getByLabelText('Move'), { target: { value: '2' } });
    expect(position()).toBe('Move 2 of 4 · d5');
    fireEvent.click(button('e4'));
    expect(position()).toBe('Move 1 of 4 · e4');
    expect(button('e4').getAttribute('aria-current')).toBe('step');
    // Timeline entries jump to their move.
    fireEvent.click(screen.getAllByRole('button', { name: 'after move 4' })[0]!);
    expect(position()).toBe('Move 4 of 4 · Qxd5');
    fireEvent.click(button('Go to end'));
    fireEvent.keyDown(document.querySelector('.replay')!, { key: 'ArrowLeft' });
    expect(position()).toBe('Move 3 of 4 · exd5');
    fireEvent.keyDown(document.querySelector('.replay')!, { key: 'Home' });
    expect(position()).toBe('Starting position');
  });

  it('plays and pauses at the chosen speed', () => {
    vi.useFakeTimers();
    ui(<ReplayViewer replay={replayFixture()} />);
    // At the end, Play starts again from the beginning.
    fireEvent.click(button('Play'));
    expect(position()).toBe('Starting position');
    act(() => void vi.advanceTimersByTime(1_000));
    expect(position()).toBe('Move 1 of 4 · e4');
    fireEvent.change(screen.getByLabelText('Speed'), { target: { value: '4' } });
    act(() => void vi.advanceTimersByTime(250));
    expect(position()).toBe('Move 2 of 4 · d5');
    fireEvent.click(button('Pause'));
    act(() => void vi.advanceTimersByTime(5_000));
    expect(position()).toBe('Move 2 of 4 · d5');
    fireEvent.click(button('Play'));
    act(() => void vi.advanceTimersByTime(250));
    act(() => void vi.advanceTimersByTime(250));
    act(() => void vi.advanceTimersByTime(250));
    expect(position()).toBe('Move 4 of 4 · Qxd5');
    expect(button('Play')).toBeTruthy(); // stopped by itself at the end
  });

  it('shows the post-game statistics', () => {
    ui(<ReplayViewer replay={replayFixture()} />);
    const stats = document.querySelector('.stats')!.textContent!;
    expect(stats).toContain('Moves played4');
    expect(stats).toContain('Duration1 min 15 s');
    expect(stats).toContain('Thinking time of White6 s');
    expect(stats).toContain('Thinking time of Black8 s');
    expect(stats).toContain(`Laws used${law('L-001')}`);
    expect(screen.getAllByLabelText('black pawn')).toHaveLength(1); // captured by White
  });
});

describe('registration shows the recovery codes once', () => {
  it('shows the codes, then goes on', async () => {
    vi.spyOn(api, 'register').mockResolvedValue({
      user: { id: 'u1', username: 'neo' },
      recoveryCodes: ['AAAAA-BBBBB', 'CCCCC-DDDDD'],
    });
    ui(<AuthPage mode="register" />);
    fireEvent.change(screen.getByLabelText(/Username/), { target: { value: 'neo' } });
    fireEvent.change(screen.getByLabelText(/Password/), { target: { value: 'long password' } });
    fireEvent.submit(document.querySelector('form')!);
    await screen.findByText('Your recovery codes');
    expect(screen.getByText('AAAAA-BBBBB')).toBeTruthy();
    expect(window.location.hash).toBe('');
    fireEvent.click(button('I have saved them'));
    expect(window.location.hash).toBe('#/');
  });

  it('the login form links to the password reset', () => {
    ui(<AuthPage mode="login" />);
    expect(screen.getByText('Forgot your password?').getAttribute('href')).toBe('#/recover');
  });
});

describe('profile page', () => {
  const profile = {
    username: 'alice',
    avatar: 'q-blue' as const,
    joinedAt: '2026-12-01T00:00:00.000Z',
    historyPublic: false,
    relation: 'none' as const,
    stats: {
      vsPeople: { wins: 3, losses: 1, draws: 2 },
      vsComputer: { wins: 0, losses: 4, draws: 0 },
    },
  };

  it('shows the avatar, the record vs people and vs the computer, and the history', async () => {
    vi.spyOn(api, 'profile').mockResolvedValue(profile);
    const history = vi.spyOn(api, 'history').mockResolvedValue({
      page: 1,
      pageSize: 20,
      total: 21,
      items: [
        {
          id: 'm1',
          mode: 'ai',
          color: 'b',
          opponent: { username: 'cpu_hard', bot: 'hard' },
          status: 'finished',
          result: '1-0',
          endReason: 'checkmate',
          laws: true,
          timeControl: { initialMs: 300_000, incrementMs: 0 },
          moves: 40,
          startedAt: '2026-12-02T00:00:00.000Z',
          endedAt: '2026-12-02T00:10:00.000Z',
        },
      ],
    });
    ui(<ProfilePage username="alice" />);
    await screen.findByText('Profile of alice');
    expect(screen.getByRole('img', { name: 'Avatar: queen, blue' })).toBeTruthy();
    const records = document.querySelector('.records')!.textContent!;
    expect(records).toContain('Against peopleWins3Losses1Draws2');
    expect(records).toContain('Against the computerWins0Losses4Draws0');
    const row = (await screen.findByText('Computer (Hard)')).closest('tr')!;
    expect(row.textContent).toContain('Black');
    expect(row.textContent).toContain('Loss');
    expect(row.querySelector('a')!.getAttribute('href')).toBe('#/replay/m1');
    expect(screen.getByText('Page 1 of 2')).toBeTruthy();
    fireEvent.click(button('Next'));
    await waitFor(() => expect(history).toHaveBeenLastCalledWith('alice', 2));
  });

  it('a private history says so', async () => {
    vi.spyOn(api, 'profile').mockResolvedValue(profile);
    vi.spyOn(api, 'history').mockRejectedValue(new ApiFailure('FORBIDDEN'));
    ui(<ProfilePage username="alice" />);
    expect(await screen.findByText('This player’s match history is private.')).toBeTruthy();
  });

  it('an unknown user shows the error', async () => {
    vi.spyOn(api, 'profile').mockRejectedValue(new ApiFailure('NOT_FOUND'));
    vi.spyOn(api, 'history').mockRejectedValue(new ApiFailure('NOT_FOUND'));
    ui(<ProfilePage username="ghost" />);
    expect((await screen.findByRole('alert')).textContent).toBe(
      i18n.getFixedT('en')('errors.NOT_FOUND'),
    );
  });
});

describe('settings page', () => {
  function mockAccount() {
    vi.spyOn(api, 'settings').mockResolvedValue({
      avatar: 'n-green',
      historyVisibility: 'private',
      boardTheme: 'blue',
      pieceStyle: 'classic',
    });
    vi.spyOn(api, 'sessions').mockResolvedValue([
      { id: 'a', createdAt: 0, lastSeenAt: 0, userAgent: 'Edge', current: true },
      { id: 'b', createdAt: 0, lastSeenAt: 0, userAgent: null, current: false },
    ]);
    vi.spyOn(api, 'recoveryCodesLeft').mockResolvedValue(7);
  }

  it('changes avatar and privacy, logs out another device, issues new codes', async () => {
    mockAccount();
    const update = vi.spyOn(api, 'updateSettings').mockImplementation(async (patch) => ({
      avatar: patch.avatar ?? 'n-green',
      historyVisibility: patch.historyVisibility ?? 'private',
      boardTheme: patch.boardTheme ?? 'blue',
      pieceStyle: patch.pieceStyle ?? 'classic',
    }));
    const revoke = vi.spyOn(api, 'revokeSession').mockResolvedValue();
    const codes = vi.spyOn(api, 'newRecoveryCodes').mockResolvedValue(['ZZZZZ-YYYYY']);
    ui(<SettingsPage />);
    await screen.findByText('7 unused recovery codes left.');

    fireEvent.click(screen.getByRole('radio', { name: 'Avatar: rook, blue' }));
    await waitFor(() => expect(update).toHaveBeenCalledWith({ avatar: 'r-blue' }));
    await waitFor(() =>
      expect(
        screen.getByRole('radio', { name: 'Avatar: rook, blue' }).getAttribute('aria-checked'),
      ).toBe('true'),
    );
    expect(await screen.findByRole('status')).toBeTruthy();

    fireEvent.change(screen.getByLabelText('Who can see my match history and replays'), {
      target: { value: 'public' },
    });
    await waitFor(() => expect(update).toHaveBeenCalledWith({ historyVisibility: 'public' }));

    // Only the other device has a log-out button.
    expect(screen.getByText('Unknown browser')).toBeTruthy();
    fireEvent.click(button('Log out'));
    await waitFor(() => expect(revoke).toHaveBeenCalledWith('b'));

    const codesForm = document.querySelector('form[aria-labelledby="codes-settings-title"]')!;
    fireEvent.change(codesForm.querySelector('input')!, { target: { value: 'my password' } });
    fireEvent.submit(codesForm);
    await screen.findByText('ZZZZZ-YYYYY');
    expect(codes).toHaveBeenCalledWith('my password');
  });

  it('a wrong password is reported', async () => {
    mockAccount();
    vi.spyOn(api, 'changePassword').mockRejectedValue(new ApiFailure('INVALID_CREDENTIALS'));
    ui(<SettingsPage />);
    await screen.findByText('7 unused recovery codes left.');
    const form = document.querySelector('form[aria-labelledby="password-title"]')!;
    const [current, next] = form.querySelectorAll('input');
    fireEvent.change(current!, { target: { value: 'wrong' } });
    fireEvent.change(next!, { target: { value: 'a new password' } });
    fireEvent.submit(form);
    expect((await screen.findByRole('alert')).textContent).toBe(
      i18n.getFixedT('en')('errors.INVALID_CREDENTIALS'),
    );
  });
});
