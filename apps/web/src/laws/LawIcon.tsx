import type { PieceType } from '../board/fen.js';
import { PieceShapes } from '../components/PieceIcon.js';
import { LAW_ART } from './art.js';

const mid = (n: number) => n * 25 + 12.5;

/** An arrow between two squares. It leaves both ends clear so the pieces there stay visible. */
function Arrow(props: {
  readonly at: readonly [number, number, number, number];
  readonly kind: 'move' | 'take' | 'ban';
}) {
  const [x1, y1, x2, y2] = props.at.map(mid) as [number, number, number, number];
  const length = Math.hypot(x2 - x1, y2 - y1);
  const [ux, uy] = [(x2 - x1) / length, (y2 - y1) / length];
  /** `along` from the start, `side` across. */
  const at = (along: number, side = 0) =>
    `${(x1 + ux * along - uy * side).toFixed(1)} ${(y1 + uy * along + ux * side).toFixed(1)}`;
  const end = length - (props.kind === 'move' ? 1 : 9);
  if (props.kind === 'ban') {
    const c = length / 2;
    return (
      <g className="law-ban">
        <path d={`M${at(10)}L${at(length - 10)}`} strokeDasharray="4 5" />
        <path
          d={`M${at(c - 5, -5)}L${at(c + 5, 5)}M${at(c - 5, 5)}L${at(c + 5, -5)}`}
          className="cross"
        />
      </g>
    );
  }
  return (
    <g className={`law-${props.kind}`}>
      <path d={`M${at(Math.min(11, end - 9))}L${at(end - 7)}`} />
      <path d={`M${at(end)}L${at(end - 10, 7)}L${at(end - 10, -7)}z`} className="head" />
    </g>
  );
}

/** The picture of a special law. Decorative: its name and description are always beside it. */
export function LawIcon({ id }: { readonly id: string }) {
  const art = LAW_ART[id];
  if (!art) return null;
  const squares = Array.from({ length: 16 }, (_, i) => [i % 4, Math.floor(i / 4)] as const);
  return (
    <svg className="law-icon" viewBox="0 0 100 100" aria-hidden="true" focusable="false">
      {squares.map(([x, y]) => (
        <rect
          key={`${x}${y}`}
          x={x * 25}
          y={y * 25}
          width="25"
          height="25"
          className={(x + y) % 2 === 0 ? 'light' : 'dark'}
        />
      ))}
      {art.glow?.map(([x, y]) => (
        <rect key={`${x}${y}`} x={x * 25} y={y * 25} width="25" height="25" className="glow" />
      ))}
      {art.closed?.map(([x, y]) => (
        <g key={`${x}${y}`} className="closed">
          <rect x={x * 25} y={y * 25} width="25" height="25" />
          <path d={`M${x * 25 + 7} ${y * 25 + 7}l11 11m0-11l-11 11`} />
        </g>
      ))}
      {art.border && <path d="M0 50H100" className="border" />}
      {art.pieces.map(([p, x, y]) => (
        <g
          key={`${x}${y}`}
          className={`piece-art ${p[0]}`}
          transform={`translate(${x * 25} ${y * 25 - 0.5}) scale(0.25)`}
        >
          <PieceShapes type={p[1] as PieceType} />
        </g>
      ))}
      {(['ban', 'move', 'take'] as const).map((kind) =>
        art[kind]?.map((a) => <Arrow key={`${kind}${a.join()}`} at={a} kind={kind} />),
      )}
      {art.shield?.map(([x, y]) => (
        <path
          key={`${x}${y}`}
          className="shield"
          d={`M${x * 25 + 19} ${y * 25 + 11}l6 2v5c0 4-3 6-6 7.5c-3-1.5-6-3.5-6-7.5v-5z`}
        />
      ))}
      {art.lock?.map(([x, y]) => (
        <g key={`${x}${y}`} className="lock" transform={`translate(${x * 25 + 13} ${y * 25 + 10})`}>
          <path d="M3 7v-2a3.5 3.5 0 0 1 7 0v2" fill="none" />
          <rect x="0" y="6.5" width="13" height="9.5" rx="1.5" />
        </g>
      ))}
      {art.win && (
        <path
          className="win"
          transform={`translate(${mid(art.win[0]) + 7} ${mid(art.win[1]) - 7})`}
          d="M0-9l2.6 5.8 6.3.7-4.7 4.2 1.3 6.2L0 4.8l-5.5 3.1 1.3-6.2-4.7-4.2 6.3-.7z"
        />
      )}
    </svg>
  );
}
