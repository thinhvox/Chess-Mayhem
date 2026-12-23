import type { Color } from '@chess/engine';
import type { PlayerView } from '@chess/shared';
import { useTranslation } from 'react-i18next';
import { formatClock } from '../match/clock.js';
import { playerName } from '../match/names.js';

export interface PlayerBarProps {
  readonly player: PlayerView;
  readonly color: Color;
  readonly isMe: boolean;
  readonly clockMs: number | null;
  readonly running: boolean;
}

export function PlayerBar({ player, color, isMe, clockMs, running }: PlayerBarProps) {
  const { t } = useTranslation();
  const low = clockMs !== null && clockMs < 20_000;
  return (
    <div className={`player-bar ${running ? 'running' : ''}`} data-color={color}>
      <span className={`side-disc ${color}`} aria-hidden="true" />
      <span
        className={`presence ${player.connected ? 'on' : 'off'}`}
        title={t(player.connected ? 'web.match.online' : 'web.match.offline')}
        aria-label={t(player.connected ? 'web.match.online' : 'web.match.offline')}
      />
      <span className="name">
        {playerName(player, t)} {isMe && t('web.match.you')}
      </span>
      <span className="color-label">{t(`color.${color}`)}</span>
      {clockMs !== null && (
        <span className={`clock ${low ? 'low' : ''}`} role="timer" aria-live="off">
          {formatClock(clockMs)}
        </span>
      )}
    </div>
  );
}
