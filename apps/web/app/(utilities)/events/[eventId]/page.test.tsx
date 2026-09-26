import { render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import EventDetailPage from "./page";

import * as runtime from "@/composition/runtime";
import { getPublicEvents } from "@/events/publicIndex";
import * as eventLinkage from "@/spaces/eventLinkage";

let eventId: string;
let relevance: { category: "technology"; quote: string } | undefined;
let restoreSpies: Array<() => void> = [];

beforeEach(() => {
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(new Date("2026-09-25T12:00:00.000Z"));
  eventId = getPublicEvents()[0]!.id;
  const composed = runtime.findComposedEvent(eventId)!;
  const eventSpy = vi
    .spyOn(runtime, "findComposedEvent")
    .mockImplementation(() => ({
      ...composed,
      record: { ...composed.record, relevance },
    }));
  const organizationSpy = vi
    .spyOn(runtime, "findComposedOrganization")
    .mockResolvedValue(null);
  const spaceSpy = vi
    .spyOn(eventLinkage, "getPublicSpaceForEvent")
    .mockReturnValue(null);
  restoreSpies = [
    () => eventSpy.mockRestore(),
    () => organizationSpy.mockRestore(),
    () => spaceSpy.mockRestore(),
  ];
});

afterEach(() => {
  restoreSpies.forEach((restore) => restore());
  vi.useRealTimers();
});

async function renderPage() {
  render(await EventDetailPage({ params: Promise.resolve({ eventId }) }));
}

describe("event detail page", () => {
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

  it("omits the reason for events from reviewed community calendars", async () => {
    relevance = undefined;
    await renderPage();
    expect(screen.queryByText("Why it's listed")).not.toBeInTheDocument();
  });
});
