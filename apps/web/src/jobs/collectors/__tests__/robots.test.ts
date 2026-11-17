import "@/lib/http/testRobots";

import {
  CollectorError,
  fetchTextWithStatus,
} from "@/lib/http/collectionTransport";
import { HostThrottle } from "@/lib/http/hostThrottle";
import {
  allowAllRobots,
  createRobotsGuard,
  defaultRobotsGuard,
  matchRobotsRule,
  MAX_ROBOTS_BYTES,
  parseRobotsTxt,
  robotsProductToken,
  setDefaultRobotsGuard,
  type RobotsGuard,
} from "@/lib/http/robots";
import { collectUkgRecruitingJobsResult } from "../ukg";
import type {
  CollectorFetcher,
  CollectorResponse,
} from "@/lib/http/collectionTypes";

/** The robots.txt UKG serves on every recruiting host, as of 2026-10-26. */
const UKG_ROBOTS = `User-agent: *
Disallow: /
Allow: */JobBoard/
Disallow: */JobBoardView
Disallow: */JobBoard/*/Styles
Disallow: */JobBoard/*/AnonymousSessionCheck`;

const AGENT = "BuffaloProjectsJobsCollector/1.0";

function decide(robots: string, path: string, agent = AGENT) {
  return matchRobotsRule(parseRobotsTxt(robots), agent, path).rule;
}

function allowed(robots: string, path: string, agent = AGENT): boolean {
  return decide(robots, path, agent)?.directive !== "disallow";
}

function textResponse(body: string, status = 200): CollectorResponse {
  return {
    ok: status >= 200 && status < 300,
    status,
    headers: {
      get: (name: string) =>
        name.toLowerCase() === "content-length"
          ? String(new TextEncoder().encode(body).byteLength)
          : null,
    },
    text: async () => body,
  };
}

/**
 * A fetcher that answers robots.txt with `robots` (or throws it) at
 * `status`, serves a page for anything else, and records every URL.
 */
function siteFetcher(
  robots: string | Error,
  status = 200,
): { fetcher: CollectorFetcher; urls: string[] } {
  const urls: string[] = [];
  const fetcher: CollectorFetcher = async (url) => {
    urls.push(url);
    if (new URL(url).pathname !== "/robots.txt") {
      return textResponse("<html>ok</html>");
    }
    if (robots instanceof Error) {
      throw robots;
    }
    return textResponse(robots, status);
  };
  return { fetcher, urls };
}

describe("robotsProductToken", () => {
  it("names our product, not the browser-compatibility prefix", () => {
    expect(robotsProductToken(AGENT)).toBe("BuffaloProjectsJobsCollector");
    expect(
      robotsProductToken(
        "Mozilla/5.0 (compatible; BuffaloProjectsJobsCollector/1.0; +https://buffaloprojects.com)",
      ),
    ).toBe("BuffaloProjectsJobsCollector");
    expect(
      robotsProductToken(
        "BuffaloProjectsAccuracyAudit/1.0 (+https://buffaloprojects.com/methodology/jobs-and-events)",
      ),
    ).toBe("BuffaloProjectsAccuracyAudit");
    expect(robotsProductToken("PlainBot")).toBe("PlainBot");
  });
});

describe("parseRobotsTxt", () => {
  it("groups consecutive user agents and ignores comments, unknown lines and stray rules", () => {
    const groups = parseRobotsTxt(
      "\uFEFFDisallow: /before-any-group\n" +
        "# comment\nUser-agent: A\nuser-agent: b/2.0 # trailing\n" +
        "Sitemap: https://example.com/sitemap.xml\nDisallow: /x\nCrawl-delay: 5\n" +
        "Disallow:\nAllow: /x/y\r\nUser-agent: *\rDisallow: /\nnot a rule\n",
    );
    expect(groups).toEqual([
      {
        agents: ["a", "b"],
        rules: [
          { directive: "disallow", pattern: "/x" },
          { directive: "allow", pattern: "/x/y" },
        ],
      },
      { agents: ["*"], rules: [{ directive: "disallow", pattern: "/" }] },
    ]);
  });
});

