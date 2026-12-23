import type { Color, MoveLabel } from '@chess/engine';
import {
  useMemo,
  useRef,
  useState,
  type CSSProperties,
  type DragEvent,
  type PointerEvent,
} from 'react';
import { useTranslation } from 'react-i18next';
import { LabelBadge } from '../analysis/MoveVerdict.js';
import { toggleDrawing, type Drawing } from '../board/annotations.js';
import { motionBetween, type Motion } from '../board/motion.js';
import { isLightSquare, piecesOf, squaresFor, type PieceType } from '../board/fen.js';
import type { Premove } from '../match/premove.js';
import { Drawings } from './Drawings.js';
import { PieceIcon } from './PieceIcon.js';

export interface BoardProps {
  readonly fen: string;
  readonly orientation: Color;
  /** Legal moves of the side to move, in UCI; empty when the player may not move now. */
  readonly legalMoves: readonly string[];
  readonly lastMove: string | null;
  readonly checkedSquare: string | null;
  onMove(uci: string): void;
  /** Set while the player may enter a premove: the colour whose pieces they may pick up. */
  readonly premoveColor?: Color | null;
  readonly premove?: Premove | null;
  onPremove?(premove: Premove | null): void;
  /** Drawing with the left button or a finger. The right button always draws. */
  readonly drawMode?: boolean;
  /** Analysis: an arrow for the better move (UCI) and a mark on one square. */
  readonly hint?: string | null;
  readonly mark?: { readonly square: string; readonly label: MoveLabel } | null;
}

const STILL: Motion = { slides: [], gone: [] };
const PROMOTIONS: readonly PieceType[] = ['q', 'r', 'b', 'n'];

