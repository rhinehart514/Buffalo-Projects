// @vitest-environment jsdom
import "@/lib/http/testRobots";

import { describe, expect, it } from "vitest";
import { z } from "zod";

import { HostThrottle } from "@/lib/http/hostThrottle";
import type { CollectorFetcher } from "@/lib/http/collectionTypes";
import { publishedJob } from "../facts";
import {
  advanceLivenessStrikes,
  checkJobLiveness,
  redirectedToListing,
  type LivenessCheck,
} from "../liveness";
import { normalizeJobPosting } from "../normalize";
import { FORTY_THREE_NORTH_SOURCE } from "../sourceRegistry";
import type { PublishedJob } from "../schema";

import type {
  CachedJsonValue,
  ExtractionCache,
} from "@/services/groundedExtraction";
import { emptyJevStats } from "@/services/jev";
import { fakeJev, noulAnswer } from "@/test/fakeJev";

const AT = "2026-09-29T12:00:00.000Z";
const FILLER =
  "We build software for manufacturers across Western New York. You will work with a small team on data pipelines, customer integrations, and the tools our operators use every day. ";

/** Posting pages as the hiring systems serve them. */
const OPEN_PAGE = `<html><body><nav>Careers</nav><main><h1>Data Engineer</h1><p>${FILLER.repeat(2)}</p><a href="/apply?token=abc">Apply now</a></main><script>window.token="x1"</script></body></html>`;
const CLOSED_PAGE = `<html><body><main><h1>Data Engineer</h1><p>This position is no longer accepting applications.</p><p>${FILLER.repeat(2)}</p></main></body></html>`;
const EMPTY_SHELL = `<html><body><div id="root"></div><script src="/app.js"></script></body></html>`;

function boardJob(id: string, url: string): PublishedJob {
  return publishedJob(
    normalizeJobPosting({
      sourceId: FORTY_THREE_NORTH_SOURCE.sourceId,
      externalId: id,
      title: "Data Engineer",
      employer: "Example Portfolio Company",
      applicationUrl: url,
      freshness: "current",
    }),
    AT,
    "source-reported",
  );
}

function page(body: string, url: string, status = 200) {
  const length = String(new TextEncoder().encode(body).byteLength);
  return {
    ok: status >= 200 && status < 300,
    status,
    url,
    headers: {
      get: (name: string) =>
        name.toLowerCase() === "content-length" ? length : null,
    },
    text: async () => body,
  };
}

/** Serves each URL its fixture; a redirect answers from `answeredFrom`. */
function fixtures(
  routes: Record<
    string,
    { body?: string; status?: number; answeredFrom?: string }
  >,
): CollectorFetcher {
  return async (url) => {
    const route = routes[url];
    if (!route) {
      throw new Error(`unexpected fetch ${url}`);
    }
    return page(route.body ?? "", route.answeredFrom ?? url, route.status);
  };
}

function memoryCache(): ExtractionCache {
  const entries = new Map<string, CachedJsonValue>();
  return {
    read: async (key) => entries.get(key),
    write: async (key, value) => {
      entries.set(key, value);
    },
  };
}

/** Answers "accepting" by whether the page says it closed. */
function pageReadingJev(closed: number, open: number) {
  const stateSchema = z.object({ page: z.string() });
  return fakeJev((request) => ({
    accepting: noulAnswer(
      stateSchema.parse(request.state).page.includes("no longer accepting")
        ? closed
        : open,
    ),
  }));
}

const fetchOptions = (fetcher: CollectorFetcher) => ({
  fetcher,
  retries: 0,
  throttle: new HostThrottle(),
});

