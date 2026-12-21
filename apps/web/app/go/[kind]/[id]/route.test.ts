import { beforeEach, describe, expect, it, vi } from "vitest";

import { GET } from "./route";

import type { PublishedEvent } from "@/events/schema";
import type { PublishedJob } from "@/jobs/publishedSnapshot";
import {
  createOutboundRedirect,
  resolveOutboundDestination,
} from "@/adapters/outboundClicks";

const BROWSER =
  "Mozilla/5.0 (Macintosh; Intel Mac OS X 14_0) AppleWebKit/537.36 Chrome/130 Safari/537.36";

let job: PublishedJob | null = null;
let event: PublishedEvent | null = null;
const record = vi.fn();
const findJob = vi.fn(() => job);
const handler = createOutboundRedirect({
  resolve: (request) =>
    resolveOutboundDestination(request, { findJob, findEvent: () => event }),
  record,
});

// What a browser sends when a person follows a link.
const NAVIGATION = {
  "sec-fetch-mode": "navigate",
  "sec-fetch-site": "same-origin",
  "sec-fetch-dest": "document",
  "sec-fetch-user": "?1",
};

function call(kind: string, id: string, query = "", userAgent = BROWSER) {
  return handler(
    new Request(`https://buffaloprojects.com/go/${kind}/${id}${query}`, {
      headers: userAgent
        ? { "user-agent": userAgent, ...NAVIGATION }
        : NAVIGATION,
    }),
    { params: Promise.resolve({ kind, id }) },
  );
}

function jobWith(applicationUrl: string): PublishedJob {
  // SAFETY: a test double carrying only the fields resolution reads.
  return {
    sourceId: "acme-careers",
    employer: "Acme",
    applicationUrl,
    url: "https://jobs.acme.example/1",
    source: { organization: "Acme", sourceUrl: "https://acme.example/careers" },
  } as PublishedJob;
}

function nightEvent(): PublishedEvent {
  // SAFETY: a test double carrying only the fields resolution reads.
  return {
    sourceUrl: "https://org.example/events/night",
    source: { id: "org-feed", canonicalUrl: "https://org.example/events" },
    organization: { name: "Org" },
  } as PublishedEvent;
}

beforeEach(() => {
  job = null;
  event = null;
  record.mockReset();
  findJob.mockClear();
});

