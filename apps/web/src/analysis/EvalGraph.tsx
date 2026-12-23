import type { GameAnalysis } from '@chess/engine';
import { useTranslation } from 'react-i18next';
import { isError, scoreText, whiteScores, whiteShare } from './score.js';

const W = 600;
const H = 120;

export interface EvalProps {
  readonly analysis: GameAnalysis;
  /** Half-moves in the game. */
  readonly total: number;
  readonly ply: number;
}

/** Who is better in the position on the board. */
export function EvalBar({ analysis, total, ply }: EvalProps) {
  const { t } = useTranslation();
  const score = whiteScores(analysis, total)[ply] ?? null;
  const text = score === null ? '' : scoreText(score);
  return (
    <div
      className="eval-bar"
      role="img"
      aria-label={t('web.analysis.evaluation', { score: text || '—' })}
    >
      <div style={{ width: `${score === null ? 50 : whiteShare(score)}%` }} />
      <span className={(score ?? 0) >= 0 ? 'on-white' : 'on-black'}>{text}</span>
    </div>
  );
}

/** The whole game: the light area is White's share. Click to jump to a move. */
export function EvalGraph(props: EvalProps & { onPly(ply: number): void }) {
  const { t } = useTranslation();
  const { analysis, total, ply, onPly } = props;
  const scores = whiteScores(analysis, total);
  const x = (p: number) => (total === 0 ? 0 : (p / total) * W);
  const y = (p: number) => H - (whiteShare(scores[p] ?? 0) / 100) * H;
  const points = scores.flatMap((s, p) =>
    s === null ? [] : [`${x(p).toFixed(1)} ${y(p).toFixed(1)}`],
  );
  if (points.length < 2) return null;
  return (
    <svg
      className="eval-graph"
      viewBox={`0 0 ${W} ${H}`}
      preserveAspectRatio="none"
      role="img"
      aria-label={t('web.analysis.graph')}
      onClick={(e) => {
        const box = e.currentTarget.getBoundingClientRect();
        if (box.width > 0) onPly(Math.round(((e.clientX - box.left) / box.width) * total));
      }}
    >
      <path className="white" d={`M0 ${H}L${points.join('L')}L${W} ${H}z`} />
      <path className="middle" d={`M0 ${H / 2}H${W}`} />
      {analysis.moves
        .filter((m) => isError(m.label))
        .map((m) => (
          <path
            key={m.ply}
            className={`dot label-${m.label}`}
            d={`M${x(m.ply).toFixed(1)} ${y(m.ply).toFixed(1)}h0`}
          />
        ))}
      <path className="now" d={`M${x(ply).toFixed(1)} 0V${H}`} />
    </svg>
  );
}
