// @vitest-environment jsdom
import type { GameAnalysis, MoveAnalysis } from '@chess/engine';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { I18nextProvider } from 'react-i18next';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { MoveVerdict } from '../src/analysis/MoveVerdict.js';
import { AnalysisSummary } from '../src/analysis/Summary.js';
import { nextError, scoreText, whiteScores, whiteShare } from '../src/analysis/score.js';
import { i18n, setLocale } from '../src/i18n.js';

beforeEach(() => setLocale('en'));
afterEach(cleanup);

const m = (ply: number, over: Partial<MoveAnalysis> = {}): MoveAnalysis => ({
  ply,
  color: ply % 2 ? 'w' : 'b',
  uci: 'e2e4',
  san: `m${ply}`,
  bestUci: 'd2d4',
  bestSan: 'd4',
  bestScore: 20,
  playedScore: 20,
  lossCp: 0,
  label: 'best',
  score: 100,
  explanation: 'best',
  lowConfidence: false,
  ...over,
});
const analysis: GameAnalysis = {
  level: 'basic',
  accuracy: { w: 88, b: 41 },
  moves: [
    m(1),
    m(2, { playedScore: -400, lossCp: 400, label: 'blunder', explanation: 'hangs_piece' }),
    m(3),
    m(4, { playedScore: -100_000, lossCp: 1_100, label: 'blunder', explanation: 'allows_mate' }),
  ],
};

describe('analysis numbers', () => {
  it('scores are turned to White’s side and shown as pawns or mate', () => {
    expect(whiteScores(analysis, 5)).toEqual([20, 20, 400, 20, 100_000, null]);
    expect([scoreText(130), scoreText(-40), scoreText(0), scoreText(99_990)]).toEqual([
      '+1.3',
      '−0.4',
      '0.0',
      '+M',
    ]);
    expect(whiteShare(0)).toBe(50);
    expect(whiteShare(400)).toBeGreaterThan(80);
    expect(whiteShare(-100_000)).toBeLessThan(0.01);
  });

  it('finds the error before and after a move', () => {
    expect(nextError(analysis.moves, 0, 1)).toBe(2);
    expect(nextError(analysis.moves, 2, 1)).toBe(4);
    expect(nextError(analysis.moves, 4, 1)).toBeNull();
    expect(nextError(analysis.moves, 4, -1)).toBe(2);
  });
});

describe('analysis view', () => {
  it('explains the move on the board and jumps between errors', () => {
    const onPly = vi.fn();
    render(
      <I18nextProvider i18n={i18n}>
        <MoveVerdict analysis={analysis} ply={2} onPly={onPly} />
      </I18nextProvider>,
    );
    expect(screen.getByText(/m2 · Blunder/)).toBeTruthy();
    expect((screen.getByText(/Previous error/) as HTMLButtonElement).disabled).toBe(true);
    fireEvent.click(screen.getByText(/Next error/));
    expect(onPly).toHaveBeenCalledWith(4);
  });

  it('sums up both players', () => {
    render(
      <I18nextProvider i18n={i18n}>
        <AnalysisSummary analysis={analysis} white="alice" black="bob" />
      </I18nextProvider>,
    );
    const row = document.querySelector('tr.label-blunder')!;
    expect([...row.querySelectorAll('td')].map((c) => c.textContent)).toEqual(['0', '2']);
    expect(document.querySelector('tr.accuracy')!.textContent).toBe('88Accuracy41');
  });
});
