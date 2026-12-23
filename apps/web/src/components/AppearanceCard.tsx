import { BOARD_THEMES, PIECE_STYLES } from '@chess/shared';
import { useSyncExternalStore } from 'react';
import { useTranslation } from 'react-i18next';
import { appearance, type Appearance } from '../appearance.js';
import { PieceIcon } from './PieceIcon.js';

/** Settings page: board colours and piece style, with a small preview of each. */
export function AppearanceCard({ onChange }: { onChange(patch: Partial<Appearance>): void }) {
  const { t } = useTranslation();
  const now = useSyncExternalStore(appearance.subscribe, appearance.get);
  return (
    <section className="card" aria-labelledby="look-title">
      <h2 id="look-title">{t('web.look.title')}</h2>
      <h3 id="board-look">{t('web.look.board')}</h3>
      <div className="look-grid" role="radiogroup" aria-labelledby="board-look">
        {BOARD_THEMES.map((id) => (
          <button
            key={id}
            type="button"
            role="radio"
            aria-checked={now.boardTheme === id}
            onClick={() => now.boardTheme !== id && onChange({ boardTheme: id })}
          >
            <span className="mini-board" data-board={id} aria-hidden="true">
              <span className="light">
                <PieceIcon color="b" type="n" />
              </span>
              <span className="dark" />
              <span className="dark" />
              <span className="light">
                <PieceIcon color="w" type="p" />
              </span>
            </span>
            {t(`web.look.boards.${id}`)}
          </button>
        ))}
      </div>
      <h3 id="piece-look">{t('web.look.pieces')}</h3>
      <div className="look-grid" role="radiogroup" aria-labelledby="piece-look">
        {PIECE_STYLES.map((id) => (
          <button
            key={id}
            type="button"
            role="radio"
            aria-checked={now.pieceStyle === id}
            onClick={() => now.pieceStyle !== id && onChange({ pieceStyle: id })}
          >
            <span className="mini-pieces" aria-hidden="true">
              {(['k', 'q', 'n'] as const).map((type, i) => (
                <span key={type} className={i % 2 ? 'dark' : 'light'}>
                  <PieceIcon color={i === 1 ? 'w' : 'b'} type={type} look={id} />
                </span>
              ))}
            </span>
            {t(`web.look.styles.${id}`)}
          </button>
        ))}
      </div>
      <small>{t('web.look.hint')}</small>
    </section>
  );
}
