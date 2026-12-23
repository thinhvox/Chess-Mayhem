// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { I18nextProvider } from 'react-i18next';
import type { ReactNode } from 'react';
import type { GameAnalysis } from '@chess/engine';
import type { AnalysisView, SanctionView, SpectateView } from '@chess/shared';

const fake = vi.hoisted(() => {
  const handlers = new Map<string, Set<(...a: unknown[]) => void>>();
  const socket = {
    connected: true,
    on(event: string, fn: (...a: unknown[]) => void) {
      if (!handlers.has(event)) handlers.set(event, new Set());
      handlers.get(event)!.add(fn);
      return socket;
    },
    off(event: string, fn: (...a: unknown[]) => void) {
      handlers.get(event)?.delete(fn);
      return socket;
    },
    emit() {
      return socket;
    },
  };
  const fire = (event: string, ...args: unknown[]) => {
    for (const fn of handlers.get(event) ?? []) fn(...args);
  };
  return { socket, fire, handlers };
});
vi.mock('../src/socket.js', () => ({
  getSocket: () => fake.socket,
  closeSocket: () => undefined,
  newActionId: () => 'action-id-123',
}));

import { ApiFailure, api } from '../src/api.js';
import { AnalysisPanel } from '../src/components/AnalysisPanel.js';
import { MaintenanceBanner } from '../src/components/MaintenanceBanner.js';
import { notificationToast } from '../src/components/Notifications.js';
import { ReportButton } from '../src/components/ReportButton.js';
import { i18n, setLocale } from '../src/i18n.js';
import { AdminPage } from '../src/pages/AdminPage.js';
import { HelpPage } from '../src/pages/HelpPage.js';
import { RestrictedPage } from '../src/pages/RestrictedPage.js';
import { WatchMatchPage } from '../src/pages/WatchPage.js';
import { hrefOf, parseRoute } from '../src/router.js';

const ui = (node: ReactNode) => render(<I18nextProvider i18n={i18n}>{node}</I18nextProvider>);
const button = (name: string | RegExp) => screen.getByRole('button', { name });
const t = i18n.t.bind(i18n);

beforeEach(() => {
  setLocale('en');
  fake.handlers.clear();
});
afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  vi.useRealTimers();
});

describe('routes (M7.6)', () => {
  it('admin, watch, changelog, help', () => {
    expect(parseRoute('#/admin')).toEqual({ name: 'admin' });
    expect(parseRoute('#/watch')).toEqual({ name: 'watch' });
    expect(parseRoute('#/watch/abc')).toEqual({ name: 'watchMatch', id: 'abc' });
    expect(parseRoute('#/changelog')).toEqual({ name: 'changelog' });
    expect(parseRoute('#/help')).toEqual({ name: 'help' });
    expect(hrefOf({ name: 'watchMatch', id: 'a b' })).toBe('#/watch/a%20b');
  });

  it('notifications for sanctions and finished analyses', () => {
    expect(notificationToast(t, { type: 'sanction', sanction: 'suspension' }).text).toBe(
      'Your account has been suspended.',
    );
    const done = notificationToast(t, { type: 'analysis_done', matchId: 'm1', level: 'deep' });
    expect(done.text).toBe('The Deep analysis of your match is ready.');
    expect(done.link?.href).toBe('#/replay/m1');
  });
});

describe('maintenance banner (F-07)', () => {
  it('shows the notice only during maintenance', async () => {
    vi.spyOn(api, 'status').mockResolvedValue({
      maintenance: { mode: 'normal', notice: 'Back at 10:00' },
      engineVersion: '0.5.0',
      appVersion: '0.7.0',
    });
    ui(<MaintenanceBanner />);
    expect((await screen.findByRole('status')).textContent).toContain(
      'new matches cannot start for now; matches in progress continue. Back at 10:00',
    );
    cleanup();
    vi.spyOn(api, 'status').mockResolvedValue({
      maintenance: { mode: 'off', notice: '' },
      engineVersion: '0.5.0',
      appVersion: '0.7.0',
    });
    ui(<MaintenanceBanner />);
    await act(async () => undefined);
    expect(screen.queryByRole('status')).toBeNull();
  });
});

