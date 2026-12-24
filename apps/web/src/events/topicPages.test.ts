import { describe, expect, it } from "vitest";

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
import { bundledEvents } from "@/test/publishedReads";

const base = bundledEvents()[0]!;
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

describe("topic answers", () => {
  const tech = findEventTopic("tech")!;
  const free = [
    event("a", "developer meetup", "2026-10-22", { admission: "free" }),
    event("b", "security meetup", "2026-10-24", {
      host: "Infosec Example",
      admission: "paid",
    }),
    event("c", "web developer meetup", "2026-11-12"),
  ];

  it("answers this week, hosts, cost and follow-up from listed dates only", () => {
    const page = buildTopicPage(tech, free, today, noHosts, [
      {
        id: "old-1",
        date: "2026-08-20",
        sourceKey: "s",
        host: "Example Host",
        name: "Old night",
      },
      {
        id: "old-2",
        date: "2026-09-17",
        sourceKey: "s",
        host: "Example Host",
        name: "Old night",
      },
    ]);
    const [week, hosts, cost, follow] = page.answers;
    expect(week!.question).toBe(
      "What tech & AI events are on in Buffalo and Western New York this week?",
    );
    expect(week!.answer).toBe(
      "2 this week: Event a (Example Host, Thu, Oct 22); and Event b (Infosec Example, Sat, Oct 24). 1 more is listed after this week.",
    );
    expect(hosts!.answer).toBe(
      "2 hosts have dates listed now. Example Host: 2 upcoming (across all its events, 2 past events on record since August 2026, with a listed date in every month from August 2026 to November 2026); and Infosec Example: 1 upcoming.",
    );
    expect(cost!.answer).toBe(
      "Of 3 upcoming, 1 lists free admission and 1 lists a price; 1 doesn't say. Check with the host before you go.",
    );
    expect(follow!.answer).toContain("/events/calendar.ics?topic=tech");
  });

  it("answers when the next job fair is, and only from a job fair", () => {
    const careers = findEventTopic("careers")!;
    const resume = event("r", "career workshop", "2026-10-22");
    const fair = event("f", "job fair", "2027-01-29", {
      name: "Job Fair",
      dateOrCadence: "2027-01-29 10:00 AM to 1:00 PM",
      venue: "Central Library",
    });
    expect(
      buildTopicPage(careers, [resume, fair], today, noHosts).answers[0],
    ).toEqual({
      question: "When is the next job fair in Buffalo?",
      answer:
        "Job Fair: Friday, January 29, 2027, 10:00 AM to 1:00 PM, at Central Library (Example Host). Check with the host before you go.",
    });
    expect(
      buildTopicPage(careers, [resume], today, noHosts).answers[0]!.question,
    ).not.toBe("When is the next job fair in Buffalo?");
  });

  it("names the next dates when nothing is on this week, and says nothing for an empty topic", () => {
    const later = [event("c", "web developer meetup", "2026-11-12")];
    const answers = buildTopicPage(tech, later, today, noHosts).answers;
    expect(answers[0]!.answer).toBe(
      "None are listed this week. The next: Event c (Example Host, Thu, Nov 12).",
    );
    expect(answers[2]!.answer).toBe(
      "None of the 1 upcoming states free admission or a price. Check with the host before you go.",
    );
    expect(buildTopicPage(tech, [], today, noHosts).answers).toEqual([]);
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
