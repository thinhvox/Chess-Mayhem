import { z } from 'zod';

/** PLAN-M7 F-03. */
export const REPORT_REASONS = ['cheating', 'abuse', 'spam', 'inappropriate_name', 'other'] as const;
export type ReportReason = (typeof REPORT_REASONS)[number];
export const REPORT_NOTE_MAX = 500;

export const reportBodySchema = z.strictObject({
  username: z.string().min(1).max(64),
  reason: z.enum(REPORT_REASONS),
  note: z.string().max(REPORT_NOTE_MAX).optional(),
  matchId: z.uuid().optional(),
});
export type ReportBody = z.infer<typeof reportBodySchema>;

export type ReportStatus = 'open' | 'resolved' | 'dismissed';
export interface ReportView {
  readonly id: string;
  /** Shown to staff only; the reported player never learns who reported them. */
  readonly reporter: string;
  readonly target: string;
  readonly reason: ReportReason;
  readonly note: string | null;
  readonly matchId: string | null;
  readonly status: ReportStatus;
  readonly createdAt: string;
  readonly resolution: string | null;
}
export const resolveReportBodySchema = z.strictObject({
  status: z.enum(['resolved', 'dismissed']),
  note: z.string().max(REPORT_NOTE_MAX).optional(),
});
export interface FlaggedUser {
  readonly username: string;
  readonly openReports: number;
}

/** PLAN-M7 F-04. */
export const SANCTION_TYPES = ['warning', 'chat_mute', 'suspension', 'ban'] as const;
export type SanctionType = (typeof SANCTION_TYPES)[number];
/** F-05: days to appeal (the Admin may set a later deadline). */
export const APPEAL_WINDOW_DAYS = 14;

export const sanctionBodySchema = z.strictObject({
  username: z.string().min(1).max(64),
  type: z.enum(SANCTION_TYPES),
  reason: z.string().min(1).max(REPORT_NOTE_MAX),
  /** chat_mute and suspension need a duration; ban and warning have none. */
  hours: z
    .number()
    .int()
    .min(1)
    .max(24 * 365)
    .optional(),
});
export const liftSanctionBodySchema = z.strictObject({ reason: z.string().max(REPORT_NOTE_MAX) });
export const appealDeadlineBodySchema = z.strictObject({ deadline: z.iso.datetime() });

export type AppealStatus = 'open' | 'accepted' | 'rejected';
export interface AppealView {
  readonly id: string;
  readonly sanctionId: string;
  readonly username: string;
  readonly text: string;
  readonly status: AppealStatus;
  readonly createdAt: string;
  readonly decision: string | null;
}

export interface SanctionView {
  readonly id: string;
  readonly username: string;
  readonly type: SanctionType;
  readonly reason: string;
  readonly createdAt: string;
  /** null = no end (ban, warning). */
  readonly endsAt: string | null;
  readonly liftedAt: string | null;
  /** Still in force now. */
  readonly active: boolean;
  readonly appealDeadline: string;
  readonly appeal: AppealView | null;
}

export const appealBodySchema = z.strictObject({
  sanctionId: z.uuid(),
  text: z.string().min(1).max(2_000),
});
export const decideAppealBodySchema = z.strictObject({
  accept: z.boolean(),
  note: z.string().max(REPORT_NOTE_MAX).optional(),
});
