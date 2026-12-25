import { render as renderPage, screen, within } from "@testing-library/react";
import { NuqsTestingAdapter } from "nuqs/adapters/testing";
import type { ReactElement } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import HolidayThemePage, {
  generateMetadata as themeMetadata,
  generateStaticParams,
} from "./[theme]/page";
import HolidayEventsPage, { generateMetadata } from "./page";

import {
  EVENT_SOURCE_RECORDS,
  type EventSourceRecord,
} from "@/events/bundledEvents";
import { HOLIDAY_THEME_SLUGS } from "@/events/holidays";
import type { EventRecordsVersion } from "@/events/liveRecords";
import * as eventSync from "@/events/syncLiveEvents";

/** The events grid keeps its sort in the address, so pages render under nuqs. */
function render(page: ReactElement) {
  return renderPage(page, { wrapper: NuqsTestingAdapter });
}

const template = EVENT_SOURCE_RECORDS.find(
  (record) => record.status === "upcoming",
)!;

function record(
  id: string,
  name: string,
  date: string,
  type = "concert",
): EventSourceRecord {
  return {
    ...template,
    id,
    name,
    type,
    status: "upcoming",
    dateOrCadence: `${date} 7:00 PM`,
    startDate: date,
    isRecurring: false,
    venue: "Kleinhans Music Hall, 3 Symphony Circle, Buffalo, NY 14201",
    sourceUrl: `https://example.org/${id}`,
  };
}

const synced = vi.spyOn(eventSync, "syncLiveEvents");

/** What the feeds last published, as the pages load it. */
function publish(version: EventRecordsVersion) {
  synced.mockResolvedValue(version);
}

const params = (theme: string) => ({ params: Promise.resolve({ theme }) });

function structuredData() {
  const script = document.querySelector('script[type="application/ld+json"]');
  // SAFETY: the page serializes its own JSON-LD literal; the assertions below
  // fail if the graph is missing.
  return JSON.parse(script?.textContent ?? "{}") as {
    "@graph": { "@type": string }[];
  };
}

beforeEach(() => {
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(new Date("2026-10-30T16:00:00.000Z"));
  publish({
    version: "holiday-test",
    generatedAt: "2030-01-01T00:00:00.000Z",
    // Only the fixtures below: live data gains holiday events every day.
    records: [
      record(
        "holiday-test-nutcracker-1",
        "The Nutcracker",
        "2026-12-04",
        "dance performance",
      ),
      record(
        "holiday-test-nutcracker-2",
        "The Nutcracker",
        "2026-12-05",
        "dance performance",
      ),
      record(
        "holiday-test-pops",
        "Holiday Pops",
        "2026-12-17",
        "orchestra concert",
      ),
      record(
        "holiday-test-storytime",
        "Thanksgiving Story Time",
        "2026-11-21",
        "library storytime",
      ),
    ],
  });
});

afterEach(() => {
  synced.mockReset();
  vi.useRealTimers();
});

