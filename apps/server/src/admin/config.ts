import { eq } from 'drizzle-orm';
import { DEFAULT_SYSTEM_CONFIG, type SystemConfig } from '@chess/shared';
import type { Db } from '../db/client.js';
import { systemSettings } from '../db/schema.js';

const KEY = 'config';

/** Reads the Admin settings (PLAN-M7 F-06); missing fields take their defaults. */
export async function loadConfig(db: Db): Promise<SystemConfig> {
  const [row] = await db.select().from(systemSettings).where(eq(systemSettings.key, KEY));
  const stored = (row?.value ?? {}) as Partial<SystemConfig>;
  return { ...DEFAULT_SYSTEM_CONFIG, ...stored };
}

export async function saveConfig(db: Db, config: SystemConfig, now: number): Promise<void> {
  const value = config as unknown as Record<string, unknown>;
  await db
    .insert(systemSettings)
    .values({ key: KEY, value, updatedAt: new Date(now) })
    .onConflictDoUpdate({ target: systemSettings.key, set: { value, updatedAt: new Date(now) } });
}
