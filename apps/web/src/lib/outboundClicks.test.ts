import { describe, expect, it, vi } from "vitest";

import {
  createOutboundClickRecorder,
  isLikelyBot,
  outboundClickDocId,
  resolveOutboundDestination,
  type OutboundClickIncrement,
  type OutboundDestination,
  type OutboundLookups,
} from "./outboundClicks";

import type { PublishedEvent } from "@/events/schema";
import type { PublishedJob } from "@/jobs/publishedSnapshot";

function job(overrides: Partial<PublishedJob> = {}): PublishedJob {
  // SAFETY: a test double carrying only the fields resolution reads.
  return {
    sourceId: "acme-careers",
    employer: "Acme",
    applicationUrl: "https://jobs.acme.example/apply/1",
    url: "https://jobs.acme.example/1",
    source: { organization: "Acme", sourceUrl: "https://acme.example/careers" },
    ...overrides,
  } as PublishedJob;
}

function event(): PublishedEvent {
  // SAFETY: a test double carrying only the fields resolution reads.
  return {
    sourceUrl: "https://org.example/events/night",
    source: { id: "org-feed", canonicalUrl: "https://org.example/events" },
    organization: { name: "Org" },
  } as PublishedEvent;
}

function lookups(found: Partial<OutboundLookups> = {}): OutboundLookups {
  return { findJob: () => null, findEvent: () => null, ...found };
}

describe("resolveOutboundDestination", () => {
  it("uses the published apply URL, then the source page on request", () => {
    const deps = lookups({ findJob: () => job() });
    expect(
      resolveOutboundDestination(
        { kind: "job", id: "acme-1", to: "apply" },
        deps,
      ),
    ).toEqual({
      kind: "job",
      listingId: "acme-1",
      to: "apply",
      url: "https://jobs.acme.example/apply/1",
      organization: "Acme",
      sourceId: "acme-careers",
    });
    expect(
      resolveOutboundDestination(
        { kind: "job", id: "acme-1", to: "source" },
        deps,
      )?.url,
    ).toBe("https://acme.example/careers");
  });

  it("falls back to the listing URL when there is no apply URL", () => {
    const deps = lookups({ findJob: () => job({ applicationUrl: null }) });
    expect(
      resolveOutboundDestination({ kind: "job", id: "x", to: "apply" }, deps)
        ?.url,
    ).toBe("https://jobs.acme.example/1");
  });

  it("resolves event registration and source pages", () => {
    const deps = lookups({ findEvent: () => event() });
    expect(
      resolveOutboundDestination(
        { kind: "event", id: "night", to: "apply" },
        deps,
      ),
    ).toMatchObject({
      url: "https://org.example/events/night",
      organization: "Org",
      sourceId: "org-feed",
    });
    expect(
      resolveOutboundDestination(
        { kind: "event", id: "night", to: "source" },
        deps,
      )?.url,
    ).toBe("https://org.example/events");
  });

  it("refuses unknown listings and unsafe URLs", () => {
    expect(
      resolveOutboundDestination(
        { kind: "job", id: "x", to: "apply" },
        lookups(),
      ),
    ).toBeNull();
    for (const unsafe of [
      "javascript:alert(1)",
      "http://127.0.0.1/admin",
      "https://10.0.0.1/",
    ]) {
      const deps = lookups({ findJob: () => job({ applicationUrl: unsafe }) });
      expect(
        resolveOutboundDestination({ kind: "job", id: "x", to: "apply" }, deps),
      ).toBeNull();
    }
  });
});

describe("isLikelyBot", () => {
  it("skips crawlers, unfurlers and missing user agents", () => {
    expect(isLikelyBot(null)).toBe(true);
    expect(isLikelyBot("Mozilla/5.0 (compatible; Googlebot/2.1)")).toBe(true);
    expect(isLikelyBot("Slackbot-LinkExpanding 1.0")).toBe(true);
    expect(isLikelyBot("facebookexternalhit/1.1")).toBe(true);
    expect(
      isLikelyBot(
        "Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 Mobile/15E148 Safari/604.1",
      ),
    ).toBe(false);
  });
});

describe("createOutboundClickRecorder", () => {
  const destination: OutboundDestination = {
    kind: "job",
    listingId: "acme-engineer-abc",
    to: "apply",
    url: "https://jobs.acme.example/apply/1",
    organization: "Acme",
    sourceId: "acme-careers",
  };

  function setup(write: (increment: OutboundClickIncrement) => Promise<void>) {
    const tasks: Array<() => Promise<void>> = [];
    const warn = vi.fn();
    const record = createOutboundClickRecorder({
      configured: () => true,
      schedule: (task) => tasks.push(task),
      write,
      warn,
      today: () => "2026-10-16",
    });
    return { record, tasks, warn };
  }

  it("writes one aggregate increment per listing per day after the response", async () => {
    const write = vi.fn().mockResolvedValue(undefined);
    const { record, tasks } = setup(write);
    record(destination);
    expect(write).not.toHaveBeenCalled();
    await tasks[0]?.();
    expect(write).toHaveBeenCalledWith({
      docId: "job:acme-engineer-abc:2026-10-16",
      kind: "job",
      listingId: "acme-engineer-abc",
      to: "apply",
      organization: "Acme",
      sourceId: "acme-careers",
      date: "2026-10-16",
    });
  });

  it("contains write failures", async () => {
    const { record, tasks, warn } = setup(() =>
      Promise.reject(new Error("down")),
    );
    record(destination);
    await expect(tasks[0]?.()).resolves.toBeUndefined();
    expect(warn).toHaveBeenCalledWith("down");
  });

  it("does nothing without Firebase Admin configuration", () => {
    const schedule = vi.fn();
    createOutboundClickRecorder({
      configured: () => false,
      schedule,
      write: vi.fn(),
      warn: vi.fn(),
      today: () => "2026-10-16",
    })(destination);
    expect(schedule).not.toHaveBeenCalled();
  });

  it("keeps doc ids free of path separators", () => {
    expect(
      outboundClickDocId({ kind: "job", listingId: "a/b" }, "2026-10-16"),
    ).toBe("job:a%2Fb:2026-10-16");
  });
});
