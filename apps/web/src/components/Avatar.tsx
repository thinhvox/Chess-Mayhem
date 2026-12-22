import type { AvatarId } from '@chess/shared';
import { useTranslation } from 'react-i18next';
import { GLYPHS, type PieceType } from '../board/fen.js';

/** An avatar from the built-in library (PLAN-M5 C-03): a piece symbol on a coloured disc. */
export function Avatar({
  id,
  size = 'md',
}: {
  readonly id: AvatarId;
  readonly size?: 'sm' | 'md';
}) {
  const { t } = useTranslation();
  const [piece, tone] = id.split('-') as [PieceType, string];
  return (
    <span
      className={`avatar avatar-${tone} avatar-${size}`}
      role="img"
      aria-label={t('web.avatarLabel', {
        piece: t(`web.pieceNames.${piece}`),
        tone: t(`web.avatarTone.${tone}`),
      })}
    >
      {GLYPHS.b[piece]}
    </span>
  );
}
