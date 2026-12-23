// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { I18nextProvider } from 'react-i18next';
import type { ReactNode } from 'react';
import { Board } from '../src/components/Board.js';
import { VotePanel } from '../src/components/VotePanel.js';
import { LobbyPage } from '../src/pages/LobbyPage.js';
import { i18n, setLocale } from '../src/i18n.js';
import { noticeText } from '../src/match/notices.js';
import { stateOf } from './fixtures.js';

const ui = (node: ReactNode) => render(<I18nextProvider i18n={i18n}>{node}</I18nextProvider>);
const square = (sq: string) => document.querySelector(`[data-square="${sq}"]`) as HTMLElement;

beforeEach(() => setLocale('en'));
afterEach(cleanup);

const START = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1';

describe('Board', () => {
  it('renders 64 labelled squares, White at the bottom for White', () => {
    ui(
      <Board
        fen={START}
        orientation="w"
        legalMoves={[]}
        lastMove={null}
        checkedSquare={null}
        onMove={() => {}}
      />,
    );
    expect(screen.getAllByRole('button')).toHaveLength(64);
    expect(square('e1').getAttribute('aria-label')).toBe('e1, white king');
    expect(square('e4').getAttribute('aria-label')).toBe('e4, empty');
    const all = screen.getAllByRole('button');
    expect(all[0]!.dataset.square).toBe('a8');
  });

  it.each([
    ['w', '87654321', 'abcdefgh'],
    ['b', '12345678', 'hgfedcba'],
  ] as const)('shows coordinates beside the board (%s at the bottom)', (side, ranks, files) => {
    ui(
      <Board
        fen={START}
        orientation={side}
        legalMoves={[]}
        lastMove={null}
        checkedSquare={null}
        onMove={() => {}}
      />,
    );
    expect(document.querySelector('.ranks')!.textContent).toBe(ranks);
    expect(document.querySelector('.files')!.textContent).toBe(files);
  });

  it('square colours follow the rules of chess: a1 and h8 dark, h1 and a8 light', () => {
    ui(
      <Board
        fen={START}
        orientation="w"
        legalMoves={[]}
        lastMove={null}
        checkedSquare={null}
        onMove={() => {}}
      />,
    );
    for (const sq of ['a1', 'h8', 'd8']) expect(square(sq).className).toContain('dark');
    for (const sq of ['h1', 'a8', 'd1']) expect(square(sq).className).toContain('light');
  });

  it('draws every piece as an SVG in its colour', () => {
    ui(
      <Board
        fen={START}
        orientation="w"
        legalMoves={[]}
        lastMove={null}
        checkedSquare={null}
        onMove={() => {}}
      />,
    );
    expect(document.querySelectorAll('svg.piece.w')).toHaveLength(16);
    expect(document.querySelectorAll('svg.piece.b')).toHaveLength(16);
    expect(square('e4').querySelector('svg')).toBeNull();
  });

  it('click a piece, see its targets, click a target: one move is sent', () => {
    const onMove = vi.fn();
    ui(
      <Board
        fen={START}
        orientation="w"
        legalMoves={['e2e4', 'e2e3', 'g1f3']}
        lastMove={null}
        checkedSquare={null}
        onMove={onMove}
      />,
    );
    fireEvent.click(square('e2'));
    expect(square('e2').className).toContain('selected');
    expect(square('e4').className).toContain('target');
    expect(square('f3').className).not.toContain('target');
    fireEvent.click(square('e4'));
    expect(onMove).toHaveBeenCalledWith('e2e4');
    expect(onMove).toHaveBeenCalledTimes(1);
  });

  it('pieces without legal moves (opponent’s, or not your turn) cannot be selected', () => {
    const onMove = vi.fn();
    ui(
      <Board
        fen={START}
        orientation="b"
        legalMoves={[]}
        lastMove={null}
        checkedSquare={null}
        onMove={onMove}
      />,
    );
    fireEvent.click(square('e7'));
    expect(square('e7').className).not.toContain('selected');
    fireEvent.click(square('e5'));
    expect(onMove).not.toHaveBeenCalled();
    expect(screen.getAllByRole('button')[0]!.dataset.square).toBe('h1'); // Black's view
  });

  it('promotion asks which piece', () => {
    const onMove = vi.fn();
    const fen = '8/4P3/8/8/8/8/k7/4K3 w - - 0 1';
    const legal = ['e7e8q', 'e7e8r', 'e7e8b', 'e7e8n', 'e1d1'];
    ui(
      <Board
        fen={fen}
        orientation="w"
        legalMoves={legal}
        lastMove={null}
        checkedSquare={null}
        onMove={onMove}
      />,
    );
    fireEvent.click(square('e7'));
    fireEvent.click(square('e8'));
    expect(onMove).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole('button', { name: 'white knight' }));
    expect(onMove).toHaveBeenCalledWith('e7e8n');
  });

  it('drag and drop sends the move', () => {
    const onMove = vi.fn();
    ui(
      <Board
        fen={START}
        orientation="w"
        legalMoves={['g1f3']}
        lastMove={null}
        checkedSquare={null}
        onMove={onMove}
      />,
    );
    const data = new Map<string, string>();
    const dataTransfer = {
      setData: (k: string, v: string) => data.set(k, v),
      getData: (k: string) => data.get(k) ?? '',
    };
    fireEvent.dragStart(square('g1'), { dataTransfer });
    fireEvent.dragOver(square('f3'), { dataTransfer });
    fireEvent.drop(square('f3'), { dataTransfer });
    expect(onMove).toHaveBeenCalledWith('g1f3');
  });

  it('marks the checked king and the last move', () => {
    ui(
      <Board
        fen={START}
        orientation="w"
        legalMoves={[]}
        lastMove="e2e4"
        checkedSquare="e1"
        onMove={() => {}}
      />,
    );
    expect(square('e1').className).toContain('check');
    expect(square('e2').className).toContain('last');
    expect(square('e4').className).toContain('last');
  });
});

