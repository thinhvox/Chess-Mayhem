import type { GameOptions } from '@chess/engine';
import { MatchActor, type ActorDeps } from './actor.js';
import { loadMatch, type MatchRow } from './store.js';

/** Engine options of a stored match (the seed stays on the server, D-014). */
export function gameOptionsOf(match: MatchRow): GameOptions {
  return {
    timeControl: match.timeControl,
    now: match.createdAt.getTime(),
    ...(match.lawConfig && { laws: { ...match.lawConfig, seed: match.rngSeed } }),
  };
}

/**
 * Keeps one actor per match in memory. A match not in memory (just created, or after a restart)
 * is rebuilt from its event log on first use.
 */
export class MatchManager {
  private readonly actors = new Map<string, MatchActor>();
  private readonly loading = new Map<string, Promise<MatchActor | null>>();

  constructor(private readonly deps: ActorDeps) {}

  get(matchId: string): Promise<MatchActor | null> {
    const actor = this.actors.get(matchId);
    if (actor) return Promise.resolve(actor);
    let pending = this.loading.get(matchId);
    if (!pending) {
      pending = this.load(matchId).finally(() => this.loading.delete(matchId));
      this.loading.set(matchId, pending);
    }
    return pending;
  }

  private async load(matchId: string): Promise<MatchActor | null> {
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
    actor.start();
    return actor;
  }

  /** Stops every timer (server shutdown, tests). */
  shutdown(): void {
    for (const actor of this.actors.values()) actor.stop();
    this.actors.clear();
  }
}