describe("GET /go/[kind]/[id]", () => {
  it("302s to the exact published apply URL and counts the click", async () => {
    job = jobWith("https://jobs.acme.example/apply/1?ref=x");
    const response = await call("job", "acme-engineer-abc");
    expect(response.status).toBe(302);
    expect(response.headers.get("location")).toBe(
      "https://jobs.acme.example/apply/1?ref=x",
    );
    expect(response.headers.get("cache-control")).toBe("no-store");
    expect(response.headers.get("x-robots-tag")).toContain("noindex");
    expect(response.headers.get("set-cookie")).toBeNull();
    expect(findJob).toHaveBeenCalledWith("acme-engineer-abc");
    expect(record).toHaveBeenCalledWith(
      expect.objectContaining({
        kind: "job",
        listingId: "acme-engineer-abc",
        to: "apply",
      }),
      expect.any(Request),
    );
  });

  it("redirects to an event source page", async () => {
    event = nightEvent();
    const response = await call("event", "night", "?to=source");
    expect(response.status).toBe(302);
    expect(response.headers.get("location")).toBe("https://org.example/events");
  });

  it("never reads a destination from the request", async () => {
    const response = await call(
      "job",
      "missing",
      "?to=https%3A%2F%2Fevil.example&url=https://evil.example",
    );
    expect(response.status).toBe(404);
    expect(response.headers.get("location")).toBeNull();
  });

  it("404s for unknown ids, unsafe URLs and bad kinds", async () => {
    expect((await call("job", "missing")).status).toBe(404);
    expect((await call("project", "x")).status).toBe(404);
    job = jobWith("javascript:alert(1)");
    expect((await call("job", "x")).status).toBe(404);
    expect(record).not.toHaveBeenCalled();
  });

  it("redirects crawlers without counting them", async () => {
    event = nightEvent();
    const response = await call("event", "night", "", "Googlebot/2.1");
    expect(response.status).toBe(302);
    expect(record).not.toHaveBeenCalled();
  });

  it("redirects requests without Sec-Fetch-Mode without counting them", async () => {
    job = jobWith("https://jobs.acme.example/apply/1");
    // App Hosting gives the app "Google" as every user agent, so a crawler
    // or script looks like this: no fetch metadata, nothing to filter on.
    const response = await handler(
      new Request("https://buffaloprojects.com/go/job/acme-1", {
        headers: { "user-agent": "Google" },
      }),
      { params: Promise.resolve({ kind: "job", id: "acme-1" }) },
    );
    expect(response.status).toBe(302);
    expect(record).not.toHaveBeenCalled();
  });

  it('counts a person\'s click on App Hosting, where every user agent is "Google"', async () => {
    job = jobWith("https://jobs.acme.example/apply/1");
    const response = await call("job", "acme-1", "", "Google");
    expect(response.status).toBe(302);
    expect(record).toHaveBeenCalledTimes(1);
  });

  it("waits for the count, but never longer than its budget", async () => {
    job = jobWith("https://jobs.acme.example/apply/1");
    let finished = false;
    const counted = createOutboundRedirect({
      resolve: (request) =>
        resolveOutboundDestination(request, {
          findJob,
          findEvent: () => event,
        }),
      record: async () => {
        await new Promise((resolve) => setTimeout(resolve, 5));
        finished = true;
      },
    });
    const params = { params: Promise.resolve({ kind: "job", id: "acme-1" }) };
    const url = "https://buffaloprojects.com/go/job/acme-1";
    await counted(
      new Request(url, { headers: { "user-agent": BROWSER, ...NAVIGATION } }),
      params,
    );
    expect(finished).toBe(true);

    const stuck = createOutboundRedirect({
      resolve: (request) =>
        resolveOutboundDestination(request, {
          findJob,
          findEvent: () => event,
        }),
      record: () => new Promise<void>(() => {}),
      countBudgetMs: 10,
    });
    const response = await stuck(
      new Request(url, { headers: { "user-agent": BROWSER, ...NAVIGATION } }),
      {
        params: Promise.resolve({ kind: "job", id: "acme-1" }),
      },
    );
    expect(response.status).toBe(302);
  });

  it("redirects HEAD, prefetch and non-navigation loads without counting them", async () => {
    job = jobWith("https://jobs.acme.example/apply/1");
    const sends = (init: RequestInit) =>
      handler(
        new Request("https://buffaloprojects.com/go/job/acme-1", {
          ...init,
          headers: { "user-agent": BROWSER, ...init.headers },
        }),
        { params: Promise.resolve({ kind: "job", id: "acme-1" }) },
      );
    for (const init of [
      { method: "HEAD" },
      { headers: { purpose: "prefetch" } },
      { headers: { "sec-purpose": "prefetch;prerender" } },
      { headers: { "next-router-prefetch": "1", rsc: "1" } },
      { headers: { "sec-fetch-mode": "cors", "sec-fetch-dest": "empty" } },
      // A crawler that behaves as a browser, asking for the address directly.
      { headers: { ...NAVIGATION, "sec-fetch-site": "none" } },
      { headers: { "sec-fetch-mode": "no-cors", "sec-fetch-dest": "image" } },
    ] satisfies RequestInit[]) {
      const response = await sends(init);
      expect(response.status, JSON.stringify(init)).toBe(302);
      expect(response.headers.get("location")).toBe(
        "https://jobs.acme.example/apply/1",
      );
    }
    expect(record).not.toHaveBeenCalled();

    const clicked = await sends({
      headers: {
        "sec-fetch-mode": "navigate",
        "sec-fetch-site": "same-origin",
        "sec-fetch-dest": "document",
        "sec-fetch-user": "?1",
      },
    });
    expect(clicked.status).toBe(302);
    expect(record).toHaveBeenCalledTimes(1);
    expect(record).toHaveBeenCalledWith(
      expect.objectContaining({ listingId: "acme-1" }),
      expect.any(Request),
    );
  });

  it("serves the published-data route for an unknown listing as a 404", async () => {
    const response = await GET(
      new Request("https://buffaloprojects.com/go/job/not-a-real-job"),
      { params: Promise.resolve({ kind: "job", id: "not-a-real-job" }) },
    );
    expect(response.status).toBe(404);
  });
});
