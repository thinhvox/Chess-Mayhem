// @vitest-environment jsdom
import { LAW_CATALOG } from '@chess/engine';
import { cleanup, fireEvent, render } from '@testing-library/react';
import { I18nextProvider } from 'react-i18next';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { Board } from '../src/components/Board.js';
import { i18n, setLocale } from '../src/i18n.js';
import { LAW_ART } from '../src/laws/art.js';
import { LawIcon } from '../src/laws/LawIcon.js';
import type { LocalMatch } from '../src/match/merge.js';
import { resolvePremove, type Premove } from '../src/match/premove.js';
import { cuesFor } from '../src/match/sounds.js';
import { toggleDrawing } from '../src/board/annotations.js';
import { ResultDialog } from '../src/components/ResultDialog.js';
import { lawTune, play, playLaw, soundSettings } from '../src/sound.js';
import { move, stateOf } from './fixtures.js';

beforeEach(() => setLocale('en'));
afterEach(cleanup);

const START = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1';
const square = (sq: string) => document.querySelector(`[data-square="${sq}"]`) as HTMLElement;

describe('law pictures and tunes', () => {
  it('every law of the engine has a picture that draws, and no picture is left over', () => {
    expect(Object.keys(LAW_ART).sort()).toEqual(LAW_CATALOG.map((l) => l.id).sort());
    for (const { id } of LAW_CATALOG) {
      const { container } = render(<LawIcon id={id} />);
      expect(container.querySelector('svg.law-icon')).not.toBeNull();
      expect(container.innerHTML).not.toContain('NaN');
      cleanup();
    }
  });

  it('no two laws share a tune', () => {
    expect(new Set(LAW_CATALOG.map((l) => lawTune(l.id).join())).size).toBe(LAW_CATALOG.length);
  });

  it('is silent, not broken, where Web Audio is missing; settings are remembered', () => {
    expect(() => {
      play('move');
      playLaw('L-001');
    }).not.toThrow();
    soundSettings.set({ muted: true, volume: 30 });
    expect(JSON.parse(localStorage.getItem('chess-mayhem.sound')!)).toEqual({
      muted: true,
      volume: 30,
    });
  });
});

describe('which sound a new state makes', () => {
  const at = (state: ReturnType<typeof stateOf>, moves: ReturnType<typeof move>[]): LocalMatch => ({
    state,
    moves,
    receivedAt: 0,
  });
  const before = at(stateOf(), []);

  it('move, capture, check; nothing when joining', () => {
    expect(cuesFor(null, before, 'w')).toEqual([]);
    expect(cuesFor(before, at(stateOf(), [move(1, 'e2e4')]), 'w')).toEqual([{ sound: 'move' }]);
    const capture = { ...move(1, 'e4d5'), san: 'exd5' };
    expect(cuesFor(before, at(stateOf(), [capture]), 'w')).toEqual([{ sound: 'capture' }]);
    const check = stateOf({}, { checkedSquare: 'e8' });
    expect(cuesFor(before, at(check, [capture]), 'w')).toEqual([{ sound: 'check' }]);
  });

  it('the end of the game depends on who listens', () => {
    const end = at(stateOf({ status: 'finished' }, { status: 'over', result: '1-0' }), []);
    expect(cuesFor(before, end, 'w')).toEqual([{ sound: 'win' }]);
    expect(cuesFor(before, end, 'b')).toEqual([{ sound: 'lose' }]);
  });

  it('a law that wins the vote plays its own tune', () => {
    const state = stateOf({
      notices: [
        {
          type: 'law',
          event: { type: 'law_activated', ply: 12, lawId: 'L-007', remaining: 3 },
        } as never,
      ],
    });
    expect(cuesFor(before, at(state, []), 'w')).toEqual([{ law: 'L-007' }]);
  });
});

describe('premove', () => {
  it('becomes a move only if legal; promotes to a queen, or to what the law allows', () => {
    expect(resolvePremove({ from: 'g1', to: 'f3' }, ['g1f3', 'e2e4'])).toBe('g1f3');
    expect(resolvePremove({ from: 'g1', to: 'g5' }, ['g1f3', 'e2e4'])).toBeNull();
    const e7e8 = { from: 'e7', to: 'e8' };
    expect(resolvePremove(e7e8, ['e7e8n', 'e7e8r', 'e7e8q'])).toBe('e7e8q');
    expect(resolvePremove(e7e8, ['e7e8n'])).toBe('e7e8n');
  });

  const board = (premove: Premove | null, onPremove: (p: Premove | null) => void) =>
    render(
      <I18nextProvider i18n={i18n}>
        <Board
          fen={START}
          orientation="b"
          legalMoves={[]}
          lastMove={null}
          checkedSquare={null}
          onMove={() => {
            throw new Error('a premove is not a move');
          }}
          premoveColor="b"
          premove={premove}
          onPremove={onPremove}
        />
      </I18nextProvider>,
    );

  it('own piece, then a square; the opponent’s pieces cannot be picked up', () => {
    const onPremove = vi.fn();
    board(null, onPremove);
    fireEvent.click(square('e2'));
    expect(square('e2').className).not.toContain('selected');
    fireEvent.click(square('e7'));
    fireEvent.click(square('e5'));
    expect(onPremove.mock.calls).toEqual([[{ from: 'e7', to: 'e5' }]]);
  });

  it('is marked on the board and a click takes it back', () => {
    const onPremove = vi.fn();
    board({ from: 'e7', to: 'e5' }, onPremove);
    expect(square('e7').className).toContain('premove');
    expect(square('e5').className).toContain('premove');
    fireEvent.click(square('e5'));
    expect(onPremove).toHaveBeenCalledWith(null);
  });
});

describe('drawing on the board', () => {
  it('toggles arrows and circles', () => {
    expect(toggleDrawing([], 'e2', 'e4')).toEqual(['e2e4']);
    expect(toggleDrawing(['e2e4'], 'd4', 'd4')).toEqual(['e2e4', 'd4']);
    expect(toggleDrawing(['e2e4', 'd4'], 'e2', 'e4')).toEqual(['d4']);
  });

  it('right button draws an arrow without moving; a left click clears it', () => {
    let under = 'e2';
    document.elementFromPoint = () => square(under);
    render(
      <I18nextProvider i18n={i18n}>
        <Board
          fen={START}
          orientation="w"
          legalMoves={['e2e4']}
          lastMove={null}
          checkedSquare={null}
          onMove={() => {
            throw new Error('drawing is not a move');
          }}
        />
      </I18nextProvider>,
    );
    fireEvent.pointerDown(square('e2'), { button: 2 });
    under = 'e4';
    fireEvent.pointerMove(square('e4'));
    fireEvent.pointerUp(square('e4'), { button: 2 });
    expect(document.querySelectorAll('.drawings path')).toHaveLength(1);
    fireEvent.click(square('a5'));
    expect(document.querySelectorAll('.drawings path')).toHaveLength(0);
  });
});

describe('end of the game and check', () => {
  it('shows the result in a dialog that Escape closes', () => {
    const onClose = vi.fn();
    const { getByRole } = render(
      <I18nextProvider i18n={i18n}>
        <ResultDialog outcome="win" detail="White wins" matchId="m1" onClose={onClose} />
      </I18nextProvider>,
    );
    expect(getByRole('dialog').textContent).toContain('You won!');
    fireEvent.keyDown(window, { key: 'Escape' });
    expect(onClose).toHaveBeenCalled();
  });
});
