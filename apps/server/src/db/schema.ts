import { sql } from 'drizzle-orm';
import {
  bigint,
  boolean,
  index,
  integer,
  jsonb,
  pgTable,
  primaryKey,
  text,
  timestamp,
  uniqueIndex,
  uuid,
} from 'drizzle-orm/pg-core';

const ts = (name: string) => timestamp(name, { withTimezone: true, mode: 'date' });

/** No rating/ELO/XP/level columns, ever (CON-005). */
export const users = pgTable(
  'users',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    username: text('username').notNull(),
    passwordHash: text('password_hash').notNull(),
    role: text('role', { enum: ['player', 'moderator', 'admin'] })
      .notNull()
      .default('player'),
    status: text('status', { enum: ['active', 'locked', 'deleted'] })
      .notNull()
      .default('active'),
    createdAt: ts('created_at').notNull(),
    /** Computer opponents only (PLAN-M4 A-04): these accounts cannot log in. */
    botDifficulty: text('bot_difficulty', { enum: ['easy', 'medium', 'hard'] }),
    /** PLAN-M5 C-03: an id from the avatar library (AVATAR_IDS). */
    avatar: text('avatar').notNull().default('n-green'),
    /** PLAN-M5 C-04: who sees the match history and replays. */
    historyVisibility: text('history_visibility', { enum: ['private', 'public'] })
      .notNull()
      .default('private'),
    /** SPEC §64: how the board looks to this user (BOARD_THEMES, PIECE_STYLES). */
    boardTheme: text('board_theme').notNull().default('blue'),
    pieceStyle: text('piece_style').notNull().default('classic'),
  },
  // Usernames are unique regardless of case.
  (t) => [uniqueIndex('users_username_lower_idx').on(sql`lower(${t.username})`)],
);

