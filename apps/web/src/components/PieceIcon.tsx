import type { Color } from '@chess/engine';
import type { PieceStyle } from '@chess/shared';
import { useSyncExternalStore } from 'react';
import { appearance } from '../appearance.js';
import type { PieceType } from '../board/fen.js';

interface Shape {
  /** Filled outlines, on a 100 × 100 canvas. */
  readonly body: readonly string[];
  /** Detail strokes drawn over the body. */
  readonly lines?: readonly string[];
  /** Filled circles behind the body: [cx, cy, r]. */
  readonly balls?: readonly (readonly [number, number, number])[];
  readonly eye?: readonly [number, number, number];
}

const WIDE_BASE = 'M21 74h58a4 4 0 0 1 4 4v8a3 3 0 0 1-3 3h-60a3 3 0 0 1-3-3v-8a4 4 0 0 1 4-4z';
const NARROW_BASE = 'M25 74h50a4 4 0 0 1 4 4v8a3 3 0 0 1-3 3h-52a3 3 0 0 1-3-3v-8a4 4 0 0 1 4-4z';

/** Drawn for this project (no third-party artwork, so no license to track). */
const SHAPES: Record<PieceType, Shape> = {
  p: {
    body: [
      'M50 17a14 14 0 0 1 9 24.7c-1 .8-1 1.3 0 1.3h5a3.5 3.5 0 0 1 0 7h-5.5c1 11 5 18 11.5 24h-40c6.5-6 10.5-13 11.5-24h-5.5a3.5 3.5 0 0 1 0-7h5c1 0 1-.5 0-1.3a14 14 0 0 1 9-24.7z',
      NARROW_BASE,
    ],
  },
  r: {
    body: ['M24 14h12v8h8v-8h12v8h8v-8h12v20l-8 7v26l6 7h-48l6-7v-26l-8-7z', WIDE_BASE],
    lines: ['M33 41h34', 'M33 66h34'],
  },
  n: {
    body: [
      'M43 21l3-11 9 9c18 4 27 21 25 55h-49c0-13 5-20 14-28-6 1-9 3-12 7-3 4-8 5-12 2-4-3-4-7-1-11l10-15c2-4 6-7 13-8z',
      WIDE_BASE,
    ],
    lines: ['M60 28c8 8 11 20 10 38'],
    eye: [42, 32, 3.2],
  },
  b: {
    body: [
      'M50 8a6 6 0 0 1 4 10.5c10 7 17 17 17 27 0 8-4 14-10 18l5 10.5h-32l5-10.5c-6-4-10-10-10-18 0-10 7-20 17-27a6 6 0 0 1 4-10.5z',
      NARROW_BASE,
    ],
    lines: ['M50 31v20', 'M40 41h20', 'M38 63.5h24'],
  },
  q: {
    body: ['M15 26l14 19 5-28 16 25 16-25 5 28 14-19-10 41 3 7h-56l3-7z', WIDE_BASE],
    lines: ['M26 65h48'],
    balls: [
      [15, 23, 5.5],
      [34, 14, 5.5],
      [66, 14, 5.5],
      [85, 23, 5.5],
    ],
  },
  k: {
    body: [
      'M46 6h8v7h7v8h-7v9h-8v-9h-7v-8h7z',
      'M50 38c5-10 14-12 22-10 11 3 15 14 9 24l-8 14 3 8h-52l3-8-8-14c-6-10-2-21 9-24 8-2 17 0 22 10z',
      WIDE_BASE,
    ],
    lines: ['M50 40v24', 'M28 65h44'],
  },
};

/** The "modern" style: plain geometric shapes. */
const MODERN: Record<PieceType, Shape> = {
  p: { body: ['M50 46l19 40h-38z'], balls: [[50, 34, 15]] },
  r: { body: ['M27 16h46v22h-9v48h-28v-48h-9z'], lines: ['M42 16v11', 'M58 16v11'] },
  n: { body: ['M36 86v-26l-14-8 24-36 28 16v54z'], eye: [48, 36, 3.5] },
  b: { body: ['M50 12l21 38-10 36h-22l-10-36z'], lines: ['M50 32v18', 'M41 41h18'] },
  q: { body: ['M16 28l18 20 16-32 16 32 18-20-12 58h-44z'], lines: ['M31 72h38'] },
  k: {
    body: ['M44 8h12v9h9v11h-9v12h-12v-12h-9v-11h9z', 'M24 40h52l-9 46h-34z'],
    lines: ['M31 72h38'],
  },
};

/** The outlines alone, on a 100 × 100 canvas: for use inside another drawing. */
export function PieceShapes(props: { readonly type: PieceType; readonly look?: PieceStyle }) {
  const shape = (props.look === 'modern' ? MODERN : SHAPES)[props.type];
  return (
    <>
      {shape.balls?.map(([cx, cy, r]) => (
        <circle key={cx} cx={cx} cy={cy} r={r} />
      ))}
      {shape.body.map((d) => (
        <path key={d} d={d} />
      ))}
      {shape.lines?.map((d) => (
        <path key={d} d={d} className="detail" />
      ))}
      {shape.eye && <circle className="eye" cx={shape.eye[0]} cy={shape.eye[1]} r={shape.eye[2]} />}
    </>
  );
}

/** One chess piece as an SVG. Decorative: the element around it carries the accessible name. */
export function PieceIcon({
  color,
  type,
  look,
}: {
  readonly color: Color;
  readonly type: PieceType;
  /** A style other than the user's own, for previews. */
  readonly look?: PieceStyle;
}) {
  const own = useSyncExternalStore(appearance.subscribe, appearance.get).pieceStyle;
  const style = look ?? own;
  return (
    <svg
      className={`piece piece-art ${color} look-${style}`}
      viewBox="0 0 100 100"
      aria-hidden="true"
      focusable="false"
    >
      <PieceShapes type={type} look={style} />
    </svg>
  );
}
