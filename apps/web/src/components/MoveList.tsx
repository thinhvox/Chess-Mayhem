import type { MoveRecord } from '@chess/engine';
import { useTranslation } from 'react-i18next';

export function MoveList({ moves }: { readonly moves: readonly MoveRecord[] }) {
  const { t } = useTranslation();
  const rows: Array<{ n: number; w?: string; b?: string }> = [];
  for (const m of moves) {
    const n = Math.ceil(m.ply / 2);
    let row = rows.at(-1);
    if (!row || row.n !== n) rows.push((row = { n }));
    row[m.color] = m.san;
  }
  return (
    <section className="move-list" aria-labelledby="moves-title">
      <h2 id="moves-title">{t('web.match.moves')}</h2>
      {rows.length === 0 ? (
        <p className="muted">{t('web.match.noMoves')}</p>
      ) : (
        <ol>
          {rows.map((r) => (
            <li key={r.n} value={r.n}>
              <span>{r.w ?? '…'}</span> <span>{r.b ?? ''}</span>
            </li>
          ))}
        </ol>
      )}
    </section>
  );
}