describe("matchRobotsRule", () => {
  it("applies the longest matching rule, Allow winning a tie", () => {
    const robots = "User-agent: *\nDisallow: /a\nAllow: /a/b\nDisallow: /a/b/c";
    expect(allowed(robots, "/a")).toBe(false);
    expect(allowed(robots, "/a/b/x")).toBe(true);
    expect(allowed(robots, "/a/b/c/d")).toBe(false);
    expect(allowed(robots, "/z")).toBe(true);
    const tie = "User-agent: *\nDisallow: /page\nAllow: /page";
    expect(allowed(tie, "/page")).toBe(true);
  });

  it("matches * anywhere and $ at the end", () => {
    const robots =
      "User-agent: *\nDisallow: /*.php$\nDisallow: /private*/data\nDisallow: /fish*";
    expect(allowed(robots, "/index.php")).toBe(false);
    expect(allowed(robots, "/index.php?x=1")).toBe(true);
    expect(allowed(robots, "/private-area/data/1")).toBe(false);
    expect(allowed(robots, "/privatedata")).toBe(true);
    expect(allowed(robots, "/fishheads")).toBe(false);
    expect(allowed(robots, "/Fish")).toBe(true);
    expect(allowed("User-agent: *\nDisallow: /a*b*c*d$", "/aXbYcZd")).toBe(
      false,
    );
    expect(allowed("User-agent: *\nDisallow: /a*b*c*d$", "/aXbYcZdE")).toBe(
      true,
    );
  });

  it("compares percent-encoded forms (RFC 9309 2.2.2)", () => {
    expect(
      allowed("User-agent: *\nDisallow: /foo/bar/ツ", "/foo/bar/%E3%83%84"),
    ).toBe(false);
    expect(
      allowed("User-agent: *\nDisallow: /foo/bar/%E3%83%84", "/foo/bar/ツ"),
    ).toBe(false);
    expect(
      allowed("User-agent: *\nDisallow: /foo/bar/%62%61%7A", "/foo/bar/baz"),
    ).toBe(false);
    expect(
      allowed(
        "User-agent: *\nDisallow: /path/file-with-a-%2A.html",
        "/path/file-with-a-*.html",
      ),
    ).toBe(false);
    expect(
      allowed("User-agent: *\nDisallow: /path/foo-%24", "/path/foo-$"),
    ).toBe(false);
    expect(allowed("User-agent: *\nDisallow: /a%2fb", "/a%2Fb")).toBe(false);
    expect(allowed("User-agent: *\nDisallow: /50%off", "/50%25off")).toBe(
      false,
    );
  });

  it("uses every group naming our token, case-insensitively, before *", () => {
    const robots =
      "User-agent: *\nDisallow: /\n\n" +
      "User-agent: buffaloprojectsjobscollector\nDisallow: /private\n\n" +
      "User-agent: BuffaloProjectsJobsCollector\nDisallow: /secret\n";
    expect(allowed(robots, "/jobs")).toBe(true);
    expect(allowed(robots, "/private/1")).toBe(false);
    expect(allowed(robots, "/secret")).toBe(false);
    expect(
      matchRobotsRule(parseRobotsTxt(robots), AGENT, "/secret").agent,
    ).toBe("BuffaloProjectsJobsCollector");
    // Another product falls back to the * group.
    expect(allowed(robots, "/jobs", "OtherBot/1.0")).toBe(false);
  });

  it("allows everything when no group applies", () => {
    expect(allowed("User-agent: Googlebot\nDisallow: /", "/x")).toBe(true);
    expect(allowed("", "/x")).toBe(true);
  });

  it("reads rule paths without a leading slash as rooted", () => {
    expect(allowed("User-agent: *\nDisallow: private", "/private/x")).toBe(
      false,
    );
  });

  it("disallows the UKG listing search and allows its board and posting pages", () => {
    const board = "/PEO1000PEOP/JobBoard/7d743a67-21fb-49fb-a863-fce2b9a51f38";
    expect(
      decide(UKG_ROBOTS, `${board}/JobBoardView/LoadSearchResults`),
    ).toEqual({ directive: "disallow", pattern: "*/JobBoardView" });
    expect(allowed(UKG_ROBOTS, `${board}/`)).toBe(true);
    expect(
      allowed(UKG_ROBOTS, `${board}/OpportunityDetail?opportunityId=1`),
    ).toBe(true);
    expect(allowed(UKG_ROBOTS, `${board}/Styles/site.css`)).toBe(false);
    expect(allowed(UKG_ROBOTS, "/")).toBe(false);
  });
});

