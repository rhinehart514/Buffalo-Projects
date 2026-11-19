import { z } from "zod";
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import EventDetailPage, { generateStaticParams } from "./page";

import * as runtime from "@/composition/runtime";
import * as eventRead from "@/events/readContext";
import * as eventCapabilities from "@/events/capabilities";
import type { PublishedEvent } from "@/events/schema";
import { eventUpcomingDate, getPublicEvents } from "@/events/publicIndex";
import * as eventLinkage from "@/spaces/eventLinkage";

let eventId: string;
let fixtureRecord: PublishedEvent;
let relevance: { category: "technology"; quote: string } | undefined;
let restoreSpies: Array<() => void> = [];

beforeEach(async () => {
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(new Date("2026-09-25T12:00:00.000Z"));
  eventId = getPublicEvents()[0]!.id;
  const context = await eventRead.readEventContext();
  fixtureRecord = context.events.find((event) => event.id === eventId)!;
  const eventSpy = vi
    .spyOn(eventRead, "readEventContext")
    .mockImplementation(() =>
      Promise.resolve({
        ...context,
        events: context.events.map((event) =>
          event.id === eventId ? { ...fixtureRecord, relevance } : event,
        ),
      }),
    );
  const capabilitySpy = vi
    .spyOn(eventCapabilities, "findPublishedEvent")
    .mockImplementation((input) => {
      const { id } = z.object({ id: z.string() }).parse(input);
      return id === eventId
        ? { ...fixtureRecord, relevance }
        : (context.events.find((event) => event.id === id) ?? null);
    });
  const organizationSpy = vi
    .spyOn(runtime, "findComposedOrganization")
    .mockResolvedValue(null);
  const spaceSpy = vi
    .spyOn(eventLinkage, "getPublicSpaceForEvent")
    .mockReturnValue(null);
  restoreSpies = [
    () => eventSpy.mockRestore(),
    () => capabilitySpy.mockRestore(),
    () => organizationSpy.mockRestore(),
    () => spaceSpy.mockRestore(),
  ];
});

afterEach(() => {
  restoreSpies.forEach((restore) => restore());
  vi.useRealTimers();
});

function withVenue(venue: string, name: string) {
  fixtureRecord = { ...fixtureRecord, venue, name, place: null };
}

async function renderPage() {
  render(await EventDetailPage({ params: Promise.resolve({ eventId }) }));
}

