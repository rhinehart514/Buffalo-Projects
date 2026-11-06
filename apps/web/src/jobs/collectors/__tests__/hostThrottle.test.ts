import "@/lib/http/testRobots";

import { describe, expect, it } from "vitest";

import {
  HostThrottle,
  retryAfterMs,
  throttleGroup,
  type HostLimit,
} from "@/lib/http/hostThrottle";
import type { CollectorError } from "@/lib/http/collectionTransport";
import { fetchTextWithStatus } from "@/lib/http/collectionTransport";
import type {
  CollectorFetcher,
  CollectorResponse,
} from "@/lib/http/collectionTypes";

/** A virtual clock: sleeping advances time instantly. */
function virtualClock() {
  const clock = {
    time: 0,
    now: () => clock.time,
    sleep: async (ms: number) => {
      clock.time += ms;
    },
  };
  return clock;
}

function response(
  status: number,
  headers: Record<string, string> = {},
): CollectorResponse {
  return {
    ok: status < 400,
    status,
    headers: {
      get: (name) =>
        ({ "content-length": "2", ...headers })[name.toLowerCase()] ?? null,
    },
    text: async () => "{}",
  };
}

const WD5 = ["mtb", "keybank", "moog", "roswellpark"].map(
  (tenant) => `${tenant}.wd5.myworkdayjobs.com`,
);

describe("throttleGroup", () => {
  it("puts Workday tenants on one data center in one group", () => {
    expect(new Set(WD5.map(throttleGroup))).toEqual(
      new Set(["wd5.myworkdayjobs.com"]),
    );
    expect(throttleGroup("ih.wd1.myworkdayjobs.com")).toBe(
      "wd1.myworkdayjobs.com",
    );
    expect(throttleGroup("boards-api.greenhouse.io")).toBe(
      "boards-api.greenhouse.io",
    );
  });
});

describe("HostThrottle", () => {
  it("caps requests in flight across every tenant sharing a data center", async () => {
    const throttle = new HostThrottle(() => ({
      concurrency: 2,
      minIntervalMs: 0,
    }));
    let inFlight = 0;
    let peak = 0;
    await Promise.all(
      [...WD5, ...WD5].map((host) =>
        throttle.run(host, async () => {
          inFlight += 1;
          peak = Math.max(peak, inFlight);
          await new Promise((resolve) => setTimeout(resolve, 1));
          inFlight -= 1;
        }),
      ),
    );
    expect(peak).toBe(2);
  });

  it("spaces request starts and keeps other groups independent", async () => {
    const clock = virtualClock();
    const limits = new Map<string, HostLimit>([
      ["wd5.myworkdayjobs.com", { concurrency: 4, minIntervalMs: 250 }],
      ["boards-api.greenhouse.io", { concurrency: 4, minIntervalMs: 0 }],
    ]);
    const throttle = new HostThrottle((group) => {
      const limit = limits.get(group);
      if (!limit) {
        throw new Error(`Missing test throttle policy for ${group}`);
      }
      return limit;
    }, clock);
    const starts = { wd5: Array<number>(), gh: Array<number>() };
    await Promise.all([
      ...WD5.map((host) =>
        throttle.run(host, async () => {
          starts.wd5.push(clock.now());
        }),
      ),
      throttle.run("boards-api.greenhouse.io", async () => {
        starts.gh.push(clock.now());
      }),
    ]);
    expect(starts.wd5).toEqual([0, 250, 500, 750]);
    expect(starts.gh[0]).toBeLessThanOrEqual(750);
  });
});

describe("fetchTextWithStatus rate limiting", () => {
  const policy = {
    allowedHosts: ["mtb.wd5.myworkdayjobs.com", "moog.wd5.myworkdayjobs.com"],
    allowedHostRelation: "exact" as const,
  };

  function setup(statuses: CollectorResponse[]) {
    const clock = virtualClock();
    const throttle = new HostThrottle(
      () => ({ concurrency: 2, minIntervalMs: 0 }),
      clock,
    );
    const calls: Array<{ url: string; at: number }> = [];
    const fetcher: CollectorFetcher = async (url) => {
      calls.push({ url, at: clock.now() });
      return statuses.shift() ?? response(200);
    };
    const rateLimit = { waits: 0, waitMs: 0 };
    return {
      clock,
      calls,
      rateLimit,
      options: { ...policy, fetcher, throttle, rateLimit, retryDelayMs: 0 },
    };
  }

  it("honors Retry-After for the whole data center, then retries", async () => {
    const { calls, rateLimit, options } = setup([
      response(429, { "retry-after": "2" }),
    ]);
    const first = fetchTextWithStatus(
      "https://mtb.wd5.myworkdayjobs.com/wday/cxs/mtb/MTB/jobs",
      options,
    );
    await expect(first).resolves.toMatchObject({ status: 200 });
    // Another tenant on wd5 is held by the same pause.
    await fetchTextWithStatus(
      "https://moog.wd5.myworkdayjobs.com/wday/cxs/moog/External/jobs",
      options,
    );
    expect(calls.map((call) => call.at)).toEqual([0, 2000, 2000]);
    expect(rateLimit).toEqual({ waits: 1, waitMs: 2000 });
  });

  it("backs off 5s, 10s, 20s without Retry-After and then gives up", async () => {
    const { calls, rateLimit, options } = setup([
      response(429),
      response(429),
      response(429),
      response(429),
    ]);
    await expect(
      fetchTextWithStatus(
        "https://mtb.wd5.myworkdayjobs.com/wday/cxs/mtb/MTB/jobs",
        options,
      ),
    ).rejects.toMatchObject<Partial<CollectorError>>({ status: 429 });
    expect(calls.map((call) => call.at)).toEqual([0, 5000, 15000, 35000]);
    expect(rateLimit).toEqual({ waits: 3, waitMs: 35000 });
  });

  it("fails at once when Retry-After is longer than the bound", async () => {
    const { calls, rateLimit, options } = setup([
      response(429, { "retry-after": "120" }),
    ]);
    await expect(
      fetchTextWithStatus(
        "https://mtb.wd5.myworkdayjobs.com/wday/cxs/mtb/MTB/jobs",
        options,
      ),
    ).rejects.toMatchObject({ status: 429, retryAfterMs: 120_000 });
    expect(calls).toHaveLength(1);
    expect(rateLimit.waits).toBe(0);
  });
});

describe("retryAfterMs", () => {
  it("reads delta seconds and HTTP dates", () => {
    const now = Date.parse("2026-09-25T15:00:00Z");
    expect(retryAfterMs("3", now)).toBe(3000);
    expect(retryAfterMs("Fri, 25 Sep 2026 15:00:10 GMT", now)).toBe(10_000);
    expect(retryAfterMs("Fri, 25 Sep 2026 14:00:00 GMT", now)).toBe(0);
    expect(retryAfterMs("soon", now)).toBeNull();
    expect(retryAfterMs(null, now)).toBeNull();
  });
});
