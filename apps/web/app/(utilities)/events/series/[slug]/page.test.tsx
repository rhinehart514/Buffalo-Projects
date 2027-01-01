import { render as renderPage, screen, within } from "@testing-library/react";
import { NuqsTestingAdapter } from "nuqs/adapters/testing";
import type { ReactElement } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { generateMetadata as datedMetadata } from "../../[eventId]/page";

import EventSeriesPage, { generateMetadata } from "./page";

import { listEventSeries } from "@/events/series";
import { bundledEvents } from "@/test/publishedReads";
import { todayIso } from "@/time/buffaloDate";

/** The dates keep their sort in the address, so pages render under nuqs. */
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

const params = (slug: string) => ({ params: Promise.resolve({ slug }) });
const shows = () =>
  listEventSeries(bundledEvents(), todayIso()).filter(
    ({ upcoming, members }) => upcoming.length >= 3 && members.length >= 2,
  );

describe("a show's page", () => {
  it("lists every date, each opening that date, and the organizer once", async () => {
    const show = shows()[0]!;
    render(await EventSeriesPage(params(show.slug)));
    expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent(
      show.name,
    );
    const dates = within(
      screen.getByRole("table", { name: `Dates of ${show.name}` }),
    );
    for (const { event } of show.upcoming.slice(0, 24)) {
      expect(
        dates
          .getAllByRole("link")
          .some((link) => link.getAttribute("href") === `/events/${event.id}`),
      ).toBe(true);
    }
    expect(
      screen.getAllByRole("link", { name: /^See .+ with the organizer$/u }),
    ).toHaveLength(1);
  });

  it("stands in search in place of its dates", async () => {
    const show = shows()[0]!;
    expect((await generateMetadata(params(show.slug))).robots).toEqual({
      index: true,
      follow: true,
    });
    for (const { id } of show.members.slice(0, 3)) {
      const metadata = await datedMetadata({
        params: Promise.resolve({ eventId: id }),
      });
      expect(metadata.robots).toEqual({ index: false, follow: true });
    }
  });
});