describe("posting liveness", () => {
  it("reads 404, 410, and a redirect to the careers listing as dead", async () => {
    const jobs = [
      boardJob("a", "https://jobs.example.test/acme/jobs/1"),
      boardJob("b", "https://jobs.example.test/acme/jobs/2"),
      boardJob("c", "https://jobs.example.test/acme/jobs/3"),
      boardJob("d", "https://jobs.example.test/acme/jobs/4"),
    ];
    const { checks } = await checkJobLiveness(jobs, {
      run: null,
      fetch: fetchOptions(
        fixtures({
          "https://jobs.example.test/acme/jobs/1": { status: 404 },
          "https://jobs.example.test/acme/jobs/2": { status: 410 },
          "https://jobs.example.test/acme/jobs/3": {
            body: OPEN_PAGE,
            answeredFrom: "https://jobs.example.test/acme",
          },
          "https://jobs.example.test/acme/jobs/4": { status: 503 },
        }),
      ),
    });

    expect(checks.map((check) => [check.signal, check.evidence])).toEqual([
      ["dead", "http-404"],
      ["dead", "http-410"],
      ["dead", "redirected-to-listing"],
      ["unchecked", "unreachable"],
    ]);
  });

  it("asks Jev whether the page still takes applications, behind the gate", async () => {
    const jobs = [
      boardJob("open", "https://jobs.example.test/acme/jobs/open"),
      boardJob("closed", "https://jobs.example.test/acme/jobs/closed"),
      boardJob("shell", "https://jobs.example.test/acme/jobs/shell"),
    ];
    const jev = pageReadingJev(0.03, 0.96);
    const { checks, stats } = await checkJobLiveness(jobs, {
      run: jev.run,
      fetch: fetchOptions(
        fixtures({
          "https://jobs.example.test/acme/jobs/open": { body: OPEN_PAGE },
          "https://jobs.example.test/acme/jobs/closed": { body: CLOSED_PAGE },
          "https://jobs.example.test/acme/jobs/shell": { body: EMPTY_SHELL },
        }),
      ),
    });

    expect(checks.map((check) => [check.signal, check.evidence])).toEqual([
      ["alive", "page-open"],
      ["dead", "page-closed"],
      ["unchecked", "no-page-text"],
    ]);
    expect(stats.calls).toBe(2);
    // Jev reads the visible text: no scripts, navigation, or link targets.
    const [firstRequest] = jev.calls.mock.calls[0] ?? [];
    expect(JSON.stringify(firstRequest?.state)).not.toMatch(
      /token|Careers|window/,
    );
  });

  it("keeps an unsure verdict and skips Jev without a key", async () => {
    const job = boardJob("maybe", "https://jobs.example.test/acme/jobs/maybe");
    const fetch = fetchOptions(
      fixtures({
        "https://jobs.example.test/acme/jobs/maybe": { body: OPEN_PAGE },
      }),
    );

    const unsure = await checkJobLiveness([job], {
      run: pageReadingJev(0.5, 0.5).run,
      fetch,
    });
    expect(unsure.checks[0]).toMatchObject({
      signal: "unsure",
      evidence: "page-unsure",
      probability: 0.5,
    });

    const keyless = await checkJobLiveness([job], { run: null, fetch });
    expect(keyless.checks[0]).toMatchObject({
      signal: "unchecked",
      evidence: "no-verdict",
    });
  });

  it("asks once per page text: an unchanged page is a cache hit", async () => {
    const job = boardJob("same", "https://jobs.example.test/acme/jobs/same");
    const jev = pageReadingJev(0.03, 0.96);
    const cache = memoryCache();
    const options = {
      run: jev.run,
      cache,
      fetch: fetchOptions(
        fixtures({
          "https://jobs.example.test/acme/jobs/same": { body: OPEN_PAGE },
        }),
      ),
    };

    await checkJobLiveness([job], options);
    const second = await checkJobLiveness([job], options);

    expect(jev.calls).toHaveBeenCalledTimes(1);
    expect(second.stats.cacheHits).toBe(1);
    expect(second.checks[0]?.signal).toBe("alive");
  });

  it("counts a linked description's 404 without fetching the posting", async () => {
    const job = boardJob("gone", "https://jobs.example.test/acme/jobs/gone");
    const { checks } = await checkJobLiveness([job], {
      run: null,
      fetch: fetchOptions(fixtures({})),
      observations: new Map([
        [job.id ?? "", { signal: "dead", evidence: "description-gone" }],
      ]),
    });
    expect(checks[0]).toMatchObject({
      signal: "dead",
      evidence: "description-gone",
    });
  });

  it("knows a listing redirect from a canonical one", () => {
    const posting = "https://boards.example.test/acme/jobs/123";
    expect(
      redirectedToListing(posting, "https://boards.example.test/acme"),
    ).toBe(true);
    expect(redirectedToListing(posting, "https://boards.example.test/")).toBe(
      true,
    );
    expect(
      redirectedToListing(
        posting,
        "https://boards.example.test/acme/jobs/123?error=true",
      ),
    ).toBe(true);
    expect(redirectedToListing(posting, `${posting}/`)).toBe(false);
    expect(
      redirectedToListing(posting, "https://boards.example.test/acme/jobs/124"),
    ).toBe(false);
  });
});

