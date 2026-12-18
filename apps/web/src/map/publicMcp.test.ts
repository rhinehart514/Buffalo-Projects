import { describe, expect, it } from "vitest";

import { findWhatMatters, parseRequest } from "./publicMcp";
import type { PublicMapItem } from "./types";

const items: PublicMapItem[] = [
  {
    id: "organization:example-health",
    kind: "job",
    layers: ["job"],
    title: "Example Health",
    organization: "2 open roles",
    summary: "Two current source-verified openings.",
    locationLabel: "Amherst, NY",
    facts: ["Amherst, NY", "2 current openings"],
    sourceName: "Example Health",
    sourceUrl: null,
    detailPath: "/jobs/employer/example-health",
    image: null,
    markerImage: null,
    date: null,
    freshnessLabel: "Checked Aug 25",
    geometry: null,
    openings: [
      {
        id: "health-assistant",
        title: "Entry-level health assistant",
        description: "Support patients and the care team.",
        detailPath: "/jobs/health-assistant",
        sourceUrl: "https://jobs.example.com/health-assistant",
        locationLabel: "Amherst, NY",
        compensation: "$42,000 a year",
        deadline: null,
        freshnessLabel: "Checked Aug 25",
        opportunityKind: "job",
        sector: "healthcare",
        workMode: "onsite",
        employmentType: "full_time",
        annualMinimumPay: 42_000,
        attributes: {
          workMode: { value: "onsite", basis: "posting", confidence: null },
          degree: null,
          seniority: null,
        },
        builderFit: null,
        skills: [],
      },
      {
        id: "senior-nurse",
        title: "Senior nurse",
        description: "Requires an active nursing license.",
        detailPath: "/jobs/senior-nurse",
        sourceUrl: "https://jobs.example.com/senior-nurse",
        locationLabel: "Buffalo, NY",
        compensation: null,
        deadline: null,
        freshnessLabel: "Checked Aug 25",
        opportunityKind: "job",
        sector: "healthcare",
        workMode: "onsite",
        employmentType: "full_time",
        annualMinimumPay: null,
        attributes: {
          workMode: { value: "onsite", basis: "posting", confidence: null },
          degree: null,
          seniority: { value: "senior", basis: "classified", confidence: 0.96 },
        },
        builderFit: null,
        skills: [],
      },
    ],
  },
];

const localOnly = { run: null, spendBudget: async () => true };