describe('VotePanel', () => {
  const vote = { round: 5, options: ['L-001', 'L-004', 'L-006', 'L-009'], deadline: 0, votes: {} };

  it('shows the 4 laws with names and descriptions and votes', () => {
    const onVote = vi.fn();
    ui(
      <VotePanel vote={vote} myColor="w" opponentName="bob" remainingMs={12_300} onVote={onVote} />,
    );
    expect(screen.getByText('Pawn Charge')).toBeTruthy();
    expect(screen.getByText(/13 s left/)).toBeTruthy();
    const buttons = screen.getAllByRole('button', { name: 'Vote' });
    expect(buttons).toHaveLength(4);
    fireEvent.click(buttons[1]!);
    expect(onVote).toHaveBeenCalledWith('L-004');
  });

  it('after voting: buttons are disabled, both choices are shown (public votes)', () => {
    ui(
      <VotePanel
        vote={{ ...vote, votes: { w: 'L-001', b: 'L-009' } }}
        myColor="w"
        opponentName="bob"
        remainingMs={5_000}
        onVote={() => {}}
      />,
    );
    for (const b of screen.getAllByRole('button', { name: 'Vote' }))
      expect((b as HTMLButtonElement).disabled).toBe(true);
    expect(screen.getByText('your vote')).toBeTruthy();
    expect(screen.getByText("bob's vote")).toBeTruthy();
  });
});

describe('Lobby: play the computer', () => {
  it('offers the three levels, colour, time and laws', () => {
    ui(<LobbyPage />);
    const form = document.querySelector('.ai-form') as HTMLElement;
    expect(form.querySelector('h2')!.textContent).toBe('Play the computer');
    for (const name of ['Computer (Easy)', 'Computer (Medium)', 'Computer (Hard)']) {
      expect(screen.getByLabelText(name)).toBeTruthy();
    }
    expect(form.querySelectorAll('input[name="ai-color"]')).toHaveLength(3);
    expect((form.querySelector('input[name="ai-laws"]') as HTMLInputElement).checked).toBe(true);
  });
});

describe('i18n', () => {
  it('switching the language changes every visible text', () => {
    ui(<LobbyPage />);
    expect(screen.getByRole('heading', { level: 1 }).textContent).toBe('Create a private room');
    setLocale('vi');
    return vi.waitFor(() => {
      expect(screen.getByRole('heading', { level: 1 }).textContent).toBe('Tạo phòng riêng');
      expect(document.documentElement.lang).toBe('vi');
      expect(localStorage.getItem('chess.locale')).toBe('vi');
    });
  });

  it('law notices are translated with law names', () => {
    const s = stateOf();
    const t = i18n.getFixedT('vi');
    const text = noticeText(
      {
        type: 'law',
        event: { type: 'law_announced', ply: 10, lawId: 'L-001', activatesAfterRound: 6 },
      },
      s,
      t,
    )!;
    expect(t(text.key, text.params)).toContain('sau lượt 6');
    // D-021 B: a law taking effect after White's move says so, with the round it happens in.
    const white = noticeText(
      {
        type: 'law',
        event: {
          type: 'law_announced',
          ply: 20,
          lawId: 'L-001',
          activatesAfterRound: 11,
          side: 'w',
        },
      },
      s,
      t,
    )!;
    expect(t(white.key, white.params)).toContain('sau nước của Trắng ở lượt 12');
    const presence = noticeText({ type: 'presence', color: 'b', connected: false }, s, t)!;
    expect(t(presence.key, presence.params)).toBe('bob mất kết nối.');
    expect(
      noticeText(
        {
          type: 'law',
          event: { type: 'vote_cast', ply: 10, color: 'w', lawId: 'L-001', random: false },
        },
        s,
        t,
      ),
    ).toBeNull();
  });
});
