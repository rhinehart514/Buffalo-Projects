import { render as renderPage, screen, within } from "@testing-library/react";
import { NuqsTestingAdapter } from "nuqs/adapters/testing";
import type { ReactElement } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import EventTopicPage, { generateMetadata, generateStaticParams } from "./page";

import { getPublicEvents } from "@/events/publicIndex";
import {
  EVENT_TOPIC_SLUGS,
  findEventTopic,
  upcomingTopicEvents,
} from "@/events/topics";
import { todayIso } from "@/time/buffaloDate";

/** The events grid keeps its sort in the address, so pages render under nuqs. */
function render(page: ReactElement) {
  return renderPage(page, { wrapper: NuqsTestingAdapter });
}

beforeEach(() => {
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(new Date("2026-10-19T16:00:00.000Z"));
});

afterEach(() => {
  vi.useRealTimers();
});

const params = (topic: string) => ({ params: Promise.resolve({ topic }) });

function structuredData() {
  const script = document.querySelector('script[type="application/ld+json"]');
  // SAFETY: the page serializes its own JSON-LD literal; the assertions below
  // fail if the graph is missing.
  return JSON.parse(script?.textContent ?? "{}") as {
    "@graph": { "@type": string; itemListElement?: unknown[] }[];
  };
}

describe("event topic page", () => {
  it("prerenders every topic in the taxonomy", () => {
    expect(generateStaticParams().map(({ topic }) => topic)).toEqual([
      ...EVENT_TOPIC_SLUGS,
    ]);
  });

  it("indexes a topic only with three or more upcoming events", async () => {
    for (const slug of EVENT_TOPIC_SLUGS) {
      const count = upcomingTopicEvents(
        findEventTopic(slug)!,
        getPublicEvents(),
        todayIso(),
      ).length;
      const metadata = await generateMetadata(params(slug));
      expect(metadata.robots).toEqual({ index: count >= 3, follow: true });
      expect(metadata.alternates?.canonical).toBe(
        `https://buffaloprojects.com/events/topic/${slug}`,
      );
    }
  });

  it("lists upcoming events with links, a topic feed, and list-only JSON-LD", async () => {
    render(await EventTopicPage(params("tech")));

    expect(
      screen.getByRole("heading", {
        level: 1,
        name: "Tech & AI Events in Buffalo",
      }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("link", { name: "Subscribe in your calendar" }),
    ).toHaveAttribute(
      "href",
      "webcal://buffaloprojects.com/events/calendar.ics?topic=tech",
    );
    const chips = screen.getByRole("navigation", { name: "Event topics" });
    expect(
      within(chips).getByRole("link", { name: "Tech & AI" }),
    ).toHaveAttribute("aria-current", "page");

    const rows = upcomingTopicEvents(
      findEventTopic("tech")!,
      getPublicEvents(),
      todayIso(),
    );
    const first = rows[0];
    if (first) {
      expect(
        screen.getAllByRole("link", { name: first.event.name })[0],
      ).toHaveAttribute("href", `/events/${first.event.id}`);
    }

    const graph = structuredData()["@graph"];
    expect(graph.map((node) => node["@type"])).toEqual([
      "CollectionPage",
      "ItemList",
      "BreadcrumbList",
      // The common questions, answered from the listed dates, once any exist.
      ...(rows.length > 0 ? ["FAQPage"] : []),
    ]);
    expect(graph[1]!.itemListElement).toHaveLength(Math.min(rows.length, 100));
    expect(JSON.stringify(graph)).not.toContain('"@type":"Event"');
  });

  it("does not resolve topics outside the taxonomy", async () => {
    const metadata = await generateMetadata(params("kids-and-family"));
    expect(metadata.robots).toEqual({ index: false, follow: false });
  });
});
