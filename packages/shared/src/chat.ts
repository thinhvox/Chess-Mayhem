import { z } from 'zod';
import type { SocialUser } from './social.js';

/** PLAN-M6 E-06: text and Unicode emoji only, no images yet. */
export const CHAT_MAX_LENGTH = 500;
/** Constants for now; the admin panel (M7) may change them. */
export const CHAT_EDIT_WINDOW_MS = 15 * 60_000;
export const CHAT_RECALL_WINDOW_MS = 2 * 60_000;
export const CHAT_RATE = { max: 5, windowMs: 5_000 } as const;
export const CHAT_PAGE_SIZE = 50;

/** sent = stored; delivered = reached the recipient; read = the recipient opened it. */
export type ChatStatus = 'sent' | 'delivered' | 'read';

export interface ChatMessage {
  readonly id: string;
  readonly from: SocialUser;
  readonly to: SocialUser;
  /** Chat inside a match (players only); null for a direct message between friends. */
  readonly matchId: string | null;
  /** null once recalled (the original stays internal). */
  readonly text: string | null;
  readonly createdAt: string;
  readonly editedAt: string | null;
  readonly recalled: boolean;
  /** Removed by a moderator (PLAN-M7 F-04); the text is hidden. */
  readonly removed: boolean;
  readonly status: ChatStatus;
}

export interface ChatPage {
  /** Oldest first. */
  readonly messages: readonly ChatMessage[];
  /** Pass as `before` to get older messages; null when there are none. */
  readonly nextBefore: string | null;
}

export interface UnreadCount {
  readonly username: string;
  readonly count: number;
}

/** Removes control characters except the line break. */
function stripControl(s: string): string {
  return [...s]
    .filter((c) => {
      const code = c.charCodeAt(0);
      return c === '\n' || (code >= 32 && code !== 127);
    })
    .join('');
}

const text = z
  .string()
  .transform((s) => stripControl(s).trim())
  .pipe(z.string().min(1).max(CHAT_MAX_LENGTH));

export const sendChatBodySchema = z.union([
  z.strictObject({ to: z.string().min(1).max(64), text }),
  z.strictObject({ matchId: z.uuid(), text }),
]);
export const editChatBodySchema = z.strictObject({ text });
export const chatPageQuerySchema = z.object({ before: z.uuid().optional() });
export const typingPayloadSchema = z.union([
  z.strictObject({ to: z.string().min(1).max(64) }),
  z.strictObject({ matchId: z.uuid() }),
]);
export type SendChatBody = z.infer<typeof sendChatBodySchema>;
export type TypingPayload = z.infer<typeof typingPayloadSchema>;
