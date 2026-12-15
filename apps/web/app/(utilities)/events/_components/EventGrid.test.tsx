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

  it("lists what the source said, and says when it gave no time", () => {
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
    // No time from the source: said so, never a default.
    expect(night.querySelector('[data-col="time"]')?.textContent).toBe(
      "No time listed",
    );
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

  it("shows the host's picture beside the title, and no stand-in letter", () => {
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
      /^Open shop night$/u,
    );
  });

  it("under a day's heading drops the date and leads with the event", () => {
    render(<EventGrid label="Wed, Oct 28" rows={[base]} oneDay />, {
      wrapper: NuqsTestingAdapter,
    });
    const headers = within(screen.getByRole("table", { name: "Wed, Oct 28" }))
      .getAllByRole("columnheader")
      .map((header) => header.textContent);
    expect(headers.slice(0, 3)).toEqual(["Event", "Time", "Venue"]);
    expect(headers).not.toContain("Date");
  });

  it("folds one program at several branches on the same day and time", () => {
    renderGrid([
      {
        ...base,
        id: "card:kenmore",
        name: "Make a Holiday Card!",
        venue: "Kenmore Library",
        timeLabel: null,
      },
      {
        ...base,
        id: "card:kenilworth",
        name: "Make a Holiday Card!",
        path: "/events/card-kenilworth",
        venue: "Kenilworth Library",
        timeLabel: null,
      },
      {
        ...base,
        id: "card:later",
        name: "Make a Holiday Card!",
        path: "/events/card-later",
        venue: "Clarence Library",
      },
    ]);
    const rows = screen.getAllByRole("row", { name: /Make a Holiday Card!/u });
    // The folded one stays in the page, hidden under the first.
    expect(rows.filter((one) => !one.hidden)).toHaveLength(2);
    expect(
      screen.getByRole("button", { name: /Show 1 in Make a Holiday Card!/u }),
    ).toBeInTheDocument();
    expect(rows[0]).toHaveTextContent("Kenmore Library +1");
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