const suspension = (over: Partial<SanctionView> = {}): SanctionView => ({
  id: 's1',
  username: 'alice',
  type: 'suspension',
  reason: 'cheating',
  createdAt: new Date().toISOString(),
  endsAt: new Date(Date.now() + 86_400_000).toISOString(),
  liftedAt: null,
  active: true,
  appealDeadline: new Date(Date.now() + 14 * 86_400_000).toISOString(),
  appeal: null,
  ...over,
});

describe('restricted account (F-04, F-05)', () => {
  it('shows the decision and sends one appeal', async () => {
    const list = vi
      .spyOn(api, 'myRestrictions')
      .mockResolvedValueOnce([suspension()])
      .mockResolvedValueOnce([
        suspension({
          appeal: {
            id: 'a1',
            sanctionId: 's1',
            username: 'alice',
            text: 'x',
            status: 'open',
            createdAt: '',
            decision: null,
          },
        }),
      ]);
    const appeal = vi.spyOn(api, 'appeal').mockResolvedValue({} as never);
    const logout = vi.fn();
    ui(<RestrictedPage onLogout={logout} />);
    expect(await screen.findByText('Reason: cheating')).toBeTruthy();
    expect((button('Send appeal') as HTMLButtonElement).disabled).toBe(true);
    fireEvent.change(screen.getByRole('textbox'), { target: { value: '  I did not cheat ' } });
    fireEvent.click(button('Send appeal'));
    await waitFor(() => expect(appeal).toHaveBeenCalledWith('s1', 'I did not cheat'));
    expect(await screen.findByText('Your appeal is waiting for a decision.')).toBeTruthy();
    expect(screen.queryByRole('textbox')).toBeNull();
    expect(list).toHaveBeenCalledTimes(2);
    fireEvent.click(button('Log out'));
    expect(logout).toHaveBeenCalled();
  });
});

describe('report (F-03)', () => {
  it('sends the reason, note and match; shows server errors', async () => {
    const report = vi.spyOn(api, 'report').mockResolvedValueOnce();
    ui(<ReportButton username="bob" matchId="m1" />);
    fireEvent.click(button('Report'));
    fireEvent.change(screen.getByLabelText('Reason'), { target: { value: 'cheating' } });
    fireEvent.change(screen.getByLabelText('Details (optional)'), {
      target: { value: ' engine ' },
    });
    fireEvent.click(button('Send report'));
    expect(await screen.findByText('Report sent. Thank you.')).toBeTruthy();
    expect(report).toHaveBeenCalledWith({
      username: 'bob',
      reason: 'cheating',
      note: 'engine',
      matchId: 'm1',
    });
    cleanup();
    vi.spyOn(api, 'report').mockRejectedValue(new ApiFailure('REPORT_EXISTS'));
    ui(<ReportButton username="bob" />);
    fireEvent.click(button('Report'));
    fireEvent.click(button('Send report'));
    expect((await screen.findByRole('alert')).textContent).toContain(
      'You already have an open report about this player.',
    );
  });
});

const result: GameAnalysis = {
  level: 'basic',
  accuracy: { w: 90, b: 40 },
  moves: [
    {
      ply: 4,
      color: 'b',
      uci: 'd8g5',
      san: 'Qg5',
      bestUci: 'b8c6',
      bestSan: 'Nc6',
      bestScore: 0,
      playedScore: -850,
      lossCp: 850,
      label: 'blunder',
      score: 1,
      explanation: 'hangs_piece',
      lowConfidence: true,
    },
  ],
};
const basic: AnalysisView = {
  level: 'basic',
  status: 'done',
  progress: null,
  result,
  requestedBy: null,
  createdAt: '',
  finishedAt: '',
};

