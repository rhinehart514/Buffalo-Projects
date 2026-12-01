import { render as renderPage, screen } from "@testing-library/react";
import { NuqsTestingAdapter } from "nuqs/adapters/testing";
import type { ReactElement } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import ThisWeekendPage, { generateMetadata } from "./page";

import { EVENT_SOURCE_RECORDS } from "@/data/buffalo-events";
import {
  adoptEventRecords,
  resetEventRecordsForTests,
} from "@/events/liveRecords";
import { weekendEvents } from "@/events/hubPages";
import { getPublicEvents } from "@/events/publicIndex";
import { todayIso } from "@/time/buffaloDate";

/** The events grid keeps its sort in the address, so pages render under nuqs. */
function render(page: ReactElement) {
  return renderPage(page, { wrapper: NuqsTestingAdapter });
}

beforeEach(() => {
  vi.useFakeTimers({ toFake: ["Date"] });
  // Wednesday, October 21, 2026, midday in Buffalo.
  vi.setSystemTime(new Date("2026-10-21T16:00:00.000Z"));
});

afterEach(() => {
  resetEventRecordsForTests();
  vi.useRealTimers();
});

describe("this weekend page", () => {
  it("titles the page with the coming weekend and indexes it with three events", async () => {
    const metadata = await generateMetadata();
    const count = weekendEvents(getPublicEvents(), todayIso()).length;
    expect(metadata.title).toEqual({
      absolute: "Things to Do in Buffalo This Weekend (Oct 23–25)",
    });
    expect(metadata.robots).toEqual({ index: count >= 3, follow: true });
  });

  it("says when the listings were updated and links tonight and this week", async () => {
    render(await ThisWeekendPage());
    expect(
      screen.getByRole("heading", {
        level: 1,
        name: "Things to Do in Buffalo This Weekend (Oct 23–25)",
      }),
    ).toBeInTheDocument();
    expect(screen.getByText(/Updated/)).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Tonight" })).toHaveAttribute(
      "href",
      "/tonight",
    );
  });
  it("links holiday guides during the season", async () => {
    vi.setSystemTime(new Date("2026-11-06T17:00:00.000Z"));
    const template = EVENT_SOURCE_RECORDS[0]!;
    adoptEventRecords({
      version: "weekend-holidays-test",
      generatedAt: "2030-01-01T00:00:00.000Z",
      records: ["2026-11-07", "2026-11-14", "2026-11-21"].map((date, i) => ({
        ...template,
        id: `holiday-market-${i}`,
        name: "Holiday Craft Market",
        type: "market",
        status: "upcoming",
        dateOrCadence: date,
        startDate: date,
        isRecurring: false,
      })),
    });
    render(await ThisWeekendPage());
    expect(
      screen.getByRole("link", { name: "Holiday events in Buffalo" }),
    ).toHaveAttribute("href", "/events/holidays");
    expect(
      screen.getByRole("link", { name: "Holiday markets & craft fairs" }),
    ).toHaveAttribute("href", "/events/holidays/holiday-markets");
  });
});
