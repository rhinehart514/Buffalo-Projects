/**
 * The robots.txt guard's contract, kept apart from robots.ts so the
 * collector option types can name it without an import cycle.
 */

export interface RobotsRule {
  directive: "allow" | "disallow";
  /** The rule's path pattern as the file wrote it. */
  pattern: string;
}

export type RobotsVerdict =
  | { allowed: true; rule: RobotsRule | null }
  | {
      allowed: false;
      reason: "disallowed";
      robotsUrl: string;
      rule: RobotsRule;
      /** The User-agent the applied group was written for. */
      agent: string;
    }
  | {
      allowed: false;
      reason: "unavailable";
      robotsUrl: string;
      detail: string;
      /** 429 when robots.txt was rate limited: try again later. */
      httpStatus?: number;
      /** The last Retry-After robots.txt sent, in milliseconds. */
      retryAfterMs?: number | null;
      /** robots.txt answered with a bot challenge, not the file. */
      challenged?: boolean;
    };

export interface RobotsCheckContext {
  /**
   * Runs the robots.txt request under the caller's per-host throttle, so the
   * extra request counts against the same budget as the collector's own.
   */
  schedule?: <T>(hostname: string, task: () => Promise<T>) => Promise<T>;
  /**
   * Holds the caller's throttle group for `ms` after robots.txt answered
   * 429, so the next read waits out the limit inside `schedule`. Returns
   * false when the caller's back-off budget is spent and the read should
   * give up. Without it the guard sleeps between reads itself.
   */
  pause?: (hostname: string, ms: number) => boolean;
}

export interface RobotsGuard {
  check(
    url: string,
    userAgent: string,
    context?: RobotsCheckContext,
  ): Promise<RobotsVerdict>;
}
