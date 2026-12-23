import type { Color } from '@chess/engine';
import type { Drawing } from '../board/annotations.js';
import { FILES } from '../board/fen.js';

/** Arrows and circles over the board, on an 8 × 8 canvas. */
export function Drawings(props: {
  readonly drawings: readonly Drawing[];
  readonly orientation: Color;
  /** A second look, for arrows that are not the user's own. */
  readonly className?: string;
}) {
  const centre = (square: string): [number, number] => {
    const file = FILES.indexOf(square[0]!);
    const rank = Number(square[1]);
    return props.orientation === 'w'
      ? [file + 0.5, 8 - rank + 0.5]
      : [7 - file + 0.5, rank - 1 + 0.5];
  };
  return (
    <svg
      className={`drawings ${props.className ?? ''}`}
      viewBox="0 0 8 8"
      aria-hidden="true"
      focusable="false"
    >
      {props.drawings.map((d) => {
        const [x1, y1] = centre(d.slice(0, 2));
        if (d.length === 2) return <circle key={d} cx={x1} cy={y1} r="0.44" />;
        const [x2, y2] = centre(d.slice(2, 4));
        const length = Math.hypot(x2 - x1, y2 - y1);
        const angle = (Math.atan2(y2 - y1, x2 - x1) * 180) / Math.PI;
        const tip = length - 0.12;
        return (
          <path
            key={d}
            transform={`translate(${x1} ${y1}) rotate(${angle.toFixed(2)})`}
            d={`M0.3-0.09H${tip - 0.38}V-0.26L${tip} 0L${tip - 0.38} 0.26V0.09H0.3z`}
          />
        );
      })}
    </svg>
  );
}
