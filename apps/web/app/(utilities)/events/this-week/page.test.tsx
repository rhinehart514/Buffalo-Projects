import { render as renderPage, screen, within } from "@testing-library/react";
import { NuqsTestingAdapter } from "nuqs/adapters/testing";
import type { ReactElement } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import ThisWeekPage, { generateMetadata } from "./page";

import { getPublicEvents } from "@/events/publicIndex";
import { thisWeekEvents } from "@/events/topics";
import { todayIso } from "@/time/buffaloDate";

/** The events grid keeps its sort in the address, so pages render under nuqs. */
function render(page: ReactElement) {
  return renderPage(page, { wrapper: NuqsTestingAdapter });
}

beforeEach(() => {
  vi.useFakeTimers({ toFake: ["Date"] });
  // Monday, October 19, 2026, midday in Buffalo.
  vi.setSystemTime(new Date("2026-10-19T16:00:00.000Z"));
});

afterEach(() => {
  vi.useRealTimers();
});

describe("this week page", () => {
  it("titles the page with the Buffalo week and indexes it with three events", async () => {
    const metadata = await generateMetadata();
    const count = thisWeekEvents(getPublicEvents(), todayIso()).length;
    expect(metadata.title).toEqual({
      absolute: "Things to Do in Buffalo This Week: Oct 19–25",
    });
    expect(metadata.robots).toEqual({ index: count >= 3, follow: true });
  });

  it("links every topic page from its chips", async () => {
    render(await ThisWeekPage());
    expect(
      screen.getByRole("heading", {
        level: 1,
        name: "Things to Do in Buffalo This Week: Oct 19–25",
      }),
    ).toBeInTheDocument();
    const chips = screen.getByRole("navigation", { name: "Event topics" });
    const hrefs = within(chips)
      .getAllByRole("link")
      .map((link) => link.getAttribute("href"));
    expect(hrefs).toContain("/events/topic/tech");
    expect(hrefs).toContain("/events/topic/meetups");
  });
});
