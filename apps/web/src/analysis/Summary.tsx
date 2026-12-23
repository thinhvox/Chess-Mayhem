import type { GameAnalysis } from '@chess/engine';
import { useTranslation } from 'react-i18next';
import { LabelBadge } from './MoveVerdict.js';
import { LABELS, countLabels } from './score.js';

/** Accuracy of both players and how many moves of each kind they made. */
export function AnalysisSummary(props: {
  readonly analysis: GameAnalysis;
  readonly white: string;
  readonly black: string;
}) {
  const { t } = useTranslation();
  const { analysis, white, black } = props;
  const counts = countLabels(analysis.moves);
  return (
    <table className="analysis-summary">
      <thead>
        <tr>
          <th scope="col">
            <span className="side-disc w" aria-hidden="true" /> {white}
          </th>
          <td />
          <th scope="col">
            <span className="side-disc b" aria-hidden="true" /> {black}
          </th>
        </tr>
      </thead>
      <tbody>
        <tr className="accuracy">
          <td>{analysis.accuracy.w ?? '—'}</td>
          <th scope="row">{t('web.analysis.accuracyTitle')}</th>
          <td>{analysis.accuracy.b ?? '—'}</td>
        </tr>
        {LABELS.map((l) => (
          <tr key={l} className={`label-${l}`}>
            <td>{counts.w[l]}</td>
            <th scope="row">
              <LabelBadge label={l} /> {t(`web.analysis.label.${l}`)}
            </th>
            <td>{counts.b[l]}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}
