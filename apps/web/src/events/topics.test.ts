import { describe, expect, it } from "vitest";

import type { PublishedEvent } from "./schema";
import {
  groupByWeek,
  hostsOf,
  upcomingEvents,
  weekBucket,
} from "./datedEvents";
import {
  EVENT_TOPICS,
  EVENT_TOPIC_SLUGS,
  eventTopicsFor,
  findEventTopic,
  upcomingTopicEvents,
  type EventTopicInput,
} from "./topics";
import { bundledEvents } from "@/test/publishedReads";

function slugs(input: Partial<EventTopicInput>) {
  return eventTopicsFor({
    name: "Untitled",
    type: "",
    host: "Someone",
    audience: "",
    ...input,
  }).map((topic) => topic.slug);
}

// A real published event for its shape, read on a fixed day so the fixture
// is the same whichever day the tests run. Its name, type and host are blanked
// so each row's topic comes only from what the row itself says.
const base = bundledEvents("2026-10-21")[0]!;
function event(overrides: Partial<PublishedEvent>): PublishedEvent {
  return {
    ...base,
    name: "Untitled",
    type: "",
    host: "Someone",
    relevance: undefined,
    ...overrides,
  };
}

describe("event topic rules", () => {
  it("defines each slug once, in taxonomy order", () => {
    expect(EVENT_TOPICS.map((topic) => topic.slug)).toEqual([
      ...EVENT_TOPIC_SLUGS,
    ]);
    expect(findEventTopic("tech")?.label).toBe("Tech & AI");
    expect(findEventTopic("kids-and-family")).toBeNull();
  });

  it("uses the relevance category the classifier already assigned", () => {
    expect(slugs({ relevance: { category: "technology" } })).toEqual(["tech"]);
    expect(slugs({ relevance: { category: "making" } })).toEqual(["maker"]);
    expect(slugs({ relevance: { category: "careers" } })).toEqual(["careers"]);
    expect(slugs({ relevance: { category: "startups" } })).toEqual([
      "startups",
    ]);
    expect(slugs({ relevance: { category: "small-business" } })).toEqual([
      "small-business",
    ]);
  });

  it("puts one event in every topic its source type supports", () => {
    expect(slugs({ type: "founder coffee meetup" })).toEqual([
      "startups",
      "networking",
      "meetups",
    ]);
    expect(slugs({ type: "game developer meetup" })).toEqual([
      "tech",
      "meetups",
    ]);
    expect(
      slugs({
        type: "maker certification workshop",
        name: "3D Printer Certification Class",
      }),
    ).toEqual(["workshops", "maker"]);
    expect(slugs({ type: "small business legal clinic" })).toEqual([
      "small-business",
    ]);
  });

  it("finds builder events by title and by builder-community host", () => {
    // Titles that name the startup event itself.
    expect(slugs({ name: "Startup Wednesday Buffalo" })).toContain("startups");
    expect(slugs({ name: "Pitch Your Buffalo" })).toContain("startups");
    expect(slugs({ name: "Founders Breakfast" })).toContain("startups");
    expect(slugs({ type: "student business plan competition" })).toContain(
      "startups",
    );
    // Ecosystem and tech-community hosts.
    expect(
      slugs({ name: "Office Hours", host: "Upstate Venture Connect" }),
    ).toEqual(["startups"]);
    expect(
      slugs({ name: "Virtual Project Night", host: "Buffalo Game Space" }),
    ).toEqual(["tech"]);
    expect(
      slugs({
        name: "Are You Lender Ready?!",
        host: "Women's Business Center at Canisius",
      }),
    ).toEqual(["small-business"]);
    expect(slugs({ type: "coworking space mixer" })).toEqual(["networking"]);
    expect(slugs({ name: "Intro to Arduino" })).toEqual(["maker"]);
  });

  it("keeps lookalike titles out of startups", () => {
    expect(slugs({ name: "Pitch Perfect (2012)" })).not.toContain("startups");
    expect(slugs({ name: "Founders Day Celebration" })).not.toContain(
      "startups",
    );
    expect(slugs({ name: "Capital Region Choir" })).not.toContain("startups");
  });

  it("reads the AI acronym case-sensitively from titles", () => {
    expect(slugs({ name: "IP for AI Startups" })).toContain("tech");
    expect(slugs({ name: "Fair trade bazaar" })).toEqual(["festivals"]);
    expect(slugs({ name: "Said and done" })).toEqual([]);
  });

  it("keeps receptions and forums out of workshops even under a workshop type", () => {
    expect(
      slugs({
        type: "startup support workshop",
        name: "Investors & Founders Celebration Reception",
      }),
    ).toEqual(["startups", "networking"]);
    expect(
      slugs({
        type: "startup support workshop",
        name: "Making Your Financials Work",
      }),
    ).toEqual(["startups", "workshops"]);
  });

  it("matches University at Buffalo hosts without catching other universities", () => {
    expect(slugs({ host: "University at Buffalo" })).toEqual([
      "university-at-buffalo",
    ]);
    expect(slugs({ host: "UB Career Design Center" })).toEqual([
      "university-at-buffalo",
    ]);
    expect(slugs({ host: "Buffalo State University and New Era Cap" })).toEqual(
      [],
    );
  });

  it("finds career fairs by title when the type is generic", () => {
    expect(slugs({ type: "library program", name: "Job Fair" })).toEqual([
      "careers",
    ]);
    expect(
      slugs({
        type: "university event",
        name: "STEM Research Opportunity Fair",
      }),
    ).toEqual(["careers"]);
  });

  it("lists an event as free only when its source or its title says so", () => {
    expect(slugs({ name: "Free-form jam", type: "kids program" })).toEqual([
      "family",
    ]);
    expect(slugs({ name: "Gluten free baking" })).not.toContain("free");
    expect(slugs({ name: "Free Family Day" })).toContain("free");
    expect(slugs({ name: "Fall concert", admission: "free" })).toEqual([
      "music",
      "free",
    ]);
    expect(slugs({ name: "Fall concert", admission: "paid" })).toEqual([
      "music",
    ]);
  });

  it("files public events beyond builder topics by category, type, and title", () => {
    expect(slugs({ relevance: { category: "music" } })).toEqual(["music"]);
    expect(slugs({ type: "orchestra concert" })).toEqual(["music"]);
    expect(slugs({ type: "Broadway musical" })).toEqual(["arts-culture"]);
    expect(slugs({ type: "library storytime", audience: "toddlers" })).toEqual([
      "family",
    ]);
    expect(slugs({ name: "Holiday Market at Canalside" })).toEqual([
      "festivals",
    ]);
    expect(slugs({ name: "Spring Career Fair" })).toEqual(["careers"]);
    expect(slugs({ name: "Men's Hockey vs. Oswego" })).toEqual(["sports"]);
    expect(slugs({ name: "Author talk: Buffalo's grain elevators" })).toEqual([
      "talks",
    ]);
    expect(slugs({ host: "Buffalo & Erie County Public Library" })).toEqual([
      "library",
    ]);
  });
});

