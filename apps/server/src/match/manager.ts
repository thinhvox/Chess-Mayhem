import { eq } from 'drizzle-orm';
import { LAW_CATALOG, LEGACY_LAW_IDS, type GameOptions } from '@chess/engine';
import { matches } from '../db/schema.js';
import { MatchActor, type ActorDeps } from './actor.js';
import { readHeartbeat, writeHeartbeat } from './heartbeat.js';
import { loadMatch, type MatchRow } from './store.js';

/** Law settings stored with a new match: catalog pinned (PLAN-M6 E-02), D-021 C filter and B (alternating first mover) on. */
export function newLawConfig(disabled: readonly string[] = []): Record<string, unknown> {
  // PLAN-M7 F-08: laws the Admin disabled are not in the pinned catalog of new matches.
  return {
    catalogIds: LAW_CATALOG.map((l) => l.id).filter((id) => !disabled.includes(id)),
    balanceFilter: true,
    alternateFirstMover: true,
  };
}

/**
 * Engine options of a stored match (the seed stays on the server, D-014). Plain data only: the
 * options are also sent to the AI worker. Matches stored before E-02 use the ten M2 laws.
 */
export function gameOptionsOf(match: MatchRow): GameOptions {
  const config = match.lawConfig as { catalogIds?: string[] } | null;
  return {
    timeControl: match.timeControl,
    now: match.createdAt.getTime(),
    ...(config && {
      laws: { ...config, catalogIds: config.catalogIds ?? LEGACY_LAW_IDS, seed: match.rngSeed },
    }),
  };
}

/**
 * Keeps one actor per match in memory. A match not in memory (just created, or after a restart)
 * is rebuilt from its event log on first use.
 */
export class MatchManager {
  private readonly actors = new Map<string, MatchActor>();
  private readonly loading = new Map<string, Promise<MatchActor | null>>();
  private readonly deps: ActorDeps;
  private closed = false;

  constructor(deps: Omit<ActorDeps, 'evict'>) {
    this.deps = { ...deps, evict: (id) => this.evict(id) };
  }

  /** Whether the match is currently in memory. */
  has(matchId: string): boolean {
    return this.actors.has(matchId);
  }

  get(matchId: string): Promise<MatchActor | null> {
    if (this.closed) return Promise.resolve(null);
    const actor = this.actors.get(matchId);
    if (actor) return Promise.resolve(actor);
    let pending = this.loading.get(matchId);
    if (!pending) {
      pending = this.load(matchId)
        .then((loaded) => {
          if (!loaded) return null;
          void loaded.actor.start();
          return loaded.actor;
        })
        .finally(() => this.loading.delete(matchId));
      this.loading.set(matchId, pending);
    }
    return pending;
  }

  private async load(matchId: string): Promise<{ actor: MatchActor; lastActivity: number } | null> {
    const loaded = await loadMatch(this.deps.db, matchId);
    if (!loaded) return null;
    const actor = new MatchActor(
      this.deps,
      {
        id: matchId,
        white: loaded.white,
        black: loaded.black,
        options: gameOptionsOf(loaded.match),
      },
      loaded.events,
    );
    this.actors.set(matchId, actor);
    const last = loaded.events.at(-1)?.serverTime ?? loaded.match.createdAt;
    return { actor, lastActivity: last.getTime() };
  }

  /**
   * Server start (FR-214, P-01): rebuilds every unfinished match from its log. The time since
   * the old server's last heartbeat is an outage nobody is charged for. Must run before the new
   * server writes its first heartbeat. Returns the number of matches recovered.
   */
  async recoverAll(): Promise<number> {
    const { db, scheduler, log } = this.deps;
    const heartbeat = await readHeartbeat(db);
    const now = scheduler.now();
    const active = await db
      .select({ id: matches.id })
      .from(matches)
      .where(eq(matches.status, 'active'));
    for (const { id } of active) {
      if (this.actors.has(id)) continue;
      const loaded = await this.load(id);
      if (!loaded) continue;
      // Without a heartbeat (first start ever), the outage is counted from the last event.
      const aliveAt = heartbeat ?? loaded.lastActivity;
      const downMs = Math.max(0, now - Math.max(aliveAt, loaded.lastActivity));
      await loaded.actor.recover(downMs, aliveAt);
      await loaded.actor.start();
      log.info({ matchId: id, downMs }, 'match recovered');
    }
    await writeHeartbeat(db, now);
    return active.length;
  }

  private evict(matchId: string): void {
    const actor = this.actors.get(matchId);
    if (actor && !actor.isActive) {
      actor.stop();
      this.actors.delete(matchId);
    }
  }

  /**
   * Server shutdown: refuses new work, stops every timer and waits for queued work (e.g. a
   * disconnect being logged) to finish, so nothing writes to a closed database.
   */
  async shutdown(): Promise<void> {
    this.closed = true;
    await Promise.allSettled([...this.loading.values()]);
    const actors = [...this.actors.values()];
    for (const actor of actors) actor.stop();
    await Promise.allSettled(actors.map((a) => a.run(() => a.stop())));
    this.actors.clear();
  }
}