describe("createRobotsGuard", () => {
  it("reads robots.txt once per origin and caches it for a day", async () => {
    const { fetcher, urls } = siteFetcher("User-agent: *\nDisallow: /no");
    let now = 0;
    const guard = createRobotsGuard({ fetcher, now: () => now });

    await expect(
      Promise.all([
        guard.check("https://a.example/yes", AGENT),
        guard.check("https://a.example/no", AGENT),
      ]),
    ).resolves.toEqual([
      { allowed: true, rule: null },
      expect.objectContaining({ allowed: false, reason: "disallowed" }),
    ]);
    await guard.check("https://b.example/no", AGENT);
    await guard.check("http://a.example/no", AGENT);
    expect(urls).toEqual([
      "https://a.example/robots.txt",
      "https://b.example/robots.txt",
      "http://a.example/robots.txt",
    ]);

    now = 23 * 60 * 60 * 1000;
    await guard.check("https://a.example/no", AGENT);
    expect(urls).toHaveLength(3);
    now = 25 * 60 * 60 * 1000;
    await guard.check("https://a.example/no", AGENT);
    expect(urls).toHaveLength(4);
  });

  it("treats a 4xx robots.txt as allow-all, except 429", async () => {
    for (const status of [401, 403, 404, 410]) {
      const guard = createRobotsGuard({
        fetcher: siteFetcher("", status).fetcher,
      });
      await expect(guard.check("https://a.example/x", AGENT)).resolves.toEqual({
        allowed: true,
        rule: null,
      });
    }
    const limited = createRobotsGuard({
      fetcher: siteFetcher("", 429).fetcher,
      sleep: async () => undefined,
    });
    await expect(
      limited.check("https://a.example/x", AGENT),
    ).resolves.toMatchObject({
      allowed: false,
      detail: "HTTP 429",
      httpStatus: 429,
    });
  });

  it("backs off a 429 robots.txt, asks again, and keeps a lasting 429 for only a minute", async () => {
    const { fetcher, urls } = siteFetcher("", 429);
    let now = 0;
    const slept: number[] = [];
    const guard = createRobotsGuard({
      fetcher,
      now: () => now,
      sleep: async (ms) => {
        slept.push(ms);
      },
    });
    await expect(guard.check("https://a.example/x", AGENT)).resolves.toEqual({
      allowed: false,
      reason: "unavailable",
      robotsUrl: "https://a.example/robots.txt",
      detail: "HTTP 429",
      httpStatus: 429,
      retryAfterMs: null,
    });
    expect(slept).toEqual([5000, 10_000, 20_000]);
    expect(urls).toHaveLength(4);
    now = 59 * 1000;
    await guard.check("https://a.example/x", AGENT);
    expect(urls).toHaveLength(4);
    now = 61 * 1000;
    await guard.check("https://a.example/x", AGENT);
    expect(urls).toHaveLength(8);

    // Recovered after one Retry-After: read and cached for the day.
    let calls = 0;
    const recovering = createRobotsGuard({
      fetcher: async () => {
        calls += 1;
        return calls === 1
          ? {
              ...textResponse("", 429),
              headers: {
                get: (name: string) =>
                  name.toLowerCase() === "retry-after" ? "7" : null,
              },
            }
          : textResponse("User-agent: *\nDisallow: /no");
      },
      sleep: async (ms) => {
        slept.push(ms);
      },
    });
    await expect(
      recovering.check("https://a.example/yes", AGENT),
    ).resolves.toEqual({ allowed: true, rule: null });
    expect(slept.at(-1)).toBe(7000);
    expect(calls).toBe(2);
  });

  it("lets the caller's throttle hold a 429 back-off, and stops when the caller's budget is spent", async () => {
    const { fetcher, urls } = siteFetcher("", 429);
    const paused: number[] = [];
    const guard = createRobotsGuard({
      fetcher,
      sleep: () => Promise.reject(new Error("no sleep under a throttle")),
    });
    await expect(
      guard.check("https://a.example/x", AGENT, {
        schedule: (_hostname, task) => task(),
        pause: (_hostname, ms) => {
          paused.push(ms);
          return paused.length < 2;
        },
      }),
    ).resolves.toMatchObject({ allowed: false, httpStatus: 429 });
    expect(paused).toEqual([5000, 10_000]);
    expect(urls).toHaveLength(2);
  });

  it("treats a 5xx, network failure or oversized robots.txt as unavailable, and asks again after ten minutes", async () => {
    const { fetcher, urls } = siteFetcher("", 503);
    let now = 0;
    const guard = createRobotsGuard({ fetcher, now: () => now });
    await expect(guard.check("https://a.example/x", AGENT)).resolves.toEqual({
      allowed: false,
      reason: "unavailable",
      robotsUrl: "https://a.example/robots.txt",
      detail: "HTTP 503",
    });
    // Asked twice, then not again for ten minutes.
    expect(urls).toHaveLength(2);
    now = 9 * 60 * 1000;
    await guard.check("https://a.example/x", AGENT);
    expect(urls).toHaveLength(2);
    now = 11 * 60 * 1000;
    await guard.check("https://a.example/x", AGENT);
    expect(urls).toHaveLength(4);

    const offline = createRobotsGuard({
      fetcher: siteFetcher(new Error("ECONNRESET")).fetcher,
    });
    await expect(
      offline.check("https://a.example/x", AGENT),
    ).resolves.toMatchObject({ detail: "request failed: ECONNRESET" });

    const huge = createRobotsGuard({
      fetcher: siteFetcher("#".repeat(MAX_ROBOTS_BYTES + 1)).fetcher,
    });
    await expect(
      huge.check("https://a.example/x", AGENT),
    ).resolves.toMatchObject({ allowed: false, reason: "unavailable" });
  });

  it("asks once more before calling robots.txt unavailable", async () => {
    let calls = 0;
    const fetcher: CollectorFetcher = async () => {
      calls += 1;
      if (calls === 1) {
        throw new Error("ETIMEDOUT");
      }
      return textResponse("User-agent: *\nDisallow: /no");
    };
    const guard = createRobotsGuard({ fetcher });
    await expect(guard.check("https://a.example/yes", AGENT)).resolves.toEqual({
      allowed: true,
      rule: null,
    });
    expect(calls).toBe(2);
  });

  it("times out a robots.txt that never answers", async () => {
    const fetcher: CollectorFetcher = (_url, init) =>
      new Promise((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () =>
          reject(new Error("aborted")),
        );
      });
    const guard = createRobotsGuard({ fetcher, timeoutMs: 10 });
    await expect(guard.check("https://a.example/x", AGENT)).resolves.toEqual({
      allowed: false,
      reason: "unavailable",
      robotsUrl: "https://a.example/robots.txt",
      detail: "timed out after 10ms",
    });
  });

  it("never needs robots.txt to read robots.txt", async () => {
    const { fetcher, urls } = siteFetcher("", 503);
    const guard = createRobotsGuard({ fetcher });
    await expect(
      guard.check("https://a.example/robots.txt", AGENT),
    ).resolves.toEqual({ allowed: true, rule: null });
    expect(urls).toEqual([]);
  });

  it("sends our user agent and runs under the caller's schedule", async () => {
    const seen: { url: string; agent: string | null }[] = [];
    const fetcher: CollectorFetcher = async (url, init) => {
      seen.push({
        url,
        agent: new Headers(init?.headers).get("user-agent"),
      });
      return textResponse("");
    };
    const scheduled: string[] = [];
    const guard = createRobotsGuard({ fetcher });
    await guard.check("https://a.example/x", AGENT, {
      schedule: (hostname, task) => {
        scheduled.push(hostname);
        return task();
      },
    });
    expect(seen).toEqual([
      { url: "https://a.example/robots.txt", agent: AGENT },
    ]);
    expect(scheduled).toEqual(["a.example"]);
  });
});

