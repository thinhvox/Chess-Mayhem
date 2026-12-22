import type { ActiveLaw, Color, LawEvent } from '@chess/engine';
import { z } from 'zod';
import type { AvatarId } from './account.js';
import type { Relation } from './social.js';
import type { TimeControlInput } from './rest.js';

/** PLAN-M5 C-05: wins / losses / draws only (no rating, XP, level or achievements). */
export interface RecordCounts {
  readonly wins: number;
  readonly losses: number;
  readonly draws: number;
}

export interface ProfileView {
  readonly username: string;
  readonly avatar: AvatarId;
  readonly joinedAt: string;
  /** Whether other players may see the match history and replays (C-04). */
  readonly historyPublic: boolean;
  /** Finished matches only; cancelled ones never count. */
  readonly stats: { readonly vsPeople: RecordCounts; readonly vsComputer: RecordCounts };
  /** PLAN-M6 E-04. */
  readonly relation: Relation;
}

export const HISTORY_PAGE_SIZE = 20;
export const historyQuerySchema = z.object({
  page: z.coerce.number().int().min(1).max(10_000).default(1),
});

export interface OpponentView {
  readonly username: string;
  readonly bot: 'easy' | 'medium' | 'hard' | null;
}

export interface MatchHistoryItem {
  readonly id: string;
  readonly mode: 'friend' | 'random' | 'ai';
  /** The profile owner's colour. */
  readonly color: Color;
  readonly opponent: OpponentView;
  readonly status: 'finished' | 'cancelled';
  readonly result: '1-0' | '0-1' | '1/2-1/2' | null;
  readonly endReason: string | null;
  readonly laws: boolean;
  readonly timeControl: TimeControlInput;
  readonly moves: number;
  readonly startedAt: string;
  readonly endedAt: string | null;
}

export interface MatchHistoryPage {
  readonly items: readonly MatchHistoryItem[];
  readonly page: number;
  readonly pageSize: number;
  readonly total: number;
}

export interface ReplayMove {
  readonly ply: number;
  readonly color: Color;
  readonly uci: string;
  readonly san: string;
  readonly fenAfter: string;
  readonly spentMs: number | null;
  /** Match time of the move, in ms since the match was created. */
  readonly atMs: number;
  /** Laws in force and the announced law right after this move. */
  readonly activeLaws: readonly ActiveLaw[];
  readonly pendingLaw: {
    readonly id: string;
    readonly activatesAfterRound: number;
    readonly side?: 'w';
  } | null;
}

/** Non-law events of a replay; `ply` = moves played when it happened. */
export type ReplayEvent =
  | {
      readonly type: 'draw_offer' | 'draw_accept' | 'draw_decline' | 'resign';
      readonly ply: number;
      readonly color: Color;
    }
  | { readonly type: 'cancelled'; readonly ply: number; readonly reason: string };

export type PieceType = 'p' | 'n' | 'b' | 'r' | 'q' | 'k';

export interface ReplayStats {
  readonly totalMoves: number;
  /** From the match creation to its end. */
  readonly durationMs: number | null;
  /** Total thinking time of each side. */
  readonly thinkMs: { readonly w: number; readonly b: number };
  /** Pieces captured BY each side. */
  readonly captured: { readonly w: readonly PieceType[]; readonly b: readonly PieceType[] };
  /** Laws that took effect, in order. */
  readonly lawsUsed: readonly string[];
}

/** PLAN-M5 C-09: rebuilt on the server from the event log; the RNG seed is never included. */
export interface ReplayView {
  readonly id: string;
  readonly mode: 'friend' | 'random' | 'ai';
  readonly white: OpponentView;
  readonly black: OpponentView;
  readonly status: 'finished' | 'cancelled';
  readonly result: '1-0' | '0-1' | '1/2-1/2' | null;
  readonly endReason: string | null;
  readonly timeControl: TimeControlInput;
  readonly laws: boolean;
  readonly startFen: string;
  readonly moves: readonly ReplayMove[];
  readonly lawEvents: readonly LawEvent[];
  readonly events: readonly ReplayEvent[];
  readonly stats: ReplayStats;
}