/** Click a piece then a square, or drag it (FR: click or drag-and-drop). */
export function Board(props: BoardProps) {
  const { t } = useTranslation();
  const [selected, setSelected] = useState<string | null>(null);
  const [promotion, setPromotion] = useState<{ from: string; to: string } | null>(null);
  const [drawings, setDrawings] = useState<readonly Drawing[]>([]);
  /** The arrow being dragged out. */
  const [sketch, setSketch] = useState<{ from: string; to: string } | null>(null);
  const sketching = useRef(false);
  /** The move just made by dropping a piece: it is already there, so it must not slide again. */
  const [dropped, setDropped] = useState<string | null>(null);
  const [shown, setShown] = useState({ fen: props.fen, motion: STILL });
  if (shown.fen !== props.fen) {
    const motion = motionBetween(shown.fen, props.fen, props.lastMove);
    setShown({
      fen: props.fen,
      motion: { ...motion, slides: motion.slides.filter((s) => s.from + s.to !== dropped) },
    });
    setDropped(null);
  }
  const pieces = useMemo(() => piecesOf(props.fen), [props.fen]);
  const squares = useMemo(() => squaresFor(props.orientation), [props.orientation]);
  // Coordinates beside the board. Hidden from screen readers: every square is already labelled.
  const ranks = squares.filter((_, i) => i % 8 === 0).map((sq) => sq[1]!);
  const files = squares.slice(-8).map((sq) => sq[0]!);

  /** Where a piece slides in from, in squares on the screen; the animation itself is in CSS. */
  const slideOf = (sq: string): CSSProperties | undefined => {
    const slide = shown.motion.slides.find((s) => s.to === sq);
    if (!slide) return undefined;
    const [a, b] = [squares.indexOf(slide.from), squares.indexOf(sq)];
    return {
      '--dx': `${((a % 8) - (b % 8)) * 100}%`,
      '--dy': `${(Math.floor(a / 8) - Math.floor(b / 8)) * 100}%`,
    } as CSSProperties;
  };

  const movesFrom = (sq: string) => props.legalMoves.filter((m) => m.startsWith(sq));
  const targets = new Set(selected ? movesFrom(selected).map((m) => m.slice(2, 4)) : []);
  // During the opponent's turn any own piece can go anywhere: what is legal is only known later.
  const canPremove = (sq: string) =>
    props.premoveColor !== undefined &&
    props.premoveColor !== null &&
    pieces.get(sq)?.color === props.premoveColor;
  const canPick = (sq: string) => movesFrom(sq).length > 0 || canPremove(sq);
  const premoveSquares = props.premove ? [props.premove.from, props.premove.to] : [];
  const turn = props.fen.split(' ')[1] as Color;

  const tryMove = (from: string, to: string): boolean => {
    const options = props.legalMoves.filter((m) => m.slice(0, 4) === from + to);
    if (options.length === 0) return false;
    if (options.length > 1 || options[0]!.length === 5) setPromotion({ from, to });
    else props.onMove(options[0]!);
    setSelected(null);
    return true;
  };

  const onSquare = (sq: string) => {
    if (props.drawMode) return;
    setPromotion(null);
    setDrawings([]);
    if (selected && tryMove(selected, sq)) return;
    if (selected && selected !== sq && canPremove(selected) && !canPremove(sq)) {
      props.onPremove?.({ from: selected, to: sq });
      setSelected(null);
      return;
    }
    // Any other click takes a waiting premove back.
    if (props.premove) {
      props.onPremove?.(null);
      if (premoveSquares.includes(sq)) return setSelected(null);
    }
    setSelected(selected !== sq && canPick(sq) ? sq : null);
  };

  const onDragStart = (e: DragEvent, sq: string) => {
    if (props.drawMode || !canPick(sq)) return e.preventDefault();
    e.dataTransfer.setData('text/plain', sq);
    setSelected(sq);
  };

  const onDrop = (e: DragEvent, sq: string) => {
    e.preventDefault();
    const from = e.dataTransfer.getData('text/plain') || selected;
    setDrawings([]);
    if (!from || from === sq) return;
    if (tryMove(from, sq)) return setDropped(from + sq);
    // Dropping on an own piece is fine here: it premoves a recapture on that square.
    if (canPremove(from)) props.onPremove?.({ from, to: sq });
    setSelected(null);
  };

  const squareUnder = (e: PointerEvent): string | null =>
    document
      .elementFromPoint(e.clientX, e.clientY)
      ?.closest<HTMLElement>('[data-square]')
      ?.getAttribute('data-square') ?? null;
  const startSketch = (e: PointerEvent) => {
    if (e.button !== 2 && !(props.drawMode && e.button === 0)) return;
    const sq = squareUnder(e);
    if (!sq) return;
    sketching.current = true;
    setSketch({ from: sq, to: sq });
  };
  const moveSketch = (e: PointerEvent) => {
    if (!sketching.current) return;
    const sq = squareUnder(e);
    if (sq) setSketch((s) => s && (s.to === sq ? s : { ...s, to: sq }));
  };
  const endSketch = (e: PointerEvent) => {
    if (!sketching.current) return;
    sketching.current = false;
    const to = squareUnder(e);
    if (sketch && to) setDrawings((d) => toggleDrawing(d, sketch.from, to));
    setSketch(null);
  };
  const cancelSketch = () => {
    sketching.current = false;
    setSketch(null);
  };

  const last = props.lastMove ? [props.lastMove.slice(0, 2), props.lastMove.slice(2, 4)] : [];

  return (
    <div className="board-wrap">
      <div className="board-frame">
        <div className="ranks" aria-hidden="true">
          {ranks.map((r) => (
            <span key={r}>{r}</span>
          ))}
        </div>
        <div
          className={`board ${props.drawMode ? 'drawing' : ''}`}
          role="grid"
          aria-label={t('web.board.label')}
          onContextMenu={(e) => e.preventDefault()}
          onPointerDown={startSketch}
          onPointerMove={moveSketch}
          onPointerUp={endSketch}
          onPointerCancel={cancelSketch}
        >
          {squares.map((sq) => {
            const piece = pieces.get(sq);
            const slide = slideOf(sq);
            const gone = shown.motion.gone.find((g) => g.square === sq);
            const classes = [
              'square',
              isLightSquare(sq) ? 'light' : 'dark',
              sq === selected && 'selected',
              targets.has(sq) && (piece ? 'target capture' : 'target'),
              last.includes(sq) && 'last',
              sq === props.checkedSquare && 'check',
              premoveSquares.includes(sq) && 'premove',
            ].filter(Boolean);
            const label = piece
              ? t('web.board.square', {
                  square: sq,
                  piece: t(`web.pieces.${piece.color}${piece.type}`),
                })
              : t('web.board.empty', { square: sq });
            return (
              <button
                key={sq}
                type="button"
                className={classes.join(' ')}
                data-square={sq}
                aria-label={label}
                aria-pressed={sq === selected}
                onClick={() => onSquare(sq)}
                draggable={piece !== undefined && canPick(sq)}
                onDragStart={(e) => onDragStart(e, sq)}
                onDragOver={(e) =>
                  (targets.has(sq) || (selected !== null && canPremove(selected))) &&
                  e.preventDefault()
                }
                onDrop={(e) => onDrop(e, sq)}
              >
                {gone && (
                  // The key restarts the animation when another piece falls on the same square.
                  <span key={`gone ${props.fen}`} className="gone" aria-hidden="true">
                    <PieceIcon color={gone.piece.color} type={gone.piece.type} />
                  </span>
                )}
                {piece && slide && (
                  <span key={`slide ${props.fen}`} className="slide" style={slide}>
                    <PieceIcon color={piece.color} type={piece.type} />
                  </span>
                )}
                {piece && !slide && <PieceIcon color={piece.color} type={piece.type} />}
                {props.mark?.square === sq && <LabelBadge label={props.mark.label} />}
              </button>
            );
          })}
        </div>
        {props.hint && (
          <Drawings
            className="hint"
            drawings={[props.hint.slice(0, 4)]}
            orientation={props.orientation}
          />
        )}
        <Drawings
          drawings={
            sketch
              ? [...drawings, sketch.from === sketch.to ? sketch.from : sketch.from + sketch.to]
              : drawings
          }
          orientation={props.orientation}
        />
        {props.checkedSquare && (
          // The key restarts the animation for every new check.
          <div className="check-flash" key={props.fen} aria-hidden="true">
            <span>{t('web.match.check')}</span>
          </div>
        )}
        <div className="files" aria-hidden="true">
          {files.map((f) => (
            <span key={f}>{f}</span>
          ))}
        </div>
      </div>
      {promotion && (
        <div className="promotion" role="dialog" aria-label={t('web.board.promotion')}>
          <span>{t('web.board.promotion')}</span>
          {PROMOTIONS.map((p) => (
            <button
              key={p}
              type="button"
              aria-label={t(`web.pieces.${turn}${p}`)}
              onClick={() => {
                props.onMove(`${promotion.from}${promotion.to}${p}`);
                setPromotion(null);
              }}
            >
              <PieceIcon color={turn} type={p} />
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