describe("the default guard", () => {
  it("is allow-all under unit tests and can be replaced", async () => {
    expect(defaultRobotsGuard()).toBe(allowAllRobots);
    const strict: RobotsGuard = createRobotsGuard({
      fetcher: siteFetcher("User-agent: *\nDisallow: /").fetcher,
    });
    const previous = setDefaultRobotsGuard(strict);
    try {
      expect(previous).toBe(allowAllRobots);
      const { fetcher, urls } = siteFetcher("", 404);
      await expect(
        fetchTextWithStatus("https://a.example/jobs", {
          fetcher,
          allowedHosts: ["a.example"],
          allowedHostRelation: "exact",
        }),
      ).rejects.toMatchObject({ code: "robots_disallowed" });
      expect(urls).toEqual([]);
    } finally {
      setDefaultRobotsGuard(previous);
    }
  });

  it("reads robots.txt through the request's own fetcher, one cache per fetcher", async () => {
    const previous = setDefaultRobotsGuard(null);
    try {
      expect(defaultRobotsGuard()).not.toBe(allowAllRobots);
      const { fetcher, urls } = siteFetcher("User-agent: *\nDisallow: /no");
      expect(defaultRobotsGuard(fetcher)).toBe(defaultRobotsGuard(fetcher));
      const policy = {
        fetcher,
        allowedHosts: ["a.example"],
        allowedHostRelation: "exact" as const,
      };
      await fetchTextWithStatus("https://a.example/yes", policy);
      await expect(
        fetchTextWithStatus("https://a.example/no", policy),
      ).rejects.toMatchObject({ code: "robots_disallowed" });
      expect(urls).toEqual([
        "https://a.example/robots.txt",
        "https://a.example/yes",
      ]);
    } finally {
      setDefaultRobotsGuard(previous);
    }
  });
});

