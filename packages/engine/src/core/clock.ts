import { EngineError } from './errors.js';

export type Color = 'w' | 'b';

export interface TimeControl {
  /** Initial time per player, in milliseconds (> 0). */
  readonly initialMs: number;
  /** Fischer increment added after each move, in milliseconds (>= 0; 0 = no increment). */
  readonly incrementMs: number;
}

/**
 * Pure, immutable chess clock. Time always comes from the caller (`now`, in ms), so the server
 * stays authoritative and tests can use fake time. Functions return a new state.
 */
export interface ClockState {
  readonly incrementMs: number;
  /** Remaining time at the moment `since` (for the running side) or now (for the other). */
  readonly remaining: Readonly<Record<Color, number>>;
  /** Side whose time is running, or null when stopped/paused. */
  readonly running: Color | null;
  /** Timestamp at which `running` started its current period. */
  readonly since: number | null;
  /** Side that was running when the clock was paused (to resume it later). */
  readonly paused: Color | null;
}

export function validateTimeControl(tc: TimeControl): void {
  const ok =
    Number.isSafeInteger(tc.initialMs) &&
    tc.initialMs > 0 &&
    Number.isSafeInteger(tc.incrementMs) &&
    tc.incrementMs >= 0;
  if (!ok) throw new EngineError('TIME_CONTROL_INVALID');
}

export function createClock(tc: TimeControl): ClockState {
  validateTimeControl(tc);
  return {
    incrementMs: tc.incrementMs,
    remaining: { w: tc.initialMs, b: tc.initialMs },
    running: null,
    since: null,
    paused: null,
  };
}

const elapsed = (clock: ClockState, now: number): number =>
  clock.since === null ? 0 : Math.max(0, now - clock.since);

export function startClock(clock: ClockState, color: Color, now: number): ClockState {
  return { ...clock, running: color, since: now, paused: null };
}

/** Remaining time of `color` at time `now` (may be negative once flagged). */
export function remainingAt(clock: ClockState, color: Color, now: number): number {
  return clock.running === color
    ? clock.remaining[color] - elapsed(clock, now)
    : clock.remaining[color];
}

/** The side whose time has run out at `now`, or null. Remaining time of exactly 0 is a flag. */
export function flaggedSide(clock: ClockState, now: number): Color | null {
  if (clock.running === null) return null;
  return remainingAt(clock, clock.running, now) <= 0 ? clock.running : null;
}

/** Timestamp at which the running side will flag, for scheduling a server timer. */
export function flagDeadline(clock: ClockState): number | null {
  if (clock.running === null || clock.since === null) return null;
  return clock.since + clock.remaining[clock.running];
}

/**
 * The running side completed a move: deduct elapsed time, add the increment, start the opponent.
 * Callers must check `flaggedSide` first; this function does not decide timeouts.
 */
export function pressClock(clock: ClockState, now: number): { clock: ClockState; spentMs: number } {
  const side = clock.running;
  if (side === null) return { clock, spentMs: 0 };
  const spentMs = elapsed(clock, now);
  const other: Color = side === 'w' ? 'b' : 'w';
  return {
    spentMs,
    clock: {
      ...clock,
      remaining: {
        ...clock.remaining,
        [side]: clock.remaining[side] - spentMs + clock.incrementMs,
      },
      running: other,
      since: now,
      paused: null,
    },
  };
}

/** Stops the clock (e.g. game over), charging the running side for elapsed time. */
export function stopClock(clock: ClockState, now: number): ClockState {
  const side = clock.running;
  if (side === null) return clock;
  return {
    ...clock,
    remaining: { ...clock.remaining, [side]: clock.remaining[side] - elapsed(clock, now) },
    running: null,
    since: null,
    paused: null,
  };
}

/** Pauses both clocks (special-law voting); `resumeClock` restarts the same side. */
export function pauseClock(clock: ClockState, now: number): ClockState {
  const side = clock.running;
  if (side === null) return clock;
  return { ...stopClock(clock, now), paused: side };
}

export function resumeClock(clock: ClockState, now: number): ClockState {
  if (clock.paused === null) return clock;
  return startClock(clock, clock.paused, now);
}