describe("findWhatMatters", () => {
  it("returns public source actions without private or invented fields", async () => {
    const result = await findWhatMatters(
      {
        request: "entry-level healthcare jobs in Amherst",
        kinds: ["job"],
      },
      {
        getItems: () => items,
        jev: localOnly,
        siteUrl: "https://buffalo.test",
      },
    );

    expect(result.results).toHaveLength(1);
    expect(result.mode).toBe("local");
    expect(result.filters).toMatchObject({
      resultTypes: ["job"],
      sectors: ["healthcare"],
      entryLevel: true,
      locations: ["amherst"],
    });
    expect(result.results[0]).toMatchObject({
      kind: "organization",
      title: "Example Health",
      path: "https://buffalo.test/jobs/employer/example-health",
      totalOpenings: 2,
      matchingOpenings: 1,
    });
    const [posting] =
      result.results[0]?.kind === "organization"
        ? result.results[0].postings
        : [];
    expect(posting).toMatchObject({
      id: "health-assistant",
      sourceUrl: "https://jobs.example.com/health-assistant",
      detailPath: "https://buffalo.test/jobs/health-assistant",
    });
    expect(posting?.checks).toEqual(
      expect.arrayContaining([
        {
          criterion: "entry-level",
          label: "Entry-level",
          status: "met",
          basis: "posting",
        },
        {
          criterion: "location",
          label: "Near Amherst",
          status: "met",
          basis: "posting",
        },
      ]),
    );
    expect(JSON.stringify(result)).not.toMatch(
      /uid|token|apiKey|privateProject|absolutePath/i,
    );
  });

  it("returns an honest empty result when no current record fits", async () => {
    const result = await findWhatMatters(
      { request: "marine biology jobs", kinds: ["job"] },
      {
        getItems: () => items,
        jev: localOnly,
      },
    );

    expect(result.results).toEqual([]);
    expect(result.boundaries.freshness).toContain("do not present");
  });

  describe("time words and event topics", () => {
    const today = "2026-12-10"; // a Thursday
    const event = (
      id: string,
      title: string,
      date: string,
      topics: readonly string[],
    ): PublicMapItem => ({
      id: `event:${id}`,
      kind: "event",
      objectType: "event",
      title,
      organization: "Hosted by Example host",
      summary: "Gathering. For everyone.",
      locationLabel: "Buffalo, NY",
      facts: [date],
      sourceName: "Example host",
      sourceUrl: `https://events.example.com/${id}`,
      detailPath: `/events/${id}`,
      image: null,
      markerImage: null,
      date,
      topics,
      freshnessLabel: "Host-published event",
      geometry: null,
    });
    const events = [
      event("ai-night", "Applied AI happy hour", "2026-12-11", ["tech"]),
      event("rust", "Rust meetup", "2026-12-15", ["tech", "meetups"]),
      event("later", "Code and Coffee", "2026-12-28", ["tech"]),
      event("concert", "Holiday concert", "2026-12-12", ["music"]),
    ];

    it("reads time words as a date window, never as terms or a place", () => {
      expect(
        parseRequest("tech meetups in buffalo this week", undefined, today),
      ).toEqual({
        query: "events",
        window: { from: "2026-12-10", to: "2026-12-16", label: "this week" },
        topics: ["tech"],
        eventsOnly: true,
      });
      expect(
        parseRequest("concerts this weekend", undefined, today).window,
      ).toEqual({
        from: "2026-12-12",
        to: "2026-12-13",
        label: "this weekend",
      });
      expect(
        parseRequest("something tonight", undefined, today).window,
      ).toMatchObject({
        from: today,
        to: today,
      });
    });

    it("reads a counted span from today, so the next two weeks is a window and not a place", () => {
      expect(
        parseRequest(
          "startup or maker events in the next two weeks",
          undefined,
          today,
        ),
      ).toEqual({
        query: "events",
        window: {
          from: "2026-12-10",
          to: "2026-12-24",
          label: "the next two weeks",
        },
        topics: ["startups", "maker"],
        eventsOnly: true,
      });
      expect(
        parseRequest("meetups over the next 10 days", undefined, today).window,
      ).toMatchObject({ from: today, to: "2026-12-20" });
      expect(
        parseRequest("events in the coming few weeks", undefined, today).window
          ?.to,
      ).toBe("2026-12-31");
      // No count: the calendar week after this one, as before.
      expect(
        parseRequest("events next week", undefined, today).window?.label,
      ).toBe("next week");
    });

    it("finds every tech event in the window, as search_events topic tech does", async () => {
      const result = await findWhatMatters(
        { request: "tech meetups this week", kinds: ["event"], limit: 12 },
        { getItems: () => events, jev: localOnly, today: () => today },
      );
      expect(result.results.map((item) => item.id).sort()).toEqual([
        "event:ai-night",
        "event:rust",
      ]);
      expect(result.when).toEqual({
        from: "2026-12-10",
        to: "2026-12-16",
        label: "this week",
      });
      expect(result.topics).toEqual(["tech"]);
    });

    it("keeps the window without a topic", async () => {
      const result = await findWhatMatters(
        { request: "events this weekend", limit: 12 },
        { getItems: () => events, jev: localOnly, today: () => today },
      );
      expect(result.results.map((item) => item.id)).toEqual(["event:concert"]);
    });

    it("finds a series in a later window by any of its dates, not only its next", async () => {
      const series = {
        ...event("trivia", "Trivia night", "2026-12-11", ["tech"]),
        occurrenceDates: ["2026-12-11", "2026-12-18"],
      };
      const result = await findWhatMatters(
        { request: "tech events next week", kinds: ["event"], limit: 12 },
        { getItems: () => [series], jev: localOnly, today: () => today },
      );
      expect(result.results.map((item) => item.id)).toEqual(["event:trivia"]);
    });
  });
});