describe("liveness strikes", () => {
  function check(
    key: string,
    signal: LivenessCheck["signal"],
    evidence: LivenessCheck["evidence"] = "http-404",
  ): LivenessCheck {
    return {
      key,
      sourceId: FORTY_THREE_NORTH_SOURCE.sourceId,
      title: "Data Engineer",
      url: null,
      signal,
      evidence,
      probability: null,
    };
  }

  it("removes a job only on its second dead signal in a row", () => {
    const published = new Set(["a", "b", "c", "d"]);
    const first = advanceLivenessStrikes(
      {},
      [check("a", "dead"), check("b", "alive", "page-open")],
      published,
      AT,
      emptyJevStats(),
    );
    expect(first.dead.size).toBe(0);
    expect(first.strikes).toEqual({
      a: { strikes: 1, lastStrikeAt: AT, evidence: "http-404" },
    });

    const second = advanceLivenessStrikes(
      first.strikes,
      [check("a", "dead", "page-closed")],
      published,
      "2026-09-30T12:00:00.000Z",
      emptyJevStats(),
    );
    expect([...second.dead]).toEqual(["a"]);
    expect(second.report.removed).toEqual(["a"]);
    expect(second.strikes).toEqual({});
  });

  it("clears strikes on an open page and keeps them through inconclusive checks", () => {
    const previous = {
      a: { strikes: 1, lastStrikeAt: AT, evidence: "http-404" },
      b: { strikes: 1, lastStrikeAt: AT, evidence: "http-404" },
      c: { strikes: 1, lastStrikeAt: AT, evidence: "http-404" },
      gone: { strikes: 1, lastStrikeAt: AT, evidence: "http-404" },
    };
    const next = advanceLivenessStrikes(
      previous,
      [
        check("a", "alive", "page-open"),
        check("b", "unchecked", "unreachable"),
        check("c", "unsure", "page-unsure"),
      ],
      new Set(["a", "b", "c"]),
      "2026-09-30T12:00:00.000Z",
      emptyJevStats(),
    );

    expect(Object.keys(next.strikes)).toEqual(["b", "c"]);
    expect(next.dead.size).toBe(0);
    expect(next.report.unsure.map((entry) => entry.key)).toEqual(["c"]);
    expect(next.report.signals).toEqual({
      dead: 0,
      alive: 1,
      unsure: 1,
      unchecked: 1,
    });
  });
});

describe("DirectEmployers public job records", () => {
  const guid = "A".repeat(32);
  const detail = "https://microsites.dejobs.org/";
  const job = boardJob(
    "R123",
    "https://mtb.dejobs.org/buffalo-ny/teller/" + guid + "/job/",
  );
  it.each([
    { reqid: "R123", title: "Teller", signal: "alive" },
    { reqid: "R123", title: "Teller", deleted_at: null, signal: "alive" },
    { reqid: "R123", title: "Teller", deleted_at: " ", signal: "alive" },
    { reqid: "R123", deleted_at: null, signal: "unchecked" },
    {
      reqid: "R123",
      title: "Teller",
      deleted_at: "2026-12-16",
      signal: "dead",
    },
    { reqid: "other", title: "Teller", signal: "unchecked" },
    { reqid: "R123", signal: "unchecked" },
  ])(
    "uses matching detail evidence for $signal",
    async ({ signal, ...record }) => {
      const { checks } = await checkJobLiveness([job], {
        run: null,
        fetch: {
          fetcher: fixtures({
            [detail + "ALL_JOBS/" + guid + ".json"]: {
              body: JSON.stringify({ guid, ...record }),
            },
          }),
          throttle: new HostThrottle(() => ({
            concurrency: 1,
            minIntervalMs: 0,
          })),
        },
      });
      expect(checks[0]?.signal).toBe(signal);
    },
  );
  it("uses Ryder's own folder and ignores transient failures", async () => {
    const driver = boardJob(
      "R123",
      "https://jobs.ryder.com/buffalo-ny/driver/" + guid + "/job/",
    );
    const { checks } = await checkJobLiveness([driver, job], {
      run: null,
      fetch: {
        retries: 0,
        fetcher: fixtures({
          [detail + "jobs-ryder-com/data/" + guid + ".json"]: {
            body: JSON.stringify({ guid, reqid: "R123", title: "Driver" }),
          },
          [detail + "ALL_JOBS/" + guid + ".json"]: { status: 503 },
        }),
        throttle: new HostThrottle(() => ({
          concurrency: 1,
          minIntervalMs: 0,
        })),
      },
    });
    expect(checks.map((x) => x.signal)).toEqual(["alive", "unchecked"]);
  });
});