describe("fetchTextWithStatus robots enforcement", () => {
  const hostPolicy = {
    allowedHosts: ["a.example"],
    allowedHostRelation: "exact" as const,
  };

  it("refuses a disallowed URL without requesting it, naming the host and rule", async () => {
    const { fetcher, urls } = siteFetcher("User-agent: *\nDisallow: /private");
    const error = await fetchTextWithStatus(
      "https://a.example/private/jobs?page=2",
      { ...hostPolicy, fetcher, robots: createRobotsGuard({ fetcher }) },
    ).catch((caught: Error) => caught);

    expect(error).toBeInstanceOf(CollectorError);
    expect(error).toMatchObject({
      code: "robots_disallowed",
      status: null,
      message:
        "robots.txt on a.example disallows /private/jobs?page=2 for BuffaloProjectsJobsCollector (User-agent: *, Disallow: /private)",
    });
    expect(urls).toEqual(["https://a.example/robots.txt"]);
  });

  it("fails loudly, without fetching the page, when robots.txt is unavailable", async () => {
    const { fetcher, urls } = siteFetcher("", 500);
    await expect(
      fetchTextWithStatus("https://a.example/jobs", {
        ...hostPolicy,
        fetcher,
        retries: 3,
        retryDelayMs: 1,
        robots: createRobotsGuard({ fetcher }),
      }),
    ).rejects.toMatchObject({
      code: "robots_unavailable",
      message:
        "robots.txt on a.example could not be read (HTTP 500); not fetching /jobs until it answers",
    });
    expect(urls).toEqual([
      "https://a.example/robots.txt",
      "https://a.example/robots.txt",
    ]);
  });

  it("matches the request's own user agent", async () => {
    const robots =
      "User-agent: BuffaloProjectsAccuracyAudit\nDisallow: /\n\nUser-agent: *\nAllow: /";
    const { fetcher } = siteFetcher(robots);
    const robotsGuard = createRobotsGuard({ fetcher });
    await expect(
      fetchTextWithStatus("https://a.example/jobs", {
        ...hostPolicy,
        fetcher,
        robots: robotsGuard,
      }),
    ).resolves.toMatchObject({ status: 200 });
    await expect(
      fetchTextWithStatus("https://a.example/jobs", {
        ...hostPolicy,
        fetcher,
        robots: robotsGuard,
        userAgent: "BuffaloProjectsAccuracyAudit/1.0 (+https://x.example)",
      }),
    ).rejects.toMatchObject({ code: "robots_disallowed" });
  });

  it("asks robots.txt through the shared host throttle", async () => {
    const { fetcher } = siteFetcher("");
    const throttle = new HostThrottle();
    const hosts: string[] = [];
    const run = throttle.run.bind(throttle);
    throttle.run = (hostname, task) => {
      hosts.push(hostname);
      return run(hostname, task);
    };
    await fetchTextWithStatus("https://a.example/jobs", {
      ...hostPolicy,
      fetcher,
      throttle,
      robots: createRobotsGuard({ fetcher }),
    });
    expect(hosts).toEqual(["a.example", "a.example"]);
  });

  it("refuses an unapproved host before asking its robots.txt", async () => {
    const { fetcher, urls } = siteFetcher("");
    await expect(
      fetchTextWithStatus("https://evil.example/jobs", {
        ...hostPolicy,
        fetcher,
        robots: createRobotsGuard({ fetcher }),
      }),
    ).rejects.toMatchObject({ code: "unapproved_host" });
    await expect(
      fetchTextWithStatus("https://a.example/jobs", {
        fetcher,
        robots: createRobotsGuard({ fetcher }),
      }),
    ).rejects.toMatchObject({ code: "unapproved_host" });
    expect(urls).toEqual([]);
  });
});

describe("UKG collector under UKG's robots.txt", () => {
  it("fails the source with robots_disallowed instead of reading the listing search", async () => {
    const boardUrl =
      "https://ecmc462.rec.pro.ukg.net/ERI1003ECMC/JobBoard/4d1858fb-5b2a-499b-a320-4f1f4e5bcb06";
    const { fetcher, urls } = siteFetcher(UKG_ROBOTS);

    const result = await collectUkgRecruitingJobsResult(
      { boardUrl, sourceId: "ecmc", organization: "ECMC" },
      { fetcher, robots: createRobotsGuard({ fetcher }) },
    );

    expect(urls).toEqual(["https://ecmc462.rec.pro.ukg.net/robots.txt"]);
    expect(result.status).toBe("failed");
    expect(result.jobs).toEqual([]);
    expect(result.failures).toEqual([
      expect.objectContaining({
        kind: "listing",
        code: "robots_disallowed",
        message: expect.stringContaining(
          "robots.txt on ecmc462.rec.pro.ukg.net disallows /ERI1003ECMC/JobBoard/4d1858fb-5b2a-499b-a320-4f1f4e5bcb06/JobBoardView/LoadSearchResults",
        ),
      }),
    ]);
  });
});
