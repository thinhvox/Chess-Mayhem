import type { Color } from '@chess/engine';
import { useMemo, useState, type DragEvent } from 'react';
import { useTranslation } from 'react-i18next';
import { isLightSquare, piecesOf, squaresFor, type PieceType } from '../board/fen.js';
import { PieceIcon } from './PieceIcon.js';

export interface BoardProps {
  readonly fen: string;
  readonly orientation: Color;
  /** Legal moves of the side to move, in UCI; empty when the player may not move now. */
  readonly legalMoves: readonly string[];
  readonly lastMove: string | null;
  readonly checkedSquare: string | null;
  onMove(uci: string): void;
}

const PROMOTIONS: readonly PieceType[] = ['q', 'r', 'b', 'n'];

/** Click a piece then a square, or drag it (FR: click or drag-and-drop). */
export function Board(props: BoardProps) {
  const { t } = useTranslation();
  const [selected, setSelected] = useState<string | null>(null);
  const [promotion, setPromotion] = useState<{ from: string; to: string } | null>(null);
  const pieces = useMemo(() => piecesOf(props.fen), [props.fen]);
  const squares = useMemo(() => squaresFor(props.orientation), [props.orientation]);
  // Coordinates beside the board. Hidden from screen readers: every square is already labelled.
  const ranks = squares.filter((_, i) => i % 8 === 0).map((sq) => sq[1]!);
  const files = squares.slice(-8).map((sq) => sq[0]!);

  const movesFrom = (sq: string) => props.legalMoves.filter((m) => m.startsWith(sq));
  const targets = new Set(selected ? movesFrom(selected).map((m) => m.slice(2, 4)) : []);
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
    setPromotion(null);
    if (selected && tryMove(selected, sq)) return;
    setSelected(selected !== sq && movesFrom(sq).length > 0 ? sq : null);
  };

  const onDragStart = (e: DragEvent, sq: string) => {
    if (movesFrom(sq).length === 0) return e.preventDefault();
    e.dataTransfer.setData('text/plain', sq);
    setSelected(sq);
  };

  const onDrop = (e: DragEvent, sq: string) => {
    e.preventDefault();
    const from = e.dataTransfer.getData('text/plain') || selected;
    if (from) tryMove(from, sq);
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
        <div className="board" role="grid" aria-label={t('web.board.label')}>
          {squares.map((sq) => {
            const piece = pieces.get(sq);
            const classes = [
              'square',
              isLightSquare(sq) ? 'light' : 'dark',
              sq === selected && 'selected',
              targets.has(sq) && (piece ? 'target capture' : 'target'),
              last.includes(sq) && 'last',
              sq === props.checkedSquare && 'check',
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
                draggable={piece !== undefined && movesFrom(sq).length > 0}
                onDragStart={(e) => onDragStart(e, sq)}
                onDragOver={(e) => targets.has(sq) && e.preventDefault()}
                onDrop={(e) => onDrop(e, sq)}
              >
                {piece && <PieceIcon color={piece.color} type={piece.type} />}
              </button>
            );
          })}
        </div>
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
