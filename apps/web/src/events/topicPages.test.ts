import { describe, expect, it } from "vitest";

import { getPublicEvents } from "./publicIndex";
import type { PublishedEvent } from "./schema";
import {
  buildThisWeekPage,
  buildTopicPage,
  indexableEventListPages,
  summarizeTopics,
  topicPageDescription,
  topicPageTitle,
  weekRangeLabel,
} from "./topicPages";
import { EVENT_TOPICS, findEventTopic } from "./topics";

import { TITLE_LIMIT } from "@/lib/searchSnippet";

const base = getPublicEvents()[0]!;
function event(
  id: string,
  type: string,
  date: string,
  overrides: Partial<PublishedEvent> = {},
): PublishedEvent {
  return {
    ...base,
    id,
    name: `Event ${id}`,
    type,
    relevance: undefined,
    dateOrCadence: `${date} 6:00 PM to 8:00 PM`,
    occurrenceDates: [date],
    rangeEndDate: null,
    venue: "Tri-Main Center, 2495 Main Street",
    // A fixed host: the first live event changes daily, and a UB host would
    // add the UB topic to every fixture.
    host: "Example Host",
    // A fixed audience too: the live one can match a topic, such as family.
    audience: "Buffalo professionals",
    checkedAt: `${date.slice(0, 8)}01T12:00:00.000Z`,
    ...overrides,
  };
}

const today = "2026-10-21";
const events = [
  event("a", "developer meetup", "2026-10-22", {
    checkedAt: "2026-10-20T12:00:00.000Z",
  }),
  event("b", "security meetup", "2026-10-24"),
  event("c", "web developer meetup", "2026-11-12"),
  event("d", "small business legal clinic", "2026-10-23"),
];
const noHosts = () => null;

describe("search snippets", () => {
  it("keeps every topic title within 60 and description within 160 characters", () => {
    for (const topic of EVENT_TOPICS) {
      for (const count of [0, 3, 14, 999]) {
        expect(topicPageTitle(topic, count).length).toBeLessThanOrEqual(
          TITLE_LIMIT,
        );
        expect(topicPageDescription(topic, count).length).toBeLessThanOrEqual(
          160,
        );
      }
    }
  });

  it("leads with the topic and its upcoming count", () => {
    const tech = findEventTopic("tech")!;
    expect(topicPageTitle(tech, 14)).toBe(
      "Tech & AI Events in Buffalo: 14 upcoming | Buffalo Projects",
    );
    expect(topicPageDescription(tech, 14)).toMatch(
      /^Tech & AI events in Buffalo and WNY: 14 upcoming, by week/,
    );
  });

  it("names this week's dates, crossing months when the week does", () => {
    expect(weekRangeLabel("2026-10-21")).toBe("Oct 21–27");
    expect(weekRangeLabel("2026-10-28")).toBe("Oct 28–Nov 3");
    const page = buildThisWeekPage(events, "2026-10-28", noHosts);
    expect(page.title).toBe("Things to Do in Buffalo This Week: Oct 28–Nov 3");
    expect(page.title.length).toBeLessThanOrEqual(TITLE_LIMIT);
    expect(page.description.length).toBeLessThanOrEqual(160);
  });
});

describe("buildTopicPage", () => {
  it("groups upcoming events by week with time, venue, and host links", () => {
    const page = buildTopicPage(findEventTopic("tech")!, events, today, (id) =>
      id === base.organization.id ? "the-host" : null,
    );
    expect(page.count).toBe(3);
    expect(page.indexable).toBe(true);
    expect(
      page.groups.map((group) => [group.label, group.rows.map((r) => r.id)]),
    ).toEqual([
      ["This week", ["a", "b"]],
      ["Later", ["c"]],
    ]);
    expect(page.groups[0]!.rows[0]).toMatchObject({
      path: "/events/a",
      dateLabel: "Thu, Oct 22",
      timeLabel: "6:00 PM to 8:00 PM",
      venue: "Tri-Main Center, 2495 Main Street",
      hostPath: "/organizations/the-host",
    });
    expect(page.hosts).toEqual([
      {
        name: base.organization.name,
        path: "/organizations/the-host",
        eventCount: 3,
      },
    ]);
    expect(page.lastModified).toBe("2026-11-01T12:00:00.000Z");
  });

  it("is noindex below three upcoming events", () => {
    const page = buildTopicPage(
      findEventTopic("small-business")!,
      events,
      today,
      noHosts,
    );
    expect(page.count).toBe(1);
    expect(page.indexable).toBe(false);
    expect(page.hosts[0]?.path).toBeNull();
  });
});

describe("buildThisWeekPage", () => {
  it("lists the rest of the week by day with each event's topics", () => {
    const page = buildThisWeekPage(events, today, noHosts);
    expect(page.count).toBe(3);
    expect(page.indexable).toBe(true);
    expect(page.groups.map((group) => group.label)).toEqual([
      "Thursday, October 22",
      "Friday, October 23",
      "Saturday, October 24",
    ]);
    expect(page.groups[0]!.rows[0]!.topics.map((t) => t.path)).toEqual([
      "/events/topic/tech",
      "/events/topic/meetups",
    ]);
    expect(
      page.topics.find((topic) => topic.slug === "small-business")?.count,
    ).toBe(1);
  });
});

describe("indexableEventListPages", () => {
  it("lists only pages with enough events, dated by the newest source read", () => {
    expect(indexableEventListPages(events, today)).toEqual([
      { path: "/events/this-week", lastModified: "2026-10-20T12:00:00.000Z" },
      { path: "/events/topic/tech", lastModified: "2026-11-01T12:00:00.000Z" },
      {
        path: "/events/topic/meetups",
        lastModified: "2026-11-01T12:00:00.000Z",
      },
    ]);
    expect(
      summarizeTopics(events, today).find((t) => t.slug === "maker"),
    ).toMatchObject({ count: 0, indexable: false });
  });
});
