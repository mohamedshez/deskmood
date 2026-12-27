import os from 'node:os';

type Times = { busy: number; total: number };

const readThreads = (): Times[] =>
  os.cpus().map(({ times }) => {
    const total = times.user + times.nice + times.sys + times.idle + times.irq;
    return { busy: total - times.idle, total };
  });

const add = (times: readonly Times[]): Times =>
  times.reduce((sum, one) => ({ busy: sum.busy + one.busy, total: sum.total + one.total }), { busy: 0, total: 0 });

/** The share of the time between two readings that was busy, or null when no time passed. */
function share(before: Times | undefined, now: Times): number | null {
  if (!before || now.total <= before.total) return null;
  return Math.min(100, Math.max(0, ((now.busy - before.busy) / (now.total - before.total)) * 100));
}

/** Average processor use since the previous call. Costs nothing, so it can run all the time. */
export class CpuMeter {
  private last: Times | null = null;

  constructor(private readonly times: () => Times = () => add(readThreads())) {}

  percent(): number | null {
    const now = this.times();
    const before = this.last;
    this.last = now;
    return share(before ?? undefined, now);
  }
}

/** The same for the whole processor and for each thread, in the order the system lists them. */
export class ThreadMeter {
  private last: Times[] = [];

  constructor(private readonly times: () => Times[] = readThreads) {}

  read(): { percent: number | null; threadPercents: number[] } {
    const now = this.times();
    // Threads can come and go on a virtual machine. Then the two lists are not about the same threads.
    const before = this.last.length === now.length ? this.last : [];
    this.last = now;
    const each = now.map((times, index) => share(before[index], times));
    return {
      percent: before.length > 0 ? share(add(before), add(now)) : null,
      threadPercents: each.every((percent) => percent !== null) ? each : [],
    };
  }
}

/**
 * Smooths processor use for rules. The result only moves as far as the last two readings agree, so for any
 * limit a rule may set, it takes two readings above to start and two below to stop.
 */
export class SteadyCpu {
  private last: number | null = null;
  private steady: number | null = null;

  next(reading: number | null): number | null {
    const before = this.last;
    this.last = reading;
    if (reading === null) return (this.steady = null);
    if (before === null) return this.steady;
    const low = Math.min(before, reading);
    const high = Math.max(before, reading);
    // Starting from 0 means nothing counts as busy until two readings say so.
    return (this.steady = Math.min(high, Math.max(low, this.steady ?? 0)));
  }
}
