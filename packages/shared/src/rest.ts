import { AI_LEVELS } from '@chess/engine';
import { z } from 'zod';
import { MATCH_PRIVACY, type MatchPrivacy } from './spectate.js';

/** REST API prefix (ARCHITECTURE §6). */
export const API_PREFIX = '/api/v1';

export const USERNAME_MIN = 3;
export const USERNAME_MAX = 20;
export const PASSWORD_MIN = 8;
/** Upper bound keeps Argon2 hashing cheap for attackers' oversized inputs. */
export const PASSWORD_MAX = 128;

/** Usernames of the computer opponents (PLAN-M4 A-04); nobody can register one. */
export const BOT_USERNAME_PREFIX = 'cpu_';

export const usernameSchema = z
  .string()
  .min(USERNAME_MIN)
  .max(USERNAME_MAX)
  .regex(/^[A-Za-z0-9_]+$/)
  .refine((s) => !s.toLowerCase().startsWith(BOT_USERNAME_PREFIX), { message: 'reserved' });

export const passwordSchema = z.string().min(PASSWORD_MIN).max(PASSWORD_MAX);

export const registerBodySchema = z.strictObject({
  username: usernameSchema,
  password: passwordSchema,
});
export type RegisterBody = z.infer<typeof registerBodySchema>;

/** Login does not re-check the password rules: a wrong password is just "invalid credentials". */
export const loginBodySchema = z.strictObject({
  username: z.string().min(1).max(USERNAME_MAX),
  password: z.string().min(1).max(PASSWORD_MAX),
});
export type LoginBody = z.infer<typeof loginBodySchema>;

export interface UserView {
  readonly id: string;
  readonly username: string;
  /** Only on the logged-in user's own view (`/me`, login): shows staff pages (PLAN-M7). */
  readonly role?: 'player' | 'moderator' | 'admin';
  /** Suspended or banned: may only read the notice and appeal (PLAN-M7 F-04, F-05). */
  readonly restricted?: boolean;
}

/** Time controls: base 1–180 min, increment 0–60 s, whole seconds. Online games are always timed. */
export const timeControlSchema = z.strictObject({
  initialMs: z
    .number()
    .int()
    .min(60_000)
    .max(180 * 60_000)
    .multipleOf(1_000),
  incrementMs: z.number().int().min(0).max(60_000).multipleOf(1_000),
});
export type TimeControlInput = z.infer<typeof timeControlSchema>;

/** Presets shown in the "create room" form (minutes + seconds). */
export const TIME_PRESETS: readonly TimeControlInput[] = [
  { initialMs: 3 * 60_000, incrementMs: 2_000 },
  { initialMs: 5 * 60_000, incrementMs: 0 },
  { initialMs: 10 * 60_000, incrementMs: 0 },
  { initialMs: 10 * 60_000, incrementMs: 5_000 },
  { initialMs: 15 * 60_000, incrementMs: 10_000 },
  { initialMs: 30 * 60_000, incrementMs: 0 },
];

export const COLOR_PREFS = ['white', 'black', 'random'] as const;
export type ColorPref = (typeof COLOR_PREFS)[number];

export const createRoomBodySchema = z.strictObject({
  timeControl: timeControlSchema,
  colorPref: z.enum(COLOR_PREFS),
  laws: z.boolean(),
  /** PLAN-M7 F-10: who may watch; default friends of either player. */
  privacy: z.enum(MATCH_PRIVACY).default('friends'),
});
export type CreateRoomBody = z.input<typeof createRoomBodySchema>;

export { AI_LEVELS };
export const aiLevelSchema = z.enum(AI_LEVELS);
/** A match against the computer starts at once (PLAN-M4 A-05). */
export const createAiMatchBodySchema = z.strictObject({
  level: aiLevelSchema,
  timeControl: timeControlSchema,
  colorPref: z.enum(COLOR_PREFS),
  laws: z.boolean(),
});
export type CreateAiMatchBody = z.infer<typeof createAiMatchBodySchema>;
/** Most unfinished matches against the computer one player may have at once. */
export const MAX_ACTIVE_AI_MATCHES = 3;

/** Room codes: 8 characters without look-alikes (no 0/O, 1/I/L, U). */
export const ROOM_CODE_ALPHABET = '23456789ABCDEFGHJKMNPQRSTVWXYZ';
export const ROOM_CODE_LENGTH = 8;
export const roomCodeSchema = z
  .string()
  .transform((s) => s.trim().toUpperCase())
  .pipe(z.string().regex(new RegExp(`^[${ROOM_CODE_ALPHABET}]{${ROOM_CODE_LENGTH}}$`)));

export const ROOM_STATUSES = ['open', 'started', 'closed'] as const;
export type RoomStatus = (typeof ROOM_STATUSES)[number];

/** An open room waits this long for an opponent. */
export const ROOM_TTL_MS = 2 * 60 * 60_000;

export interface RoomView {
  readonly code: string;
  readonly status: RoomStatus;
  readonly host: UserView;
  readonly timeControl: TimeControlInput;
  readonly colorPref: ColorPref;
  readonly laws: boolean;
  readonly privacy: MatchPrivacy;
  readonly matchId: string | null;
  readonly expiresAt: string;
}

export interface MatchSummary {
  readonly id: string;
  readonly white: UserView;
  readonly black: UserView;
  readonly status: 'active' | 'finished' | 'cancelled';
  readonly result: '1-0' | '0-1' | '1/2-1/2' | null;
  readonly endReason: string | null;
  readonly timeControl: TimeControlInput;
  readonly laws: boolean;
}
