import { beforeEach, describe, expect, it, vi } from "vitest";

import { GET } from "./route";

import type { PublishedEvent } from "@/events/schema";
import type { PublishedJob } from "@/jobs/publishedSnapshot";
import {
  createOutboundRedirect,
  resolveOutboundDestination,
} from "@/lib/outboundClicks";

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

function call(kind: string, id: string, query = "", userAgent = BROWSER) {
  return handler(
    new Request(`https://buffaloprojects.com/go/${kind}/${id}${query}`, {
      headers: userAgent ? { "user-agent": userAgent } : {},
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

  it("serves the published-data route for an unknown listing as a 404", async () => {
    const response = await GET(
      new Request("https://buffaloprojects.com/go/job/not-a-real-job"),
      { params: Promise.resolve({ kind: "job", id: "not-a-real-job" }) },
    );
    expect(response.status).toBe(404);
  });
});
