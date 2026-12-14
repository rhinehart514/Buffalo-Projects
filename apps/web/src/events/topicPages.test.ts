import { describe, expect, it } from "vitest";

import { getPublicEvents } from "./publicIndex";
import type { PublishedEvent } from "./schema";
import {
  buildTopicPage,
  indexableEventListPages,
  summarizeTopics,
  topicPageDescription,
  topicPageTitle,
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

describe("indexableEventListPages", () => {
  it("lists only pages with enough events, dated by the newest source read", () => {
    expect(indexableEventListPages(events, today)).toEqual([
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

  it("dates a page by its newest listing's first appearance, not the daily source read", () => {
    const firstSeen = "2026-10-20T08:00:00.000Z";
    const pages = indexableEventListPages(events, today, () => firstSeen);
    expect(pages.map((page) => page.lastModified)).toEqual([
      firstSeen,
      firstSeen,
    ]);
  });
});
