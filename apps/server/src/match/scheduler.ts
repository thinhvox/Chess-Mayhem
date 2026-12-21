/** Cancels a scheduled callback. */
export type Cancel = () => void;

/**
 * The server's clock and timers. Every time-based decision goes through it so tests can replace
 * it with a fake clock (PLAN-M3 §7).
 */
export interface Scheduler {
  now(): number;
  /** Runs `fn` once the clock reaches `at` (immediately if it already has). */
  at(at: number, fn: () => void): Cancel;
}

export const realScheduler: Scheduler = {
  now: () => Date.now(),
  at(at, fn) {
    // +1 ms: never fire a hair before the deadline the engine compares against.
    const handle = setTimeout(fn, Math.max(0, at - Date.now()) + 1);
    return () => clearTimeout(handle);
  },
};
