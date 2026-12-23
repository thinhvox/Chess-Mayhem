import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Board } from '../components/Board.js';
import { LawIcon } from '../laws/LawIcon.js';
import { hrefOf } from '../router.js';
import { play, playLaw } from '../sound.js';
import { LESSONS, gameOf, tryLesson } from '../tutorial/lessons.js';

const KEY = 'chess-mayhem.tutorial';
const readStep = (): number => {
  try {
    const n = Number(localStorage.getItem(KEY));
    return Number.isInteger(n) && n > 0 && n < LESSONS.length ? n : 0;
  } catch {
    return 0;
  }
};

interface Shown {
  readonly fen: string;
  readonly last: string | null;
  readonly checked: string | null;
}

/** Interactive tutorial (SPEC §68): read a page, make the move, go on. */
export default function TutorialPage() {
  const { t } = useTranslation();
  const [step, setStep] = useState(readStep);
  const [result, setResult] = useState<'todo' | 'solved' | 'wrong'>('todo');
  const [shown, setShown] = useState<Shown | null>(null);
  const [hint, setHint] = useState(false);
  const [voted, setVoted] = useState<string | null>(null);
  const lesson = LESSONS[step]!;
  const game = useMemo(() => gameOf(lesson), [lesson]);

  const go = (to: number) => {
    setStep(to);
    setResult('todo');
    setShown(null);
    setHint(false);
    setVoted(null);
    try {
      localStorage.setItem(KEY, String(to));
    } catch {
      // Private mode: the tutorial starts from the first page next time.
    }
  };
  const retry = () => {
    setResult('todo');
    setShown(null);
  };
  const onMove = (uci: string) => {
    const tried = tryLesson(lesson, uci);
    if (!tried) return;
    setHint(false);
    setShown({ fen: tried.game.fen, last: uci, checked: tried.game.checkedKingSquare() });
    setResult(tried.solved ? 'solved' : 'wrong');
    play(tried.solved ? 'win' : 'move');
  };

  const board = shown ?? (game && { fen: game.fen, last: null, checked: game.checkedKingSquare() });
  const waiting = (lesson.move !== undefined && result !== 'solved') || (lesson.vote && !voted);
  const text = `web.tutorial.lessons.${lesson.id}`;
  const lastPage = step === LESSONS.length - 1;

  return (
    <section className="tutorial" aria-labelledby="tutorial-title">
      <header>
        <p className="muted">
          {t(`web.tutorial.chapter.${lesson.chapter}`)}
          {' · '}
          {t('web.tutorial.step', { n: step + 1, total: LESSONS.length })}
        </p>
        <progress value={step + 1} max={LESSONS.length} aria-label={t('web.tutorial.progress')} />
      </header>
      <div className={board ? 'tutorial-body with-board' : 'tutorial-body'}>
        {board && game && (
          <div className="tutorial-board">
            <Board
              key={lesson.id}
              fen={board.fen}
              orientation="w"
              legalMoves={
                lesson.move && result === 'todo' ? game.legalMoves().map((m) => m.uci) : []
              }
              lastMove={board.last}
              checkedSquare={board.checked}
              hint={hint ? lesson.move! : null}
              onMove={onMove}
            />
          </div>
        )}
        <div className="card tutorial-text">
          <h1 id="tutorial-title">{t(`${text}.title`)}</h1>
          <p className="pre-line">{t(`${text}.body`)}</p>
          {lesson.law && (
            <div className="tutorial-law">
              <LawIcon id={lesson.law} />
              <div>
                <strong>{t(`laws.${lesson.law}.name`)}</strong>
                <p>{t(`laws.${lesson.law}.description`)}</p>
              </div>
            </div>
          )}
          {lesson.vote && (
            <ul className="vote-options">
              {lesson.vote.map((id) => (
                <li key={id} className={`vote-option ${voted === id ? 'mine' : ''}`}>
                  <LawIcon id={id} />
                  <div>
                    <strong>{t(`laws.${id}.name`)}</strong>
                    <p>{t(`laws.${id}.description`)}</p>
                  </div>
                  <button
                    type="button"
                    disabled={voted !== null}
                    onClick={() => {
                      setVoted(id);
                      playLaw(id);
                    }}
                  >
                    {t('web.vote.choose')}
                  </button>
                </li>
              ))}
            </ul>
          )}
          {lesson.move && <p className="tutorial-task">{t(`${text}.task`)}</p>}
          <div role="status" className="tutorial-result">
            {result === 'solved' && <p className="ok">{t('web.tutorial.solved')}</p>}
            {result === 'wrong' && <p className="error">{t('web.tutorial.wrong')}</p>}
            {voted && (
              <p className="ok">{t('web.tutorial.voted', { law: t(`laws.${voted}.name`) })}</p>
            )}
          </div>
          <div className="row">
            {result === 'wrong' && (
              <button type="button" className="primary" onClick={retry}>
                {t('web.tutorial.retry')}
              </button>
            )}
            {lesson.move && result === 'todo' && (
              <button type="button" aria-pressed={hint} onClick={() => setHint((h) => !h)}>
                {t('web.tutorial.hint')}
              </button>
            )}
          </div>
          {lastPage && (
            <div className="row">
              <a className="button primary" href={hrefOf({ name: 'lobby' })}>
                {t('web.tutorial.toLobby')}
              </a>
              <a className="button" href={hrefOf({ name: 'laws' })}>
                {t('web.tutorial.toLaws')}
              </a>
            </div>
          )}
          <nav className="tutorial-nav" aria-label={t('web.tutorial.pages')}>
            <button type="button" disabled={step === 0} onClick={() => go(step - 1)}>
              {t('web.tutorial.back')}
            </button>
            {lastPage ? (
              <button type="button" onClick={() => go(0)}>
                {t('web.tutorial.restart')}
              </button>
            ) : (
              <button
                type="button"
                className={waiting ? undefined : 'primary'}
                onClick={() => go(step + 1)}
              >
                {t(waiting ? 'web.tutorial.skip' : 'web.tutorial.next')}
              </button>
            )}
          </nav>
        </div>
      </div>
    </section>
  );
}
