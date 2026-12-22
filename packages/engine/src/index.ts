export { ENGINE_VERSION } from './version.js';
export { ENGINE_ERROR_CODES, EngineError, type EngineErrorCode } from './core/errors.js';
export { START_FEN, parseFen, toFen } from './core/fen.js';
export {
  DEFAULT_FIRST_MOVE_TIMEOUT_MS,
  Game,
  type ActionResult,
  type ActiveLaw,
  type LawEvent,
  type LawOptions,
  type EndReason,
  type GameOptions,
  type GameResult,
  type MoveRecord,
  type PieceOnBoard,
} from './core/game.js';
export {
  createClock,
  flagDeadline,
  flaggedSide,
  pauseClock,
  pressClock,
  remainingAt,
  resumeClock,
  startClock,
  stopClock,
  validateTimeControl,
  type ClockState,
  type Color,
  type TimeControl,
} from './core/clock.js';
export {
  generateLegalMoves,
  generatePseudoMoves,
  generateRuleMoves,
  hasLegalMove,
} from './core/movegen.js';
export type { LawWinReason, MaterialRule, RuleSet } from './core/ruleset.js';
export { LAW_CATALOG, LEGACY_LAW_IDS, catalogOf, getLaw } from './laws/catalog/index.js';
export { compileRules } from './laws/compile.js';
export { invariantViolations } from './laws/invariants.js';
export {
  bestCaptureGain,
  ineligibleReason,
  selectLaws,
  weightedSample,
  winningMoves,
  type IneligibleReason,
  type SelectionInput,
  type SelectionResult,
} from './laws/selection.js';
export {
  DEFAULT_RARITY_WEIGHTS,
  lawDescriptionKey,
  lawNameKey,
  type LawCategory,
  type LawDefinition,
  type LawEffects,
  type Rarity,
} from './laws/types.js';
export {
  castVote,
  resolveVote,
  voteComplete,
  type VoteError,
  type VoteOutcome,
  type VoteState,
} from './laws/vote.js';
export { createRng, type Rng } from './rng.js';
export { moveToSan, moveToUci, parseMove } from './core/notation.js';
export { perft, perftDivide, perftStats, type PerftStats } from './core/perft.js';
export {
  clonePosition,
  isAttacked,
  isInCheck,
  isSquareAttacked,
  makeMove,
  unmakeMove,
  type Move,
  type Position,
} from './core/position.js';
export {
  cannotCheckmate,
  isInsufficientMaterial,
  positionStatus,
  repetitionKey,
  type PositionStatus,
} from './core/rules.js';
export { applyCommand, replayGame, type GameCommand } from './core/replay.js';
export { gameSnapshot, type GameSnapshot } from './core/snapshot.js';
export {
  AI_LEVELS,
  LEVELS,
  acceptsDraw,
  chooseMove,
  chooseVote,
  type AiLevel,
  type AiMove,
  type AiOptions,
  type LevelConfig,
} from './ai/player.js';
export { evaluate, PIECE_VALUE } from './ai/evaluate.js';
export { MATE, search, type SearchLimits, type SearchResult } from './ai/search.js';
export {
  ANALYSIS_LEVELS,
  EXPLANATIONS,
  MOVE_LABELS,
  analyzeGame,
  labelOf,
  moveScore,
  type AnalysisLevel,
  type Explanation,
  type GameAnalysis,
  type MoveAnalysis,
  type MoveLabel,
} from './ai/analysis.js';