describe("event detail page", () => {
  it("prerenders only events in the next week", () => {
    const events = new Map(getPublicEvents().map((event) => [event.id, event]));
    const prerendered = generateStaticParams();
    expect(prerendered.length).toBeGreaterThan(0);
    expect(prerendered.length).toBeLessThan(events.size);
    for (const { eventId: id } of prerendered) {
      const next = eventUpcomingDate(events.get(id)!, "2026-09-25");
      expect(next).not.toBeNull();
      expect(next! <= "2026-10-02").toBe(true);
    }
  });

  it("shows the verified reason a broad-calendar event is listed", async () => {
    relevance = {
      category: "technology",
      quote: "AI for Good Challenge is a three-day hackathon",
    };
    await renderPage();
    expect(screen.getByText("Why it's listed")).toBeInTheDocument();
    expect(
      screen.getByText(
        "Technology: “AI for Good Challenge is a three-day hackathon”",
      ),
    ).toBeInTheDocument();
  });

  it("links to the topic pages the event belongs to", async () => {
    relevance = {
      category: "technology",
      quote: "AI for Good Challenge is a three-day hackathon",
    };
    await renderPage();
    expect(
      screen.getByRole("link", { name: "Tech & AI events →" }),
    ).toHaveAttribute("href", "/events/topic/tech");
  });

  it("omits the reason for events from reviewed community calendars", async () => {
    relevance = undefined;
    await renderPage();
    expect(screen.queryByText("Why it's listed")).not.toBeInTheDocument();
  });

  it("leaves out the venue when the source gives none", async () => {
    relevance = undefined;
    withVenue("", "Founder breakfast");
    await renderPage();
    expect(document.body).not.toHaveTextContent(/Hosted at\s*\./u);
    expect(screen.queryByText("Venue")).not.toBeInTheDocument();
  });

  it("says Online for a virtual event", async () => {
    relevance = undefined;
    withVenue("Zoom", "Security meetup");
    await renderPage();
    expect(document.body).toHaveTextContent(/\. Online\./u);
    expect(document.body).not.toHaveTextContent("Hosted at Zoom");
  });

  function withRecord(fields: {
    sourceCheckedAt?: string;
    feedId: string | null;
  }) {
    fixtureRecord = { ...fixtureRecord, ...fields };
  }

  function lastChecked() {
    return screen.getByText("Last checked").nextElementSibling?.textContent;
  }

  it("shows when the organizer's feed was last read", async () => {
    relevance = undefined;
    withRecord({ sourceCheckedAt: "2026-09-24T15:05:00.000Z", feedId: "feed" });
    await renderPage();
    expect(lastChecked()).toBe(
      "September 24, 2026 at 11:05 AM, from the organizer’s feed",
    );
  });

  it("shows when a hand-entered row's page was last read", async () => {
    relevance = undefined;
    withRecord({ sourceCheckedAt: "2026-10-18T15:05:00.000Z", feedId: null });
    await renderPage();
    expect(lastChecked()).toBe(
      "October 18, 2026 at 11:05 AM, from the organizer’s page",
    );
  });

  it("says plainly when no check is recorded", async () => {
    relevance = undefined;
    withRecord({ sourceCheckedAt: undefined, feedId: null });
    await renderPage();
    expect(lastChecked()).toMatch(/^Not recorded yet\. Entered by hand/);

    cleanup();
    withRecord({ sourceCheckedAt: undefined, feedId: "feed" });
    await renderPage();
    expect(lastChecked()).toMatch(/^Not recorded yet\./);
  });

  it("shows the organizer's description as the body when the record has one", async () => {
    relevance = undefined;
    fixtureRecord = {
      ...fixtureRecord,
      description: "Build anything you can imagine with LEGO bricks.",
    };
    await renderPage();
    expect(screen.getByText("About this event")).toBeInTheDocument();
    expect(
      screen.getByText("Build anything you can imagine with LEGO bricks."),
    ).toBeInTheDocument();
  });

  it("keeps today's page when the record has no description", async () => {
    relevance = undefined;
    await renderPage();
    expect(screen.queryByText("About this event")).not.toBeInTheDocument();
  });

  it("shows a known venue's address with a map link", async () => {
    relevance = undefined;
    withVenue("Kenmore Branch", "LEGO Club!");
    await renderPage();
    expect(document.body).toHaveTextContent(
      "160 Delaware Rd., Kenmore, NY 14217",
    );
    expect(screen.getByRole("link", { name: "Map ↗" })).toHaveAttribute(
      "href",
      expect.stringContaining("google.com/maps/search"),
    );
  });

  it("keeps a page for an event that already happened", async () => {
    const context = await eventRead.readEventContext();
    const endedId = "blue-october-foiled-2026-09-11";
    vi.spyOn(eventRead, "readEventContext").mockResolvedValue({
      ...context,
      firstSeen: {
        ...context.firstSeen,
        [endedId]: {
          firstSeenAt: "2026-08-01T12:00:00.000Z",
          removedAt: "2026-09-12T12:00:00.000Z",
          ended: {
            host: "Buffalo RiverWorks",
            name: "Blue October",
            venue: "Buffalo RiverWorks, 359 Ganson St, Buffalo, NY 14203",
            sourceUrl: "https://example.org/blue-october",
          },
        },
      },
    });
    eventId = endedId;
    await renderPage();
    expect(
      screen.getByRole("heading", { level: 1, name: "Blue October" }),
    ).toBeInTheDocument();
    expect(document.body).toHaveTextContent("Friday, September 11, 2026");
    expect(document.body).toHaveTextContent("This event has already happened");
    expect(screen.getByRole("link", { name: "example.org" })).toHaveAttribute(
      "href",
      "https://example.org/blue-october",
    );
    expect(
      screen.queryByRole("link", { name: /Register/u }),
    ).not.toBeInTheDocument();
  });
});