describe("Buffalo weeks", () => {
  it("buckets dates into this week, next week, and later", () => {
    expect(weekBucket("2026-10-25", "2026-10-21")).toBe("this-week");
    expect(weekBucket("2026-10-26", "2026-10-21")).toBe("next-week");
    expect(weekBucket("2026-11-01", "2026-10-21")).toBe("next-week");
    expect(weekBucket("2026-11-02", "2026-10-21")).toBe("later");
  });

  it("runs Monday to Sunday", () => {
    expect(weekBucket("2026-10-25", "2026-10-19")).toBe("this-week");
    expect(weekBucket("2026-10-25", "2026-10-25")).toBe("this-week");
    expect(weekBucket("2026-10-26", "2026-10-25")).toBe("next-week");
    expect(weekBucket("2026-11-01", "2026-11-01")).toBe("this-week");
  });
});

describe("topic listings", () => {
  const today = "2026-10-21";
  const rows = [
    event({
      id: "a",
      name: "Code night",
      type: "developer meetup",
      occurrenceDates: ["2026-10-22"],
      rangeEndDate: null,
    }),
    event({
      id: "b",
      name: "Rust meetup",
      type: "developer meetup",
      occurrenceDates: ["2026-10-01", "2026-10-28"],
      rangeEndDate: null,
    }),
    event({
      id: "c",
      name: "Past security meetup",
      type: "security meetup",
      occurrenceDates: ["2026-10-20"],
      rangeEndDate: null,
    }),
    event({
      id: "d",
      name: "Legal clinic",
      type: "small business legal clinic",
      occurrenceDates: ["2026-12-01"],
      rangeEndDate: null,
    }),
  ];

  it("lists each upcoming event once at its next occurrence, by date", () => {
    const tech = upcomingTopicEvents(findEventTopic("tech")!, rows, today);
    expect(tech.map((row) => [row.event.id, row.date])).toEqual([
      ["a", "2026-10-22"],
      ["b", "2026-10-28"],
    ]);
    expect(
      groupByWeek(tech, today).map((group) => [group.label, group.rows.length]),
    ).toEqual([
      ["This week", 1],
      ["Next week", 1],
    ]);
  });

  it("lists a run under way today, never under a day that has passed", () => {
    const run = event({
      id: "run",
      name: "Uncle Vanya",
      type: "theater",
      occurrenceDates: ["2026-10-13"],
      rangeEndDate: "2026-11-13",
    });
    expect(
      upcomingEvents([run], today).map((row) => [row.event.id, row.date]),
    ).toEqual([["run", today]]);
  });

  it("ranks hosts by how many listings they post", () => {
    const tech = upcomingTopicEvents(findEventTopic("tech")!, rows, today);
    expect(hostsOf(tech)).toEqual([
      {
        organizationId: base.organization.id,
        name: base.organization.name,
        eventCount: 2,
      },
    ]);
  });
});
