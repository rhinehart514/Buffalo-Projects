import { render, screen, within } from "@testing-library/react";
import { NuqsTestingAdapter } from "nuqs/adapters/testing";
import { describe, expect, it } from "vitest";

import { EventGrid } from "./EventGrid";

import type { EventListRow } from "@/events/topicPages";

const base: EventListRow = {
  id: "betas:2026-10-28",
  name: "InfoTech WNY BETAS 2026",
  path: "/events/betas",
  date: "2026-10-28",
  dateLabel: "Wed, Oct 28",
  timeLabel: "4:00 PM to 9:00 PM",
  venue: "The Powerhouse Buffalo",
  host: "InfoTech WNY",
  hostPath: "/organizations/infotech-wny",
  topics: [],
  admission: null,
  organizerUrl: "https://infotech.example/betas",
  source: "infotech.example",
  imagePath: null,
};

function renderGrid(rows: readonly EventListRow[]) {
  return render(<EventGrid label="This week" rows={rows} />, {
    wrapper: NuqsTestingAdapter,
  });
}

function row(label: string): HTMLElement {
  return screen.getByRole("row", { name: label });
}

describe("EventGrid", () => {
  it("names only the columns a source backs", () => {
    renderGrid([base]);
    const headers = within(screen.getByRole("table", { name: "This week" }))
      .getAllByRole("columnheader")
      .map((header) => header.textContent);
    expect(headers).toEqual([
      "Date",
      "Time",
      "Event",
      "Venue",
      "Host",
      "Admission",
      "Source",
      "Actions",
    ]);
  });

  it("lists what the source said, and leaves the rest blank", () => {
    renderGrid([
      base,
      {
        ...base,
        id: "night:2026-10-29",
        name: "Open shop night",
        path: "/events/night",
        timeLabel: null,
        admission: "free",
      },
    ]);
    const betas = row("InfoTech WNY BETAS 2026, Wed, Oct 28");
    expect(betas).toHaveTextContent("4:00 PM to 9:00 PM");
    expect(betas).toHaveTextContent("The Powerhouse Buffalo");
    expect(
      within(betas).getByRole("link", { name: "InfoTech WNY" }),
    ).toHaveAttribute("href", "/organizations/infotech-wny");
    expect(betas.querySelector('[data-col="admission"]')?.textContent).toBe("");
    const night = row("Open shop night, Wed, Oct 28");
    // No time from the source: blank, never a default.
    expect(night.querySelector('[data-col="time"]')?.textContent).toBe("");
    expect(night.querySelector('[data-col="admission"]')?.textContent).toBe(
      "Free",
    );
    expect(night).not.toHaveTextContent("$");
  });

  it("counts the organizer's page through /go/ and calls it an event page", () => {
    renderGrid([base]);
    const action = screen.getByRole("link", { name: "Event page ↗" });
    expect(action).toHaveAttribute("href", "/go/event/betas");
    expect(action).toHaveAttribute(
      "data-outbound-url",
      "https://infotech.example/betas",
    );
    expect(screen.queryByText(/RSVP/)).toBeNull();
  });

  it("leaves a native event's row without an outbound action", () => {
    renderGrid([{ ...base, organizerUrl: null }]);
    expect(screen.queryByRole("link", { name: "Event page ↗" })).toBeNull();
    expect(
      screen.getByRole("link", { name: "InfoTech WNY BETAS 2026" }),
    ).toHaveAttribute("href", "/events/betas");
  });

  it("shows the host's picture beside the title, else the host's letter", () => {
    renderGrid([
      { ...base, imagePath: "/events/43north-finals-2026.jpg" },
      { ...base, id: "night:2026-10-29", name: "Open shop night" },
    ]);
    const betas = row("InfoTech WNY BETAS 2026, Wed, Oct 28");
    const cover = betas.querySelector('[data-col="event"] img');
    expect(cover?.getAttribute("src")).toContain("43north-finals-2026.jpg");
    const night = row("Open shop night, Wed, Oct 28");
    expect(night.querySelector('[data-col="event"] img')).toBeNull();
    expect(night.querySelector('[data-col="event"]')).toHaveTextContent(
      /^IOpen shop night$/u,
    );
  });

  it("says so when nothing is listed", () => {
    render(
      <EventGrid
        label="Tonight"
        rows={[]}
        empty={{ title: "Nothing listed tonight" }}
      />,
      { wrapper: NuqsTestingAdapter },
    );
    expect(screen.getByText("Nothing listed tonight")).toBeInTheDocument();
  });
});
