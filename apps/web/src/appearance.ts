import {
  BOARD_THEMES,
  PIECE_STYLES,
  type AccountSettings,
  type BoardTheme,
  type PieceStyle,
} from '@chess/shared';

/**
 * Board colours and piece style. The account holds the choice; this browser keeps a copy so the
 * board is right from the first frame.
 */
export type Appearance = Pick<AccountSettings, 'boardTheme' | 'pieceStyle'>;

const KEY = 'chess-mayhem.appearance';
export const DEFAULT_APPEARANCE: Appearance = { boardTheme: 'blue', pieceStyle: 'classic' };

const clean = (raw: Partial<Appearance> | null): Appearance => ({
  boardTheme: BOARD_THEMES.includes(raw?.boardTheme as BoardTheme)
    ? (raw!.boardTheme as BoardTheme)
    : DEFAULT_APPEARANCE.boardTheme,
  pieceStyle: PIECE_STYLES.includes(raw?.pieceStyle as PieceStyle)
    ? (raw!.pieceStyle as PieceStyle)
    : DEFAULT_APPEARANCE.pieceStyle,
});

function load(): Appearance {
  try {
    return clean(JSON.parse(localStorage.getItem(KEY) ?? 'null') as Partial<Appearance> | null);
  } catch {
    return DEFAULT_APPEARANCE;
  }
}

let current = load();
const listeners = new Set<() => void>();
const paint = () => {
  document.documentElement.dataset.board = current.boardTheme;
};
paint();

export const appearance = {
  get: (): Appearance => current,
  set(next: Partial<Appearance>): void {
    current = clean({ ...current, ...next });
    try {
      localStorage.setItem(KEY, JSON.stringify(current));
    } catch {
      // Private mode: the account still has it.
    }
    paint();
    listeners.forEach((l) => l());
  },
  subscribe(listener: () => void): () => void {
    listeners.add(listener);
    return () => void listeners.delete(listener);
  },
};
