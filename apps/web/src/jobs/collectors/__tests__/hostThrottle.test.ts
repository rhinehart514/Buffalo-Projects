import "@/lib/http/testRobots";

import { describe, expect, it } from "vitest";

import {
  CAREER_SITE_LIMIT,
  CHALLENGE_HOLD_MS,
  DEFAULT_LIMIT,
  HostThrottle,
  hostLimit,
  retryAfterMs,
  throttleGroup,
  WORKDAY_LIMIT,
  type HostLimit,
} from "@/lib/http/hostThrottle";
import type { CollectorError } from "@/lib/http/collectionTransport";
import { fetchTextWithStatus } from "@/lib/http/collectionTransport";
import { createRobotsGuard } from "@/lib/http/robots";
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
  it("reads every PrismHR Hiring board at one shared career-site pace", () => {
    expect(throttleGroup("acme.prismhr-hire.com")).toBe("prismhr-hire.com");
    expect(hostLimit("prismhr-hire.com")).toBe(CAREER_SITE_LIMIT);
  });

  it("puts every Workday tenant, on any data center, in one group", () => {
    expect(
      new Set(
        [
          ...WD5,
          "ih.wd1.myworkdayjobs.com",
          "nbtbancorp.wd12.myworkdayjobs.com",
          "scripps.wd115.myworkdayjobs.com",
          "Petco.WD504.myworkdayjobs.com",
        ].map(throttleGroup),
      ),
    ).toEqual(new Set(["myworkdayjobs.com"]));
    expect(throttleGroup("notmyworkdayjobs.com")).toBe("notmyworkdayjobs.com");
    expect(hostLimit("myworkdayjobs.com")).toBe(WORKDAY_LIMIT);
    expect(hostLimit("boards-api.greenhouse.io")).toBe(DEFAULT_LIMIT);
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
      ["myworkdayjobs.com", { concurrency: 4, minIntervalMs: 250 }],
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

  it("holds every Workday data center for 30s after giving up", async () => {
    const { calls, options } = setup([response(429, { "retry-after": "120" })]);
    const wide = {
      ...options,
      allowedHosts: [...policy.allowedHosts, "ih.wd1.myworkdayjobs.com"],
    };
    await expect(
      fetchTextWithStatus(
        "https://mtb.wd5.myworkdayjobs.com/wday/cxs/mtb/MTB/jobs",
        wide,
      ),
    ).rejects.toMatchObject({ status: 429 });
    await fetchTextWithStatus(
      "https://ih.wd1.myworkdayjobs.com/wday/cxs/ih/IHA_Careers/jobs",
      wide,
    );
    expect(calls.map((call) => call.at)).toEqual([0, 30_000]);
  });

  it("gives up once the source's total back-off budget is spent", async () => {
    const { calls, rateLimit, options } = setup([response(429)]);
    rateLimit.waitMs = 178_000;
    await expect(
      fetchTextWithStatus(
        "https://mtb.wd5.myworkdayjobs.com/wday/cxs/mtb/MTB/jobs",
        options,
      ),
    ).rejects.toMatchObject({ code: "http", status: 429 });
    expect(calls).toHaveLength(1);
    expect(rateLimit).toEqual({ waits: 0, waitMs: 178_000 });
  });

  /** A Workday host whose robots.txt answers from `robots`, in order. */
  function robotsSetup(robots: CollectorResponse[]) {
    const clock = virtualClock();
    const throttle = new HostThrottle(
      () => ({ concurrency: 2, minIntervalMs: 0 }),
      clock,
    );
    const calls: Array<{ path: string; at: number }> = [];
    const fetcher: CollectorFetcher = async (url) => {
      const { pathname } = new URL(url);
      calls.push({ path: pathname, at: clock.now() });
      return pathname === "/robots.txt"
        ? (robots.shift() ?? robotsFile("User-agent: *\nDisallow: /private"))
        : response(200);
    };
    const rateLimit = { waits: 0, waitMs: 0 };
    const guard = createRobotsGuard({
      fetcher,
      now: clock.now,
      sleep: () => Promise.reject(new Error("the throttle should hold it")),
    });
    return {
      calls,
      rateLimit,
      options: {
        ...policy,
        fetcher,
        throttle,
        rateLimit,
        robots: guard,
        retryDelayMs: 0,
      },
    };
  }

  function robotsFile(body: string): CollectorResponse {
    return {
      ok: true,
      status: 200,
      headers: {
        get: (name) =>
          name.toLowerCase() === "content-length" ? String(body.length) : null,
      },
      text: async () => body,
    };
  }

  it("waits out a robots.txt 429 under the family's throttle, then reads the page", async () => {
    const { calls, rateLimit, options } = robotsSetup([
      response(429, { "retry-after": "3" }),
    ]);
    await expect(
      fetchTextWithStatus(
        "https://mtb.wd5.myworkdayjobs.com/wday/cxs/mtb/MTB/jobs",
        options,
      ),
    ).resolves.toMatchObject({ status: 200 });
    expect(calls).toEqual([
      { path: "/robots.txt", at: 0 },
      { path: "/robots.txt", at: 3000 },
      { path: "/wday/cxs/mtb/MTB/jobs", at: 3000 },
    ]);
    expect(rateLimit).toEqual({ waits: 1, waitMs: 3000 });

    // The file is cached for the run: the next request to the host reads
    // no robots.txt, and the rules still apply.
    await fetchTextWithStatus(
      "https://mtb.wd5.myworkdayjobs.com/wday/cxs/mtb/MTB/job/2",
      options,
    );
    await expect(
      fetchTextWithStatus("https://mtb.wd5.myworkdayjobs.com/private", options),
    ).rejects.toMatchObject({ code: "robots_disallowed" });
    expect(calls.filter((call) => call.path === "/robots.txt")).toHaveLength(2);
  });

  it("treats a robots.txt that keeps answering 429 as try-again-later, never as allowed", async () => {
    const { calls, rateLimit, options } = robotsSetup([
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
    ).rejects.toMatchObject({ code: "robots_unavailable", status: 429 });
    // Robots.txt asked four times on a doubling back-off; the page never.
    expect(calls).toEqual([
      { path: "/robots.txt", at: 0 },
      { path: "/robots.txt", at: 5000 },
      { path: "/robots.txt", at: 15_000 },
      { path: "/robots.txt", at: 35_000 },
    ]);
    expect(rateLimit).toEqual({ waits: 3, waitMs: 35_000 });
  });
});

describe("fetchTextWithStatus bot challenges", () => {
  const policy = {
    allowedHosts: [
      "mtb.wd5.myworkdayjobs.com",
      "ih.wd1.myworkdayjobs.com",
      "xylem.wd5.myworkdayjobs.com",
      "moog.wd5.myworkdayjobs.com",
      "geico.wd1.myworkdayjobs.com",
    ],
    allowedHostRelation: "exact" as const,
  };
  const challenge = { "cf-mitigated": "challenge" };

  function setup(robots: CollectorResponse[], pages: CollectorResponse[]) {
    const clock = virtualClock();
    const throttle = new HostThrottle(
      () => ({ concurrency: 2, minIntervalMs: 0 }),
      clock,
    );
    const calls: string[] = [];
    const fetcher: CollectorFetcher = async (url) => {
      const { host, pathname } = new URL(url);
      calls.push(`${host}${pathname}`);
      if (pathname === "/robots.txt") {
        return robots.shift() ?? response(404);
      }
      return pages.shift() ?? response(200);
    };
    const rateLimit = { waits: 0, waitMs: 0 };
    const guard = createRobotsGuard({
      fetcher,
      now: clock.now,
      sleep: () => Promise.reject(new Error("a challenge is never waited out")),
    });
    return {
      calls,
      clock,
      rateLimit,
      options: {
        ...policy,
        fetcher,
        throttle,
        rateLimit,
        robots: guard,
        retryDelayMs: 0,
      },
    };
  }

  it("fails a challenged page at once and sends nothing more to that tenant", async () => {
    const { calls, clock, rateLimit, options } = setup(
      [],
      [response(429, challenge)],
    );
    await expect(
      fetchTextWithStatus(
        "https://mtb.wd5.myworkdayjobs.com/wday/cxs/mtb/MTB/jobs",
        options,
      ),
    ).rejects.toMatchObject({ code: "challenged", status: 429 });
    // The same tenant again: no request.
    await expect(
      fetchTextWithStatus(
        "https://mtb.wd5.myworkdayjobs.com/wday/cxs/mtb/MTB/jobs",
        options,
      ),
    ).rejects.toMatchObject({
      code: "challenged",
      status: null,
      message: expect.stringMatching(/Cloudflare bot challenge/),
    });
    expect(calls).toEqual([
      "mtb.wd5.myworkdayjobs.com/robots.txt",
      "mtb.wd5.myworkdayjobs.com/wday/cxs/mtb/MTB/jobs",
    ]);
    expect(rateLimit).toEqual({ waits: 0, waitMs: 0 });

    // The hold ends; the tenant is asked again.
    clock.time += CHALLENGE_HOLD_MS + 1;
    await expect(
      fetchTextWithStatus(
        "https://mtb.wd5.myworkdayjobs.com/wday/cxs/mtb/MTB/jobs",
        options,
      ),
    ).resolves.toMatchObject({ status: 200 });
  });

  // Issue 337: xylem walled itself off on 2026-12-10 while every other tenant
  // answered; closing the family on it left ~25 employers never read.
  it("keeps reading other Workday tenants when one tenant is challenged", async () => {
    const { calls, options } = setup([response(429, challenge)], []);
    await expect(
      fetchTextWithStatus(
        "https://xylem.wd5.myworkdayjobs.com/wday/cxs/xylem/xylem-careers/jobs",
        options,
      ),
    ).rejects.toMatchObject({ code: "challenged", status: 429 });
    await expect(
      fetchTextWithStatus(
        "https://mtb.wd5.myworkdayjobs.com/wday/cxs/mtb/MTB/jobs",
        options,
      ),
    ).resolves.toMatchObject({ status: 200 });
    await expect(
      fetchTextWithStatus(
        "https://xylem.wd5.myworkdayjobs.com/wday/cxs/xylem/xylem-careers/jobs",
        options,
      ),
    ).rejects.toMatchObject({ code: "challenged", status: null });
    expect(calls).toEqual([
      "xylem.wd5.myworkdayjobs.com/robots.txt",
      "mtb.wd5.myworkdayjobs.com/robots.txt",
      "mtb.wd5.myworkdayjobs.com/wday/cxs/mtb/MTB/jobs",
    ]);
  });

  it("asks each tenant once when every tenant is challenged", async () => {
    const tenants = [
      "https://xylem.wd5.myworkdayjobs.com/wday/cxs/xylem/xylem-careers/jobs",
      "https://moog.wd5.myworkdayjobs.com/wday/cxs/moog/MOOG/jobs",
      "https://geico.wd1.myworkdayjobs.com/wday/cxs/geico/External/jobs",
    ];
    const { calls, rateLimit, options } = setup(
      tenants.map(() => response(429, challenge)),
      [],
    );
    for (const url of [...tenants, ...tenants]) {
      await expect(fetchTextWithStatus(url, options)).rejects.toMatchObject({
        code: "challenged",
      });
    }
    expect(calls).toEqual([
      "xylem.wd5.myworkdayjobs.com/robots.txt",
      "moog.wd5.myworkdayjobs.com/robots.txt",
      "geico.wd1.myworkdayjobs.com/robots.txt",
    ]);
    expect(rateLimit).toEqual({ waits: 0, waitMs: 0 });
  });

  it("treats a challenged 403 robots.txt as unknown rules, not as no robots.txt", async () => {
    const { calls, options } = setup([response(403, challenge)], []);
    await expect(
      fetchTextWithStatus(
        "https://mtb.wd5.myworkdayjobs.com/wday/cxs/mtb/MTB/jobs",
        options,
      ),
    ).rejects.toMatchObject({ code: "challenged", status: 403 });
    expect(calls).toEqual(["mtb.wd5.myworkdayjobs.com/robots.txt"]);
  });

  it("still backs off a plain 429 that carries no challenge", async () => {
    const { calls, options } = setup(
      [],
      [response(429, { "retry-after": "1" })],
    );
    await expect(
      fetchTextWithStatus(
        "https://mtb.wd5.myworkdayjobs.com/wday/cxs/mtb/MTB/jobs",
        options,
      ),
    ).resolves.toMatchObject({ status: 200 });
    expect(calls.filter((call) => call.endsWith("/jobs"))).toHaveLength(2);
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
