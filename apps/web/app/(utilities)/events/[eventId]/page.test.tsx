import { cleanup, render, screen, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import EventDetailPage, {
  generateMetadata,
  generateStaticParams,
} from "./page";

import * as runtime from "@/composition/objects";
import * as eventRead from "@/events/readContext";
import type { PublishedEvent } from "@/events/schema";
import { NextRouterFrame } from "@/test/NextRouterFrame";
import { bundledEvents } from "@/test/publishedReads";

let eventId: string;
let fixtureRecord: PublishedEvent;
let relevance: { category: "technology"; quote: string } | undefined;
let restoreSpies: Array<() => void> = [];

beforeEach(async () => {
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(new Date("2026-09-25T12:00:00.000Z"));
  eventId = bundledEvents()[0]!.id;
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
  const organizationSpy = vi
    .spyOn(runtime, "findComposedOrganization")
    .mockResolvedValue(null);
  restoreSpies = [
    () => eventSpy.mockRestore(),
    () => organizationSpy.mockRestore(),
  ];
});

afterEach(() => {
  restoreSpies.forEach((restore) => restore());
  vi.useRealTimers();
});

function withVenue(venue: string, name: string) {
  fixtureRecord = { ...fixtureRecord, venue, name, place: null };
}

/** The head: the name and the figures beside it. */
function pageHead(): HTMLElement {
  return screen.getByRole("heading", { level: 1 }).closest("header")!;
}

async function renderPage() {
  render(
    <NextRouterFrame pathname={`/events/${eventId}`}>
      {await EventDetailPage({ params: Promise.resolve({ eventId }) })}
    </NextRouterFrame>,
  );
}

describe("event detail page", () => {
  it("prebuilds nothing; every event renders on first visit and stays cached", () => {
    expect(generateStaticParams()).toEqual([]);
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
      screen.getByRole("link", { name: "Tech & AI events" }),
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
    expect(document.body).not.toHaveTextContent(/ At\s*\./u);
    expect(screen.queryByText("Venue")).not.toBeInTheDocument();
  });

  it("says Online for a virtual event", async () => {
    relevance = undefined;
    withVenue("Zoom", "Security meetup");
    await renderPage();
    expect(
      screen.getByText("Venue", { selector: "dt" }).nextElementSibling,
    ).toHaveTextContent("Online");
    expect(document.body).not.toHaveTextContent("Zoom");
  });

  it("says who hosts it once, under the title", async () => {
    relevance = undefined;
    await renderPage();
    expect(document.body.textContent?.match(/Hosted (?:by|at)/gu)).toHaveLength(
      1,
    );
  });

  function withRecord(fields: {
    sourceCheckedAt?: string;
    feedId: string | null;
  }) {
    fixtureRecord = { ...fixtureRecord, ...fields };
  }

  it("says whose page it is and when we last read it, once", async () => {
    relevance = undefined;
    const site = new URL(fixtureRecord.sourceUrl).hostname.replace(
      /^www\./u,
      "",
    );
    withRecord({ sourceCheckedAt: "2026-09-24T15:05:00.000Z", feedId: "feed" });
    await renderPage();
    expect(
      screen.getAllByText(`From ${site} · checked Sep 24, 11:05 AM`),
    ).toHaveLength(1);

    cleanup();
    withRecord({ sourceCheckedAt: undefined, feedId: null });
    await renderPage();
    expect(
      screen.getByText(`From ${site} · no check recorded yet`),
    ).toBeInTheDocument();
  });

  it("says the venue and its address once, and no status", async () => {
    relevance = undefined;
    withVenue(
      "Kenmore Branch, 160 Delaware Rd., Kenmore, NY 14217",
      "Demo day",
    );
    await renderPage();
    const read = [...document.querySelectorAll("dd, p, h1, blockquote")]
      .map((element) => element.textContent)
      .join(" ");
    expect(read.match(/160 Delaware Rd/gu)).toHaveLength(1);
    expect(screen.queryByText("Status")).not.toBeInTheDocument();
    expect(screen.queryByText(/past events on record/u)).toBeNull();
  });

  it("shows the organizer's description as the body when the record has one", async () => {
    relevance = undefined;
    fixtureRecord = {
      ...fixtureRecord,
      description: "Build anything you can imagine with LEGO bricks.",
    };
    await renderPage();
    const says = screen.getByRole("region", {
      name: /calendar says|page says/u,
    });
    expect(
      within(says).getByText(
        "Build anything you can imagine with LEGO bricks.",
      ),
    ).toBeInTheDocument();
    expect(within(says).queryByText(fixtureRecord.name)).toBeNull();
  });

  it("quotes no description when the record has none", async () => {
    relevance = undefined;
    fixtureRecord = { ...fixtureRecord, description: null };
    await renderPage();
    const says = screen.getByRole("region", {
      name: /calendar says|page says/u,
    });
    expect(says.querySelector("blockquote")).toBeNull();
  });

  it("says the calendar is silent on cost instead of guessing", async () => {
    relevance = undefined;
    fixtureRecord = { ...fixtureRecord, admission: undefined, feedId: "feed" };
    await renderPage();
    const says = screen.getByRole("region", { name: /calendar says/u });
    expect(
      within(says).getByText("The calendar doesn’t say"),
    ).toBeInTheDocument();
    expect(
      within(pageHead()).queryByText("Cost", { selector: "dt" }),
    ).toBeNull();
  });

  it("puts the date, the stated start and a stated cost beside the name", async () => {
    relevance = undefined;
    fixtureRecord = {
      ...fixtureRecord,
      admission: "free",
      dateOrCadence: "2026-10-02 7:30 PM to 9:00 PM",
      occurrenceDates: ["2026-10-02"],
      rangeEndDate: null,
      isRecurring: false,
    };
    await renderPage();
    const figure = (label: string) =>
      within(pageHead()).getByText(label, { selector: "dt" }).nextElementSibling
        ?.textContent;
    expect(figure("Date")).toBe("Fri, Oct 2");
    expect(figure("Starts")).toBe("7:30 PM");
    expect(figure("Cost")).toBe("Free");
  });

  it("shows the venue's photo, with no credit line, when the host published no picture", async () => {
    relevance = undefined;
    fixtureRecord = {
      ...fixtureRecord,
      venue: "Shea's Buffalo Theatre / Buffalo",
      place: null,
      imagePath: null,
      imageAlt: null,
      imageSourceUrl: null,
    };
    await renderPage();
    const cover = document.querySelector('img[src="/places/sheas.jpg"]');
    expect(cover).not.toBeNull();
    expect(document.body).not.toHaveTextContent("Michael Barera");
  });

  it("keeps the host's own picture instead of the venue's", async () => {
    relevance = undefined;
    fixtureRecord = {
      ...fixtureRecord,
      venue: "Shea's Buffalo Theatre / Buffalo",
      place: null,
      imagePath: "/events/example.jpg",
      imageAlt: "The poster",
      imageSourceUrl: "https://example.org/poster",
    };
    await renderPage();
    expect(document.querySelector('img[src="/places/sheas.jpg"]')).toBeNull();
    expect(screen.getByAltText("The poster")).toHaveAttribute(
      "src",
      "/events/example.jpg",
    );
  });

  it("offers one way to register, then save, send and the project", async () => {
    relevance = undefined;
    fixtureRecord = {
      ...fixtureRecord,
      occurrenceDates: ["2026-10-02"],
      rangeEndDate: null,
    };
    await renderPage();
    const actions = document.querySelector<HTMLElement>(
      "[data-record-actions]",
    )!;
    expect(
      screen.getAllByRole("link", { name: /Register with the organizer/u }),
    ).toHaveLength(1);
    expect(
      within(actions).getByRole("button", {
        name: `Save ${fixtureRecord.name}`,
      }),
    ).toBeInTheDocument();
    expect(
      within(actions).getByRole("button", { name: /Send/u }),
    ).toBeInTheDocument();
    expect(
      within(actions).getByRole("link", { name: /Add to a project/u }),
    ).toBeInTheDocument();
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
    // Two weeks on, people still land on it, but search is asked to let go.
    await expect(
      generateMetadata({ params: Promise.resolve({ eventId }) }),
    ).resolves.toMatchObject({ robots: { index: false, follow: true } });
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
