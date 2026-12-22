import { acceptsDraw, chooseMove, chooseVote, replayGame } from '@chess/engine';
import type { AiAnswer, AiRequest } from './service.js';

/** The AI's decision for one request (runs inside the worker thread). */
export function think(req: AiRequest): AiAnswer {
  const game = replayGame(req.options, req.commands);
  const opts = { seed: req.seed, now: () => performance.now(), thinkMs: req.thinkMs };
  switch (req.kind) {
    case 'move':
      return { kind: 'move', uci: chooseMove(game, req.level, opts).uci };
    case 'vote':
      return { kind: 'vote', lawId: chooseVote(game, req.color, req.level, opts) };
    case 'draw':
      return { kind: 'draw', accept: acceptsDraw(game, req.color, req.level, opts) };
  }
}
