import { describe, expect, it, vi } from "vitest";

import {
  admitOutboundClick,
  createOutboundClickRecorder,
  isLikelyBot,
  outboundClickDocId,
  resolveOutboundDestination,
  type OutboundClickIncrement,
  type OutboundDestination,
  type OutboundLookups,
} from "./outboundClicks";
import type { RateLimitClass } from "@/services/http/rateLimit";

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

function event(overrides: Partial<PublishedEvent> = {}): PublishedEvent {
  // SAFETY: a test double carrying only the fields resolution reads.
  return {
    sourceUrl: "https://org.example/events/night",
    source: { id: "org-feed", canonicalUrl: "https://org.example/events" },
    organization: { name: "Org" },
    ...overrides,
  } as PublishedEvent;
}

function lookups(found: Partial<OutboundLookups> = {}): OutboundLookups {
  return { findJob: () => null, findEvent: () => null, ...found };
}

describe("resolveOutboundDestination", () => {
  it("uses the published apply URL, then the source page on request", async () => {
    const deps = lookups({ findJob: () => job() });
    expect(
      await resolveOutboundDestination(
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
      (
        await resolveOutboundDestination(
          { kind: "job", id: "acme-1", to: "source" },
          deps,
        )
      )?.url,
    ).toBe("https://acme.example/careers");
  });

  it("falls back to the listing URL when there is no apply URL", async () => {
    const deps = lookups({ findJob: () => job({ applicationUrl: null }) });
    expect(
      (
        await resolveOutboundDestination(
          { kind: "job", id: "x", to: "apply" },
          deps,
        )
      )?.url,
    ).toBe("https://jobs.acme.example/1");
  });

  it("resolves event registration and source pages", async () => {
    const deps = lookups({ findEvent: () => event() });
    expect(
      await resolveOutboundDestination(
        { kind: "event", id: "night", to: "apply" },
        deps,
      ),
    ).toMatchObject({
      url: "https://org.example/events/night",
      organization: "Org",
      sourceId: "org-feed",
    });
    expect(
      (
        await resolveOutboundDestination(
          { kind: "event", id: "night", to: "source" },
          deps,
        )
      )?.url,
    ).toBe("https://org.example/events");
  });

  it("sends event registration to the ticket link the source published", async () => {
    const deps = lookups({
      findEvent: () => event({ ticketUrl: "https://tickets.example/night" }),
    });
    expect(
      (
        await resolveOutboundDestination(
          { kind: "event", id: "night", to: "apply" },
          deps,
        )
      )?.url,
    ).toBe("https://tickets.example/night");
    expect(
      (
        await resolveOutboundDestination(
          { kind: "event", id: "night", to: "source" },
          deps,
        )
      )?.url,
    ).toBe("https://org.example/events");
  });

  it("refuses unknown listings and unsafe URLs", async () => {
    expect(
      await resolveOutboundDestination(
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
        await resolveOutboundDestination(
          { kind: "job", id: "x", to: "apply" },
          deps,
        ),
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

  const request = new Request("https://buffaloprojects.com/go/job/x", {
    headers: { "x-forwarded-for": "203.0.113.9" },
  });

  function setup(
    write: (increment: OutboundClickIncrement) => Promise<void>,
    admit = vi.fn(async () => true),
  ) {
    const tasks: Array<() => Promise<void>> = [];
    const warn = vi.fn();
    const note = vi.fn();
    const record = createOutboundClickRecorder({
      configured: () => true,
      schedule: (task) => {
        tasks.push(task);
      },
      identify: () => "ip:203.0.113.9",
      admit,
      write,
      warn,
      note,
      today: () => "2026-10-16",
    });
    return { record, tasks, warn, admit, note };
  }

  it("writes one aggregate increment per listing per day", async () => {
    const write = vi.fn().mockResolvedValue(undefined);
    const { record, tasks, admit, note } = setup(write);
    void record(destination, request);
    expect(write).not.toHaveBeenCalled();
    await tasks[0]?.();
    expect(admit).toHaveBeenCalledWith(
      expect.objectContaining({ docId: "job:acme-engineer-abc:2026-10-16" }),
      "ip:203.0.113.9",
    );
    expect(write).toHaveBeenCalledWith({
      docId: "job:acme-engineer-abc:2026-10-16",
      kind: "job",
      listingId: "acme-engineer-abc",
      to: "apply",
      organization: "Acme",
      sourceId: "acme-careers",
      date: "2026-10-16",
    });
    expect(note).toHaveBeenCalledWith("counted");
  });

  it("skips the write when the visitor already counted or is over budget", async () => {
    const write = vi.fn().mockResolvedValue(undefined);
    const { record, tasks, note } = setup(
      write,
      vi.fn(async () => false),
    );
    void record(destination, request);
    await tasks[0]?.();
    expect(write).not.toHaveBeenCalled();
    expect(note).toHaveBeenCalledWith("refused");
  });

  it("hands the redirect the count to wait on when the schedule runs it now", async () => {
    const write = vi.fn().mockResolvedValue(undefined);
    const record = createOutboundClickRecorder({
      configured: () => true,
      schedule: (task) => task(),
      identify: () => "ip:203.0.113.9",
      admit: vi.fn(async () => true),
      write,
      warn: vi.fn(),
      note: vi.fn(),
      today: () => "2026-10-16",
    });
    await record(destination, request);
    expect(write).toHaveBeenCalledTimes(1);
  });

  it("contains write and admission failures", async () => {
    const { record, tasks, warn } = setup(() =>
      Promise.reject(new Error("down")),
    );
    void record(destination, request);
    await expect(tasks[0]?.()).resolves.toBeUndefined();
    expect(warn).toHaveBeenCalledWith("down");

    const failing = setup(
      vi.fn(),
      vi.fn(async () => {
        throw new Error("limiter unavailable");
      }),
    );
    void failing.record(destination, request);
    await expect(failing.tasks[0]?.()).resolves.toBeUndefined();
    expect(failing.warn).toHaveBeenCalledWith("limiter unavailable");
  });

  it("does nothing without Firebase Admin configuration", () => {
    const schedule = vi.fn();
    void createOutboundClickRecorder({
      configured: () => false,
      schedule,
      identify: () => "ip:x",
      admit: vi.fn(),
      write: vi.fn(),
      warn: vi.fn(),
      note: vi.fn(),
      today: () => "2026-10-16",
    })(destination, request);
    expect(schedule).not.toHaveBeenCalled();
  });

  it("keeps doc ids free of path separators", () => {
    expect(
      outboundClickDocId({ kind: "job", listingId: "a/b" }, "2026-10-16"),
    ).toBe("job:a%2Fb:2026-10-16");
  });
});

describe("admitOutboundClick", () => {
  const increment: OutboundClickIncrement = {
    docId: "job:acme-1:2026-10-19",
    kind: "job",
    listingId: "acme-1",
    to: "apply",
    organization: "Acme",
    sourceId: "acme-careers",
    date: "2026-10-19",
  };

  /** An in-memory limiter with the production class limits. */
  function limiter(perVisitorDay: number) {
    const counts = new Map<string, number>();
    return vi.fn(async (cls: RateLimitClass, identifier: string) => {
      const key = `${cls}|${identifier}`;
      const used = (counts.get(key) ?? 0) + 1;
      counts.set(key, used);
      const limit = cls === "api.outbound-click-listing" ? 1 : perVisitorDay;
      return {
        allowed: used <= limit,
        limit,
        remaining: Math.max(0, limit - used),
        resetEpochMs: 0,
        retryAfterSeconds: 0,
      };
    });
  }

  it("counts a visitor once per listing and link per day", async () => {
    const check = limiter(20);
    expect(await admitOutboundClick(increment, "ip:a", check)).toBe(true);
    expect(await admitOutboundClick(increment, "ip:a", check)).toBe(false);
    expect(
      await admitOutboundClick({ ...increment, to: "source" }, "ip:a", check),
    ).toBe(true);
    expect(await admitOutboundClick(increment, "ip:b", check)).toBe(true);
  });

  it("stops counting a sweep through hundreds of listings", async () => {
    const check = limiter(20);
    let counted = 0;
    for (let index = 0; index < 810; index += 1) {
      for (const to of ["apply", "source"] as const) {
        for (let repeat = 0; repeat < 3; repeat += 1) {
          if (
            await admitOutboundClick(
              {
                ...increment,
                docId: `job:listing-${index}:2026-10-19`,
                listingId: `listing-${index}`,
                to,
              },
              "ip:sweeper",
              check,
            )
          ) {
            counted += 1;
          }
        }
      }
    }
    expect(counted).toBe(20);
  });
});
