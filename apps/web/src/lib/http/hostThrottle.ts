/**
 * Per-host request limits shared by every source running in one process.
 *
 * Several employers can sit behind one rate limit: Workday tenants such as
 * mtb.wd5.myworkdayjobs.com and moog.wd5.myworkdayjobs.com share the wd5
 * data center, and four of them read at once drew HTTP 429s. So limits are
 * keyed by throttle group, not by source, and a 429 pauses the whole group.
 */

export interface HostLimit {
  /** Requests in flight at once. */
  concurrency: number;
  /** Minimum gap between request starts. */
  minIntervalMs: number;
}

/** Workday tenants on one data center (wdN) share that data center's limit. */
export function throttleGroup(hostname: string): string {
  const workday = /(?:^|\.)(wd\d+\.myworkdayjobs\.com)$/i.exec(hostname);
  return (workday?.[1] ?? hostname).toLowerCase();
}

/**
 * Measured on wd5 with four tenants read together: unthrottled, and again at
 * 3 concurrent/200ms, the first 429 came 58s in; the throttled run had sent
 * 269 requests in the preceding minute. At 2 concurrent/250ms the peak was 198 a minute and
 * no request was throttled. The interval caps a group at 240 a minute.
 */
export const WORKDAY_LIMIT: HostLimit = { concurrency: 2, minIntervalMs: 250 };
/** Other hosts serve one sequential source each; this only caps bursts. */
export const DEFAULT_LIMIT: HostLimit = { concurrency: 4, minIntervalMs: 0 };

export function hostLimit(group: string): HostLimit {
  return group.endsWith(".myworkdayjobs.com") ? WORKDAY_LIMIT : DEFAULT_LIMIT;
}

interface GroupState {
  active: number;
  nextStartAt: number;
  pausedUntil: number;
  /** Serializes starts so waiting requests go in arrival order. */
  starts: Promise<void>;
  onRelease: (() => void) | null;
}

export interface HostThrottleClock {
  now(): number;
  sleep(ms: number): Promise<void>;
}

const realClock: HostThrottleClock = {
  now: () => Date.now(),
  sleep: (ms) => new Promise((resolve) => setTimeout(resolve, ms)),
};

export class HostThrottle {
  readonly #groups = new Map<string, GroupState>();
  readonly #limitFor: (group: string) => HostLimit;
  readonly #clock: HostThrottleClock;

  constructor(
    limitFor: (group: string) => HostLimit = hostLimit,
    clock: HostThrottleClock = realClock,
  ) {
    this.#limitFor = limitFor;
    this.#clock = clock;
  }

  #state(group: string): GroupState {
    let state = this.#groups.get(group);
    if (!state) {
      state = {
        active: 0,
        nextStartAt: 0,
        pausedUntil: 0,
        starts: Promise.resolve(),
        onRelease: null,
      };
      this.#groups.set(group, state);
    }
    return state;
  }

  /** Runs `task` once the host's group has a free slot and its gap passed. */
  async run<T>(hostname: string, task: () => Promise<T>): Promise<T> {
    const group = throttleGroup(hostname);
    const state = this.#state(group);
    const limit = this.#limitFor(group);
    const turn = state.starts.then(async () => {
      for (;;) {
        if (state.active >= limit.concurrency) {
          await new Promise<void>((resolve) => {
            state.onRelease = resolve;
          });
          continue;
        }
        const wait =
          Math.max(state.nextStartAt, state.pausedUntil) - this.#clock.now();
        if (wait > 0) {
          await this.#clock.sleep(wait);
          continue;
        }
        break;
      }
      state.active += 1;
      state.nextStartAt = this.#clock.now() + limit.minIntervalMs;
    });
    state.starts = turn;
    await turn;
    try {
      return await task();
    } finally {
      state.active -= 1;
      const release = state.onRelease;
      state.onRelease = null;
      release?.();
    }
  }

  /** Holds every request to the host's group for `ms` (a 429 back-off). */
  pause(hostname: string, ms: number): void {
    const state = this.#state(throttleGroup(hostname));
    state.pausedUntil = Math.max(state.pausedUntil, this.#clock.now() + ms);
  }
}

/** Parses Retry-After (delta seconds or an HTTP date) into milliseconds. */
export function retryAfterMs(
  value: string | null | undefined,
  now: number,
): number | null {
  const text = value?.trim();
  if (!text) {
    return null;
  }
  if (/^\d+$/.test(text)) {
    return Number(text) * 1000;
  }
  const date = Date.parse(text);
  return Number.isNaN(date) ? null : Math.max(0, date - now);
}
