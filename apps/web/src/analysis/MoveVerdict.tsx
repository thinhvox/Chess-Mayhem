import type { GameAnalysis, MoveAnalysis } from '@chess/engine';
import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { SYMBOLS, nextError } from './score.js';

export function LabelBadge({ label }: { readonly label: MoveAnalysis['label'] }) {
  return (
    <span className={`label-badge label-${label}`} aria-hidden="true">
      {SYMBOLS[label]}
    </span>
  );
}

/** The verdict on the move just played, beside the board, with jumps between the errors. */
export function MoveVerdict(props: {
  readonly analysis: GameAnalysis;
  readonly ply: number;
  onPly(ply: number): void;
  /** Shown under the verdict: the graph of the game. */
  readonly children?: ReactNode;
}) {
  const { t } = useTranslation();
  const { analysis, ply, onPly } = props;
  const m = analysis.moves.find((x) => x.ply === ply);
  const before = nextError(analysis.moves, ply, -1);
  const after = nextError(analysis.moves, ply, 1);
  return (
    <section className="verdict" aria-label={t('web.analysis.title')}>
      {m ? (
        <p>
          <LabelBadge label={m.label} />
          <span>
            <strong>
              {m.san} · {t(`web.analysis.label.${m.label}`)}
            </strong>
            <br />
            {t(`web.analysis.explain.${m.explanation}`, {
              best: m.bestSan,
              pawns: (m.lossCp / 100).toFixed(1),
            })}
            {m.lowConfidence && <small> {t('web.analysis.lowConfidence')}</small>}
          </span>
        </p>
      ) : (
        <p className="muted">{t('web.analysis.pickMove')}</p>
      )}
      <div className="row">
        <button type="button" disabled={before === null} onClick={() => onPly(before!)}>
          {t('web.analysis.previousError')}
        </button>
        <button type="button" disabled={after === null} onClick={() => onPly(after!)}>
          {t('web.analysis.nextError')}
        </button>
      </div>
      {props.children}
    </section>
  );
}
