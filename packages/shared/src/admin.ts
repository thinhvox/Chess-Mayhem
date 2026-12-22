import { z } from 'zod';

/** PLAN-M7 F-01. */
export const ROLES = ['player', 'moderator', 'admin'] as const;
export type Role = (typeof ROLES)[number];
/** What an Admin may allow each Moderator to do (never Admin rights). */
export const MOD_PERMISSIONS = ['reports', 'chat', 'restrict', 'rooms'] as const;
export type ModPermission = (typeof MOD_PERMISSIONS)[number];

export const MAINTENANCE_MODES = ['off', 'normal', 'full'] as const;
export type MaintenanceMode = (typeof MAINTENANCE_MODES)[number];

/** PLAN-M7 F-06: settings the Admin changes at run time. */
export interface SystemConfig {
  readonly maintenance: {
    /** normal = no new matches; full = only Admins can use the site (F-07). */
    readonly mode: MaintenanceMode;
    readonly notice: string;
  };
  /** Open reports about one player before they are flagged for review (F-03). */
  readonly reportThreshold: number;
  readonly spectatorDelaySec: number;
  readonly maxSpectators: number;
  /** 0 = keep forever. */
  readonly directChatRetentionDays: number;
  readonly matchChatRetentionDays: number;
  readonly analysisRetentionDays: number;
  /** Laws not offered in new matches (F-08). */
  readonly disabledLaws: readonly string[];
}

export const DEFAULT_SYSTEM_CONFIG: SystemConfig = {
  maintenance: { mode: 'off', notice: '' },
  reportThreshold: 3,
  spectatorDelaySec: 30,
  maxSpectators: 50,
  directChatRetentionDays: 0,
  matchChatRetentionDays: 0,
  analysisRetentionDays: 90,
  disabledLaws: [],
};

const days = z.number().int().min(0).max(3650);
export const systemConfigPatchSchema = z.strictObject({
  maintenance: z
    .strictObject({ mode: z.enum(MAINTENANCE_MODES), notice: z.string().max(500) })
    .optional(),
  reportThreshold: z.number().int().min(1).max(100).optional(),
  spectatorDelaySec: z.number().int().min(0).max(300).optional(),
  maxSpectators: z.number().int().min(1).max(1000).optional(),
  directChatRetentionDays: days.optional(),
  matchChatRetentionDays: days.optional(),
  analysisRetentionDays: days.optional(),
});
export type SystemConfigPatch = z.infer<typeof systemConfigPatchSchema>;

/** Public: maintenance notice and versions (`GET /status`). */
export interface StatusView {
  readonly maintenance: SystemConfig['maintenance'];
  readonly engineVersion: string;
  readonly appVersion: string;
}

export interface LawAdminView {
  readonly id: string;
  readonly rarity: string;
  readonly enabled: boolean;
}
export const lawTogglePatchSchema = z.strictObject({ enabled: z.boolean() });

export interface ChangelogEntry {
  readonly id: string;
  readonly version: string;
  readonly title: { readonly vi: string; readonly en: string };
  readonly body: { readonly vi: string; readonly en: string };
  readonly createdAt: string;
  readonly updatedAt: string;
}
const localized = (max: number) =>
  z.strictObject({ vi: z.string().min(1).max(max), en: z.string().min(1).max(max) });
export const changelogBodySchema = z.strictObject({
  version: z.string().min(1).max(32),
  title: localized(200),
  body: localized(5_000),
});
export type ChangelogBody = z.infer<typeof changelogBodySchema>;

export interface StaffView {
  readonly username: string;
  readonly role: Role;
  readonly permissions: readonly ModPermission[];
}
export const staffPatchSchema = z.strictObject({
  role: z.enum(['player', 'moderator']),
  permissions: z.array(z.enum(MOD_PERMISSIONS)).max(MOD_PERMISSIONS.length),
});

export interface AuditEntry {
  readonly id: number;
  readonly actor: string | null;
  readonly action: string;
  readonly target: string | null;
  readonly payload: Readonly<Record<string, unknown>>;
  readonly createdAt: string;
}
export const AUDIT_PAGE_SIZE = 50;

/** A user as the staff sees them. */
export interface AdminUserView {
  readonly username: string;
  readonly role: Role;
  readonly status: 'active' | 'locked' | 'deleted';
  readonly createdAt: string;
  readonly bot: boolean;
}
