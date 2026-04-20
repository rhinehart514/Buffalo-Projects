declare module "@upstash/ratelimit" {
  export interface LimitResult {
    success: boolean;
    limit: number;
    remaining: number;
    reset: number;
  }

  // Accepted by the real Upstash SDK (e.g. "60 s", "1 m"). We accept `number`
  // too to preserve the existing middleware caller that passes windowMs.
  export type Duration =
    | `${number} ${"ms" | "s" | "m" | "h" | "d"}`
    | `${number}${"ms" | "s" | "m" | "h" | "d"}`;

  export class Ratelimit {
    constructor(config: {
      redis: unknown;
      limiter: unknown;
      analytics?: boolean;
      prefix?: string;
    });

    static slidingWindow(limit: number, interval: Duration | number): unknown;
    static fixedWindow(limit: number, interval: Duration | number): unknown;

    limit(identifier: string): Promise<LimitResult>;
  }
}

declare module "@upstash/redis" {
  export class Redis {
    constructor(config: { url: string; token: string });
  }
}
