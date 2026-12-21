import type { Color } from '@chess/engine';
import type { MatchState } from '@chess/shared';

/**
 * The clocks to show `now` (client time): the server's values minus the time elapsed since the
 * state arrived, for the running side only. The server alone decides when time is up.
 */
export function displayedClocks(
  state: MatchState,
  receivedAt: number,
  now: number,
): Record<Color, number> | null {
  const clock = state.game.clock;
  if (!clock) return null;
  const elapsed = Math.max(0, now - receivedAt);
  const ticking =
    state.status === 'active' && state.game.status === 'active' && state.recovery === null;
  const running = ticking ? clock.running : null;
  return {
    w: Math.max(0, clock.w - (running === 'w' ? elapsed : 0)),
    b: Math.max(0, clock.b - (running === 'b' ? elapsed : 0)),
  };
}

/** Time left until a server deadline (vote, first move, recovery question), in ms. */
export function timeUntil(
  deadline: number,
  state: MatchState,
  receivedAt: number,
  now: number,
): number {
  return Math.max(0, deadline - state.serverNow - Math.max(0, now - receivedAt));
}

/** 5:07 · 0:42 · under 10 s with tenths: 9.3 */
export function formatClock(ms: number): string {
  if (ms < 10_000) return (Math.floor(ms / 100) / 10).toFixed(1);
  const total = Math.floor(ms / 1000);
  const h = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  const s = String(total % 60).padStart(2, '0');
  return h > 0 ? `${h}:${String(m).padStart(2, '0')}:${s}` : `${m}:${s}`;
}

export const seconds = (ms: number): number => Math.ceil(ms / 1000);
