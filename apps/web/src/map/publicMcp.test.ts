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

  it("answers a role near a place with that role only, and an employer by name", async () => {
    const [health] = items;
    const bank: PublicMapItem = {
      ...health!,
      id: "organization:first-bank",
      title: "F&T Bank",
      openings: [
        { ...health!.openings![0]!, id: "analyst", title: "Risk analyst" },
      ],
    };
    const find = async (request: string) =>
      (
        await findWhatMatters(
          { request },
          { getItems: () => [bank, health!], jev: localOnly },
        )
      ).results.map((result) => result.title);
    expect(
      await find("assistant jobs near Amherst paying $18 an hour"),
    ).toEqual(["Example Health"]);
    expect(await find("jobs at F&T Bank")).toEqual(["F&T Bank"]);
    expect(await find("jobs at F&T")).toEqual(["F&T Bank"]);
    // The posting's employer is in healthcare; the work is still software.
    bank.openings = [
      { ...health!.openings![0]!, id: "dev", title: "Software engineer" },
    ];
    expect(await find("software jobs")).toEqual(["F&T Bank"]);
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

    it("reads two times joined by or as one span, and a restated date as one day", () => {
      const read = (request: string) =>
        parseRequest(request, undefined, "2026-12-23");
      expect(read("tech events this weekend or next week").window).toEqual({
        from: "2026-12-26",
        to: "2027-01-03",
        label: "this weekend or next week",
      });
      expect(read("tech events this weekend or next week").query).not.toMatch(
        /\bor\b/u,
      );
      expect(read("events Saturday, January 2").window).toMatchObject({
        from: "2027-01-02",
        to: "2027-01-02",
      });
    });

    it("reads time words as a date window, never as terms or a place", () => {
      expect(
        parseRequest("tech meetups in buffalo this week", undefined, today),
      ).toEqual({
        query: "events",
        window: { from: "2026-12-10", to: "2026-12-16", label: "this week" },
        topics: ["tech"],
        eventsOnly: true,
        anyTopic: false,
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
        anyTopic: true,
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

    it("reads a month or a day as dates, never as a place", () => {
      const read = (request: string) => {
        const parsed = parseRequest(request, undefined, today);
        return [parsed.window?.from, parsed.window?.to, parsed.query];
      };
      expect(read("startup events in January")).toEqual([
        "2027-01-01",
        "2027-01-31",
        "events",
      ]);
      expect(read("events in December")).toEqual([
        today,
        "2026-12-31",
        "events",
      ]);
      expect(read("tech events Jan 5 to 8")).toEqual([
        "2027-01-05",
        "2027-01-08",
        "events",
      ]);
      expect(read("events before January 5")).toEqual([
        today,
        "2027-01-04",
        "events",
      ]);
      expect(read("concerts on Saturday night")).toEqual([
        "2026-12-12",
        "2026-12-12",
        "events",
      ]);
      expect(read("events next month")).toEqual([
        "2027-01-01",
        "2027-01-31",
        "events",
      ]);
      // Plain words, and a series named for its day, are not dates.
      expect(
        parseRequest("jobs that may be remote", undefined, today).window,
      ).toBeNull();
      expect(
        parseRequest("first friday events", undefined, today).window,
      ).toBeNull();
    });

    it("hears a request to meet people as one for events", () => {
      expect(
        parseRequest(
          "where can I meet other founders this month",
          undefined,
          today,
        ),
      ).toMatchObject({
        query: "events",
        topics: ["startups"],
        eventsOnly: true,
        window: { from: today, to: "2026-12-31" },
      });
    });

    it("answers an easier request when nothing fits, and says what it let go", async () => {
      const find = (request: string) =>
        findWhatMatters(
          { request, limit: 12 },
          { getItems: () => events, jev: localOnly, today: () => today },
        );
      const words = await find("tech events about beekeeping this week");
      expect(words.results.map((item) => item.id).sort()).toEqual([
        "event:ai-night",
        "event:rust",
      ]);
      expect(words.relaxed?.note).toContain('mentions "beekeeping"');

      const dates = await find("concerts in January");
      expect(dates.results.map((item) => item.id)).toEqual(["event:concert"]);
      expect(dates.relaxed?.note).toContain("outside the dates asked for");
      expect((await find("tech events this week")).relaxed).toBeNull();
    });

    it("reads a holiday as its date", () => {
      expect(
        parseRequest("live music on New Year’s Eve", undefined, "2026-12-22")
          .window,
      ).toEqual({
        from: "2026-12-31",
        to: "2026-12-31",
        label: "New Year's Eve",
      });
    });

    it("shows a repeating event once, on its first date that fits", async () => {
      const night = (id: string, date: string) =>
        event(id, "Founder Night", date, ["startups"]);
      const result = await findWhatMatters(
        { request: "startup events in January" },
        {
          jev: localOnly,
          today: () => "2026-12-22",
          getItems: () => [
            night("dec", "2026-12-29"),
            night("jan-2", "2027-01-12"),
            night("jan-1", "2027-01-05"),
          ],
        },
      );
      expect(result.results).toMatchObject([
        { id: "event:jan-1", date: "2027-01-05" },
      ]);
    });

    it("leaves out an event that already ended today", async () => {
      const talk: PublicMapItem = {
        ...event("talk", "Founder talk", "2026-12-22", ["startups"]),
        eventTiming: {
          startDate: "2026-12-22",
          endDate: "2026-12-22",
          startMinutes: 12 * 60,
          endMinutes: 13 * 60,
        },
      };
      const at = async (now: string) =>
        (
          await findWhatMatters(
            { request: "startup events today" },
            {
              getItems: () => [talk],
              jev: localOnly,
              today: () => "2026-12-22",
              now: new Date(now),
            },
          )
        ).results.length;
      expect(await at("2026-12-22T10:00:00-05:00")).toBe(1);
      expect(await at("2026-12-22T16:40:00-05:00")).toBe(0);
    });

    it("takes either topic when a request joins two", async () => {
      const result = await findWhatMatters(
        { request: "tech or music events", limit: 12 },
        { getItems: () => events, jev: localOnly, today: () => today },
      );
      expect(result.results).toHaveLength(4);
      expect(result.relaxed).toBeNull();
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
