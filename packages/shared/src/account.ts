import { z } from 'zod';
import { PASSWORD_MAX, USERNAME_MAX, passwordSchema } from './rest.js';

/** PLAN-M5 C-03: avatars come from a fixed library (piece × background); no uploads yet. */
export const AVATAR_PIECES = ['k', 'q', 'r', 'b', 'n', 'p'] as const;
export const AVATAR_TONES = ['green', 'blue'] as const;
export const AVATAR_IDS = AVATAR_TONES.flatMap((tone) =>
  AVATAR_PIECES.map((piece) => `${piece}-${tone}` as const),
);
export type AvatarId = (typeof AVATAR_IDS)[number];
export const DEFAULT_AVATAR: AvatarId = 'n-green';

/** PLAN-M5 C-04: who sees a player's match history and replays (default: only themselves). */
export const HISTORY_VISIBILITY = ['private', 'public'] as const;
export type HistoryVisibility = (typeof HISTORY_VISIBILITY)[number];

/** Board colours and piece styles (SPEC §64): cosmetic only, the first one is the default. */
export const BOARD_THEMES = ['blue', 'wood', 'green', 'gray', 'purple'] as const;
export type BoardTheme = (typeof BOARD_THEMES)[number];
export const PIECE_STYLES = ['classic', 'modern', 'royal'] as const;
export type PieceStyle = (typeof PIECE_STYLES)[number];

/** Q-13: one-time recovery codes given at registration. */
export const RECOVERY_CODE_COUNT = 10;
/** "abcde-fghij", "ABCDE FGHIJ"… → "ABCDEFGHIJ". */
export const normalizeRecoveryCode = (code: string): string =>
  code.toUpperCase().replace(/[\s-]/g, '');

export const recoverBodySchema = z.strictObject({
  username: z.string().min(1).max(USERNAME_MAX),
  code: z.string().min(1).max(32),
  newPassword: passwordSchema,
});
export const changePasswordBodySchema = z.strictObject({
  currentPassword: z.string().min(1).max(PASSWORD_MAX),
  newPassword: passwordSchema,
});
/** Sensitive actions (new recovery codes, account deletion) ask for the password again. */
export const passwordConfirmBodySchema = z.strictObject({
  password: z.string().min(1).max(PASSWORD_MAX),
});
export const settingsPatchSchema = z
  .strictObject({
    avatar: z.enum(AVATAR_IDS).optional(),
    historyVisibility: z.enum(HISTORY_VISIBILITY).optional(),
    boardTheme: z.enum(BOARD_THEMES).optional(),
    pieceStyle: z.enum(PIECE_STYLES).optional(),
  })
  .refine((v) => Object.values(v).some((x) => x !== undefined));

export type SettingsPatch = z.infer<typeof settingsPatchSchema>;

export interface AccountSettings {
  readonly avatar: AvatarId;
  readonly historyVisibility: HistoryVisibility;
  readonly boardTheme: BoardTheme;
  readonly pieceStyle: PieceStyle;
}

export interface SessionView {
  /** Opaque id (hash of the token; the token itself is never shown). */
  readonly id: string;
  readonly createdAt: number;
  readonly lastSeenAt: number;
  readonly userAgent: string | null;
  readonly current: boolean;
}
