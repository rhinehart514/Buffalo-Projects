import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import EventDetailPage from "./page";

const view = {
  name: "AI Hackathon",
  host: "University at Buffalo",
  dateOrCadence: "2026-10-03 9:00 AM to 5:00 PM",
  venue: "Natural Sciences Complex - Room 225",
  audience: "UB students, researchers, and the Buffalo community",
  type: "university event",
  status: "upcoming",
  detailPath: "/events/ai-hackathon-2026-10-03",
  occurrenceDates: ["2026-10-03"],
  imagePath: null,
  imageAlt: null,
  sourceUrl: "https://calendar.buffalo.edu/event/ai-hackathon-3/",
  continuationUrl: null,
};
let relevance: { category: "technology"; quote: string } | undefined;

vi.mock("@/composition/runtime", () => ({
  findComposedEvent: () => ({
    record: { organization: { id: "ub" }, relevance },
    view,
  }),
  findComposedOrganization: async () => null,
}));
vi.mock("@/spaces/eventLinkage", () => ({
  getPublicSpaceForEvent: () => null,
}));

async function renderPage() {
  render(
    await EventDetailPage({
      params: Promise.resolve({ eventId: "ai-hackathon-2026-10-03" }),
    }),
  );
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