describe("holiday events hub", () => {
  it("prerenders every theme", () => {
    expect(generateStaticParams().map(({ theme }) => theme)).toEqual([
      ...HOLIDAY_THEME_SLUGS,
    ]);
  });

  it("titles the hub with the season and count, and indexes it at three", async () => {
    const metadata = await generateMetadata();
    expect(metadata.title).toEqual({
      absolute: "Holiday Events in Buffalo 2026: 4 upcoming",
    });
    expect(metadata.robots).toEqual({ index: true, follow: true });
    expect(metadata.alternates?.canonical).toBe(
      "https://buffaloprojects.com/events/holidays",
    );
  });

  it("groups by date, links indexable themes, and marks up the events", async () => {
    render(await HolidayEventsPage());
    expect(
      screen.getByRole("heading", {
        level: 1,
        name: "Holiday Events in Buffalo 2026",
      }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("heading", {
        level: 2,
        name: "Friday, December 4 · 1",
      }),
    ).toBeInTheDocument();
    expect(
      within(screen.getByRole("navigation", { name: "Holidays" })).getByRole(
        "link",
        { name: /^Nutcracker & shows\s?3$/u },
      ),
    ).toHaveAttribute("href", "/events/holidays/nutcracker-and-holiday-shows");
    // One Thanksgiving event: listed, but its page is not linked.
    expect(screen.queryByRole("link", { name: /^Thanksgiving ·/ })).toBeNull();
    expect(screen.getByText(/Updated/)).toBeInTheDocument();
    const types = structuredData()["@graph"].map((node) => node["@type"]);
    expect(types.filter((type) => type === "Event")).toHaveLength(4);
    expect(types).toContain("FAQPage");
  });
});

describe("holiday theme page", () => {
  it("indexes a theme with three events and not one with fewer", async () => {
    expect(
      (await themeMetadata(params("nutcracker-and-holiday-shows"))).robots,
    ).toEqual({ index: true, follow: true });
    expect((await themeMetadata(params("thanksgiving"))).robots).toEqual({
      index: false,
      follow: true,
    });
    expect((await themeMetadata(params("halloween"))).robots).toEqual({
      index: false,
      follow: false,
    });
  });

  it("lists by day, answers from the data, and links back to the hub", async () => {
    render(await HolidayThemePage(params("nutcracker-and-holiday-shows")));
    expect(
      screen.getByRole("heading", {
        level: 1,
        name: "Nutcracker & Holiday Shows in Buffalo 2026",
      }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("heading", { level: 2, name: "Friday, December 4 · 1" }),
    ).toBeInTheDocument();
    expect(
      screen.getByText("When is The Nutcracker in Buffalo?"),
    ).toBeInTheDocument();
    // The holidays are the chips over the days, this one marked current.
    const chips = screen.getByRole("navigation", { name: "Holidays" });
    expect(
      within(chips).getByRole("link", { name: "All holidays" }),
    ).toHaveAttribute("href", "/events/holidays");
    expect(
      within(chips).getByRole("link", { name: /^Nutcracker & shows/u }),
    ).toHaveAttribute("aria-current", "page");
    expect(screen.getByRole("link", { name: "Holidays" })).toHaveAttribute(
      "href",
      "/events/holidays",
    );
  });
  it("renders a new theme with data copy, day groups, sibling links and consistent JSON-LD", async () => {
    publish({
      version: "holiday-markets-test",
      generatedAt: "2030-01-02T00:00:00.000Z",
      records: [
        record("market-one", "Holiday Craft Fair", "2026-11-15", "market"),
        record("market-two", "Christmas Market", "2026-12-05", "market"),
        record("market-three", "Holiday Bazaar", "2026-12-12", "market"),
      ],
    });
    render(await HolidayThemePage(params("holiday-markets")));
    expect(
      screen.getByText(/3 upcoming holiday markets and craft fairs/),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("heading", {
        level: 2,
        name: "Saturday, December 5 · 1",
      }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("link", { name: /^Christmas & holidays/u }),
    ).toHaveAttribute("href", "/events/holidays/christmas");
    const graph = structuredData()["@graph"];
    expect(graph.filter((node) => node["@type"] === "Event")).toHaveLength(3);
    expect(graph.find((node) => node["@type"] === "ItemList")).toMatchObject({
      numberOfItems: 3,
    });
    expect((await themeMetadata(params("holiday-markets"))).robots).toEqual({
      index: true,
      follow: true,
    });
  });

  it("keeps an empty theme available after the season with a next-season date", async () => {
    vi.setSystemTime(new Date("2027-02-01T17:00:00.000Z"));
    render(await HolidayThemePage(params("tree-lightings")));
    expect(
      screen.getByText(/The next listing season starts November 1, 2027/),
    ).toBeInTheDocument();
    const metadata = await themeMetadata(params("tree-lightings"));
    expect(metadata.robots).toEqual({ index: false, follow: true });
    expect(metadata.alternates?.canonical).toBe(
      "https://buffaloprojects.com/events/holidays/tree-lightings",
    );
  });
});
