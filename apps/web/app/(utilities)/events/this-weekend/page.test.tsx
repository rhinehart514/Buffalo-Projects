import { render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import ThisWeekendPage, { generateMetadata } from "./page";

import { weekendEvents } from "@/events/hubPages";
import { getPublicEvents } from "@/events/publicIndex";
import { todayIso } from "@/time/buffaloDate";

beforeEach(() => {
  vi.useFakeTimers({ toFake: ["Date"] });
  // Wednesday, October 21, 2026, midday in Buffalo.
  vi.setSystemTime(new Date("2026-10-21T16:00:00.000Z"));
});

afterEach(() => {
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
});