/** `id` is the SHA-256 of the session token; the token itself is never stored. */
export const sessions = pgTable(
  'sessions',
  {
    id: text('id').primaryKey(),
    userId: uuid('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    createdAt: ts('created_at').notNull(),
    lastSeenAt: ts('last_seen_at').notNull(),
    expiresAt: ts('expires_at').notNull(),
    userAgent: text('user_agent'),
    ipHash: text('ip_hash'),
    revokedAt: ts('revoked_at'),
  },
  (t) => [index('sessions_user_idx').on(t.userId)],
);

/** Q-13: one-time recovery codes, stored as SHA-256 (random 50-bit codes). */
export const recoveryCodes = pgTable(
  'recovery_codes',
  {
    id: bigint('id', { mode: 'number' }).primaryKey().generatedAlwaysAsIdentity(),
    userId: uuid('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    codeHash: text('code_hash').notNull(),
    usedAt: ts('used_at'),
    createdAt: ts('created_at').notNull(),
  },
  (t) => [index('recovery_codes_user_idx').on(t.userId)],
);

export const loginAttempts = pgTable(
  'login_attempts',
  {
    id: bigint('id', { mode: 'number' }).primaryKey().generatedAlwaysAsIdentity(),
    /** Lower-cased username as typed (the account may not exist). */
    username: text('username').notNull(),
    ipHash: text('ip_hash').notNull(),
    success: boolean('success').notNull(),
    createdAt: ts('created_at').notNull(),
  },
  (t) => [
    index('login_attempts_username_idx').on(t.username, t.createdAt),
    index('login_attempts_ip_idx').on(t.ipHash, t.createdAt),
  ],
);

export const rooms = pgTable('rooms', {
  id: uuid('id').primaryKey().defaultRandom(),
  code: text('code').notNull().unique(),
  hostId: uuid('host_id')
    .notNull()
    .references(() => users.id),
  timeInitialMs: integer('time_initial_ms').notNull(),
  incrementMs: integer('increment_ms').notNull(),
  colorPref: text('color_pref', { enum: ['white', 'black', 'random'] }).notNull(),
  laws: boolean('laws').notNull(),
  /** PLAN-M7 F-10: who may watch the match made from this room. */
  privacy: text('privacy', { enum: ['public', 'friends', 'private'] })
    .notNull()
    .default('friends'),
  status: text('status', { enum: ['open', 'started', 'closed'] })
    .notNull()
    .default('open'),
  matchId: uuid('match_id'),
  createdAt: ts('created_at').notNull(),
  expiresAt: ts('expires_at').notNull(),
});

export const matches = pgTable(
  'matches',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    mode: text('mode', { enum: ['friend', 'random', 'ai'] }).notNull(),
    whiteId: uuid('white_id')
      .notNull()
      .references(() => users.id),
    blackId: uuid('black_id')
      .notNull()
      .references(() => users.id),
    timeControl: jsonb('time_control')
      .$type<{ initialMs: number; incrementMs: number }>()
      .notNull(),
    engineVersion: text('engine_version').notNull(),
    /** Law options as given to the engine (without the seed); null = no special laws. */
    lawConfig: jsonb('law_config').$type<Record<string, unknown> | null>(),
    /** Secret until the match ends (D-014). */
    rngSeed: bigint('rng_seed', { mode: 'number' }).notNull(),
    /** PLAN-M7 F-10: who may watch. Matches made before M7 stay private. */
    privacy: text('privacy', { enum: ['public', 'friends', 'private'] })
      .notNull()
      .default('private'),
    status: text('status', { enum: ['active', 'finished', 'cancelled'] })
      .notNull()
      .default('active'),
    result: text('result', { enum: ['1-0', '0-1', '1/2-1/2'] }),
    endReason: text('end_reason'),
    /** Server time the match was created; the engine's clock starts from it. */
    createdAt: ts('created_at').notNull(),
    endedAt: ts('ended_at'),
  },
  (t) => [index('matches_status_idx').on(t.status)],
);

/** Small server-wide values (ARCHITECTURE §7); M3 stores the heartbeat (P-01). */
export const systemSettings = pgTable('system_settings', {
  key: text('key').primaryKey(),
  value: jsonb('value').$type<Record<string, unknown>>().notNull(),
  updatedAt: ts('updated_at').notNull(),
});

/**
 * Append-only log, written before anything is sent to clients (NFR-020). `seq` = the `seq` of
 * the MatchState broadcast for this change.
 */
export const matchEvents = pgTable(
  'match_events',
  {
    matchId: uuid('match_id')
      .notNull()
      .references(() => matches.id, { onDelete: 'cascade' }),
    seq: integer('seq').notNull(),
    eventId: uuid('event_id').notNull().unique().defaultRandom(),
    type: text('type').notNull(),
    payload: jsonb('payload').$type<Record<string, unknown>>().notNull(),
    actorId: uuid('actor_id'),
    clientActionId: text('client_action_id'),
    serverTime: ts('server_time').notNull(),
  },
  (t) => [
    primaryKey({ columns: [t.matchId, t.seq] }),
    uniqueIndex('match_events_action_idx')
      .on(t.matchId, t.clientActionId)
      .where(sql`${t.clientActionId} is not null`),
  ],
);

/**
 * PLAN-M6 E-04: friends, one row per pair with `userLow` < `userHigh` (uuid order), so a pair
 * can only be stored once.
 */
export const friendships = pgTable(
  'friendships',
  {
    userLow: uuid('user_low')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    userHigh: uuid('user_high')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    createdAt: ts('created_at').notNull(),
  },
  (t) => [
    primaryKey({ columns: [t.userLow, t.userHigh] }),
    index('friendships_high_idx').on(t.userHigh),
  ],
);

/** PLAN-M6 E-04: pending friend requests; accepted, declined or cancelled ones are deleted. */
export const friendRequests = pgTable(
  'friend_requests',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    fromId: uuid('from_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    toId: uuid('to_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    createdAt: ts('created_at').notNull(),
    expiresAt: ts('expires_at').notNull(),
  },
  (t) => [
    uniqueIndex('friend_requests_pair_idx').on(t.fromId, t.toId),
    index('friend_requests_to_idx').on(t.toId),
  ],
);

/** PLAN-M6 E-05 (SPEC §34): `blockerId` blocked `blockedId`. Never shown to the blocked user. */
export const blocks = pgTable(
  'blocks',
  {
    blockerId: uuid('blocker_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    blockedId: uuid('blocked_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    createdAt: ts('created_at').notNull(),
  },
  (t) => [
    primaryKey({ columns: [t.blockerId, t.blockedId] }),
    index('blocks_blocked_idx').on(t.blockedId),
  ],
);

/** Internal audit log (SPEC §34: block/unblock events); never sent to clients. */
export const securityEvents = pgTable(
  'security_events',
  {
    id: bigint('id', { mode: 'number' }).primaryKey().generatedAlwaysAsIdentity(),
    userId: uuid('user_id').references(() => users.id, { onDelete: 'set null' }),
    type: text('type').notNull(),
    payload: jsonb('payload').$type<Record<string, unknown>>().notNull(),
    createdAt: ts('created_at').notNull(),
  },
  (t) => [index('security_events_user_idx').on(t.userId, t.createdAt)],
);

/**
 * PLAN-M6 E-06: chat messages, direct (between friends, `matchId` null) or inside a match
 * (between its two players). A recalled message keeps its text internally.
 */
export const messages = pgTable(
  'messages',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    senderId: uuid('sender_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    recipientId: uuid('recipient_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    matchId: uuid('match_id').references(() => matches.id, { onDelete: 'cascade' }),
    body: text('body').notNull(),
    createdAt: ts('created_at').notNull(),
    editedAt: ts('edited_at'),
    recalledAt: ts('recalled_at'),
    deliveredAt: ts('delivered_at'),
    readAt: ts('read_at'),
    /** Removed by a moderator (PLAN-M7 F-04): hidden from players, kept for review. */
    removedAt: ts('removed_at'),
    removedBy: uuid('removed_by'),
  },
  (t) => [
    index('messages_pair_idx').on(t.senderId, t.recipientId, t.createdAt),
    index('messages_recipient_idx').on(t.recipientId, t.readAt),
    index('messages_match_idx').on(t.matchId, t.createdAt),
  ],
);

/** Earlier versions of edited messages (internal, for moderation in M7). */
export const messageEdits = pgTable(
  'message_edits',
  {
    id: bigint('id', { mode: 'number' }).primaryKey().generatedAlwaysAsIdentity(),
    messageId: uuid('message_id')
      .notNull()
      .references(() => messages.id, { onDelete: 'cascade' }),
    body: text('body').notNull(),
    editedAt: ts('edited_at').notNull(),
  },
  (t) => [index('message_edits_message_idx').on(t.messageId)],
);

/** PLAN-M7 F-01: what each Moderator may do (an Admin needs no rows). */
export const moderatorPermissions = pgTable(
  'moderator_permissions',
  {
    userId: uuid('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    permission: text('permission').notNull(),
  },
  (t) => [primaryKey({ columns: [t.userId, t.permission] })],
);

/**
 * PLAN-M7 F-02: append-only log of staff actions and configuration changes. A database trigger
 * refuses UPDATE and DELETE (migration 0006).
 */
export const auditLog = pgTable(
  'audit_log',
  {
    id: bigint('id', { mode: 'number' }).primaryKey().generatedAlwaysAsIdentity(),
    // No ON DELETE action: users are anonymised, never deleted, and the log is append-only.
    actorId: uuid('actor_id').references(() => users.id),
    action: text('action').notNull(),
    targetId: uuid('target_id'),
    payload: jsonb('payload').$type<Record<string, unknown>>().notNull(),
    createdAt: ts('created_at').notNull(),
  },
  (t) => [index('audit_log_created_idx').on(t.createdAt)],
);

/** PLAN-M7 F-09: changelog entries in both languages. */
export const changelog = pgTable('changelog', {
  id: uuid('id').primaryKey().defaultRandom(),
  version: text('version').notNull(),
  titleVi: text('title_vi').notNull(),
  titleEn: text('title_en').notNull(),
  bodyVi: text('body_vi').notNull(),
  bodyEn: text('body_en').notNull(),
  createdAt: ts('created_at').notNull(),
  updatedAt: ts('updated_at').notNull(),
});

/** PLAN-M7 F-03: player reports. At most one open report per reporter and target. */
export const reports = pgTable(
  'reports',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    reporterId: uuid('reporter_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    targetId: uuid('target_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    matchId: uuid('match_id').references(() => matches.id, { onDelete: 'set null' }),
    reason: text('reason').notNull(),
    note: text('note'),
    status: text('status', { enum: ['open', 'resolved', 'dismissed'] })
      .notNull()
      .default('open'),
    createdAt: ts('created_at').notNull(),
    resolvedBy: uuid('resolved_by').references(() => users.id),
    resolvedAt: ts('resolved_at'),
    resolution: text('resolution'),
  },
  (t) => [
    uniqueIndex('reports_open_pair_idx')
      .on(t.reporterId, t.targetId)
      .where(sql`${t.status} = 'open'`),
    index('reports_target_idx').on(t.targetId, t.status),
  ],
);

/** PLAN-M7 F-04: warnings and restrictions. In force while not lifted and not ended. */
export const sanctions = pgTable(
  'sanctions',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    userId: uuid('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    type: text('type', { enum: ['warning', 'chat_mute', 'suspension', 'ban'] }).notNull(),
    reason: text('reason').notNull(),
    createdBy: uuid('created_by').references(() => users.id),
    createdAt: ts('created_at').notNull(),
    endsAt: ts('ends_at'),
    appealDeadline: ts('appeal_deadline').notNull(),
    liftedAt: ts('lifted_at'),
    liftedBy: uuid('lifted_by').references(() => users.id),
    liftReason: text('lift_reason'),
  },
  (t) => [index('sanctions_user_idx').on(t.userId)],
);

/** PLAN-M7 F-05: one appeal per sanction; only an Admin decides. */
export const appeals = pgTable('appeals', {
  id: uuid('id').primaryKey().defaultRandom(),
  sanctionId: uuid('sanction_id')
    .notNull()
    .unique()
    .references(() => sanctions.id, { onDelete: 'cascade' }),
  userId: uuid('user_id')
    .notNull()
    .references(() => users.id, { onDelete: 'cascade' }),
  text: text('text').notNull(),
  status: text('status', { enum: ['open', 'accepted', 'rejected'] })
    .notNull()
    .default('open'),
  createdAt: ts('created_at').notNull(),
  decidedBy: uuid('decided_by').references(() => users.id),
  decidedAt: ts('decided_at'),
  decision: text('decision'),
});

/** PLAN-M7 F-11: the latest analysis of each level for a match. */
export const analyses = pgTable(
  'analyses',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    matchId: uuid('match_id')
      .notNull()
      .references(() => matches.id, { onDelete: 'cascade' }),
    level: text('level', { enum: ['basic', 'advanced', 'deep'] }).notNull(),
    requestedBy: uuid('requested_by').references(() => users.id, { onDelete: 'set null' }),
    status: text('status', { enum: ['queued', 'running', 'done', 'failed', 'cancelled'] })
      .notNull()
      .default('queued'),
    result: jsonb('result'),
    engineVersion: text('engine_version').notNull(),
    createdAt: ts('created_at').notNull(),
    finishedAt: ts('finished_at'),
  },
  (t) => [uniqueIndex('analyses_match_level_idx').on(t.matchId, t.level)],
);
