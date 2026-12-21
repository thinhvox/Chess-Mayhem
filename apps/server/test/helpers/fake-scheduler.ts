import type { Cancel, Scheduler } from '../../src/match/scheduler.js';

/** A clock that only moves when the test says so; due timers fire in time order. */
export class FakeScheduler implements Scheduler {
  private timers: Array<{ id: number; at: number; fn: () => void }> = [];
  private nextId = 1;

  constructor(public time: number) {}

  now(): number {
    return this.time;
  }

  at(at: number, fn: () => void): Cancel {
    const id = this.nextId++;
    this.timers.push({ id, at, fn });
    return () => {
      this.timers = this.timers.filter((t) => t.id !== id);
    };
  }

  /** Moves the clock forward by `ms`, firing every timer that becomes due. */
  advance(ms: number): void {
    const target = this.time + ms;
    for (;;) {
      const due = this.timers
        .filter((t) => t.at <= target)
        .sort((a, b) => a.at - b.at || a.id - b.id);
      const first = due[0];
      if (!first) break;
      this.timers = this.timers.filter((t) => t.id !== first.id);
      this.time = Math.max(this.time, first.at);
      first.fn();
    }
    this.time = target;
  }

  get pending(): number {
    return this.timers.length;
  }
}