describe('analysis panel (F-11)', () => {
  it('shows labels and explanations, requests a deeper level, follows progress', async () => {
    const list = vi
      .spyOn(api, 'analyses')
      .mockResolvedValueOnce([basic])
      .mockResolvedValue([
        basic,
        { ...basic, level: 'deep', status: 'running', result: null, requestedBy: 'alice' },
      ]);
    const request = vi.spyOn(api, 'requestAnalysis').mockResolvedValue();
    const cancel = vi.spyOn(api, 'cancelAnalysis').mockResolvedValue();
    const onPly = vi.fn();
    ui(<AnalysisPanel matchId="m1" me="alice" onPly={onPly} white="alice" black="bob" />);
    expect(await screen.findByText('Blunder', { selector: 'strong' })).toBeTruthy();
    expect(
      screen.getByText(/Leaves material to be taken \(about 8\.5 pawns\); Nc6 was better\./),
    ).toBeTruthy();
    expect(document.querySelector('tr.accuracy')!.textContent).toBe('90Accuracy40');
    expect(screen.getByText('(a special law was in force: less certain)')).toBeTruthy();
    fireEvent.click(button('Qg5'));
    expect(onPly).toHaveBeenCalledWith(4);

    fireEvent.click(screen.getByRole('tab', { name: 'Deep' }));
    fireEvent.click(button('Analyse'));
    await waitFor(() => expect(request).toHaveBeenCalledWith('m1', 'deep'));
    await act(async () =>
      fake.fire('analysis:progress', { matchId: 'm1', level: 'deep', done: 3, total: 10 }),
    );
    expect(screen.getByRole('status').textContent).toContain('Analysing… 3/10 moves');
    fireEvent.click(button('Cancel'));
    await waitFor(() => expect(cancel).toHaveBeenCalledWith('m1', 'deep'));
    expect(list).toHaveBeenCalled();
  });
});

describe('watching (F-10)', () => {
  it('shows the delayed game without legal moves and stops watching on leave', async () => {
    const view = {
      id: 'm1',
      mode: 'random',
      white: { username: 'alice', bot: null },
      black: { username: 'bob', bot: null },
      timeControl: { initialMs: 300_000, incrementMs: 0 },
      delaySec: 30,
      serverNow: Date.now(),
      status: 'active',
      viewers: 3,
      game: {
        fen: 'rnbqkbnr/pppppppp/8/8/4P3/8/PPPP1PPP/RNBQKBNR b KQkq - 0 1',
        turn: 'b',
        status: 'active',
        result: null,
        endReason: null,
        checkedSquare: null,
        moves: [{ ply: 1, color: 'w', uci: 'e2e4', san: 'e4', fenAfter: '' }],
        legalMoves: [],
        drawOffer: null,
        clock: { w: 299_000, b: 300_000, running: 'b', firstMoveDeadline: null },
        nextDeadline: null,
        laws: null,
      },
    } as unknown as SpectateView;
    vi.spyOn(api, 'spectate').mockResolvedValue(view);
    const stop = vi.spyOn(api, 'stopSpectating').mockResolvedValue();
    const { unmount } = ui(<WatchMatchPage id="m1" />);
    expect(await screen.findByText('Shown 30 s late · 3 watching')).toBeTruthy();
    expect(screen.getByRole('heading', { name: 'alice vs bob' })).toBeTruthy();
    expect(screen.getByText('e4')).toBeTruthy();
    unmount();
    expect(stop).toHaveBeenCalled();
  });
});

describe('admin page', () => {
  it('Moderators see only their tabs; resolving a report calls the server', async () => {
    vi.spyOn(api.admin, 'flagged').mockResolvedValue([{ username: 'bob', openReports: 3 }]);
    vi.spyOn(api.admin, 'reports').mockResolvedValue([
      {
        id: 'r1',
        reporter: 'carol',
        target: 'bob',
        reason: 'spam',
        note: 'ads',
        matchId: null,
        status: 'open',
        createdAt: new Date().toISOString(),
        resolution: null,
      },
    ]);
    const resolve = vi.spyOn(api.admin, 'resolveReport').mockResolvedValue();
    ui(<AdminPage user={{ id: 'u', username: 'mod', role: 'moderator' }} />);
    expect(screen.queryByRole('tab', { name: 'Settings' })).toBeNull();
    expect(screen.getByRole('tab', { name: 'Audit log' })).toBeTruthy();
    expect(await screen.findByText(/3 open reports/)).toBeTruthy();
    fireEvent.change(screen.getByLabelText('Note'), { target: { value: 'warned' } });
    fireEvent.click(button('Dismiss'));
    await waitFor(() => expect(resolve).toHaveBeenCalledWith('r1', 'dismissed', 'warned'));
    cleanup();
    ui(<AdminPage user={{ id: 'u', username: 'p', role: 'player' }} />);
    expect(screen.queryByRole('tablist')).toBeNull();
  });
});

describe('help page', () => {
  it('every section is translated in both languages', () => {
    for (const lang of ['vi', 'en'] as const) {
      setLocale(lang);
      ui(<HelpPage />);
      expect(screen.getAllByRole('heading', { level: 2 })).toHaveLength(8);
      expect(document.body.textContent).not.toMatch(/web\.help\./);
      cleanup();
    }
  });
});
