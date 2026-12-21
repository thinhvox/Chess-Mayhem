import { describe, expect, it } from 'vitest';
import {
  EngineError,
  createClock,
  flagDeadline,
  flaggedSide,
  pauseClock,
  pressClock,
  remainingAt,
  resumeClock,
  startClock,
  stopClock,
} from '../src/index.js';

const tc = { initialMs: 60_000, incrementMs: 2_000 };

describe('clock', () => {
  it('runs only for the side to move and adds the increment after a move', () => {
    let c = startClock(createClock(tc), 'w', 0);
    expect(remainingAt(c, 'w', 10_000)).toBe(50_000);
    expect(remainingAt(c, 'b', 10_000)).toBe(60_000);
    const pressed = pressClock(c, 10_000);
    c = pressed.clock;
    expect(pressed.spentMs).toBe(10_000);
    expect(c.remaining.w).toBe(52_000);
    expect(c.running).toBe('b');
    expect(remainingAt(c, 'b', 15_000)).toBe(55_000);
  });

  it('supports zero increment', () => {
    const c = pressClock(
      startClock(createClock({ initialMs: 1_000, incrementMs: 0 }), 'w', 0),
      400,
    );
    expect(c.clock.remaining.w).toBe(600);
  });

  it('flags at exactly zero and reports the deadline', () => {
    const c = startClock(createClock(tc), 'w', 1_000);
    expect(flagDeadline(c)).toBe(61_000);
    expect(flaggedSide(c, 60_999)).toBeNull();
    expect(flaggedSide(c, 61_000)).toBe('w');
  });

  it('does not charge time while paused (voting), then resumes the same side', () => {
    let c = startClock(createClock(tc), 'b', 0);
    c = pauseClock(c, 1_000);
    expect(c.running).toBeNull();
    expect(c.paused).toBe('b');
    expect(flaggedSide(c, 10_000_000)).toBeNull();
    c = resumeClock(c, 50_000);
    expect(c.running).toBe('b');
    expect(remainingAt(c, 'b', 51_000)).toBe(58_000);
  });

  it('ignores a timestamp earlier than the period start', () => {
    const c = startClock(createClock(tc), 'w', 5_000);
    expect(remainingAt(c, 'w', 4_000)).toBe(60_000);
  });

  it('stopClock charges the running side and stops', () => {
    const c = stopClock(startClock(createClock(tc), 'w', 0), 3_000);
    expect(c.remaining.w).toBe(57_000);
    expect(c.running).toBeNull();
    expect(flagDeadline(c)).toBeNull();
  });

  it.each([
    { initialMs: 0, incrementMs: 0 },
    { initialMs: -1, incrementMs: 0 },
    { initialMs: 1000, incrementMs: -1 },
    { initialMs: 1.5, incrementMs: 0 },
    { initialMs: Number.NaN, incrementMs: 0 },
  ])('rejects invalid time control %j', (bad) => {
    expect(() => createClock(bad)).toThrow(EngineError);
  });
});
