import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { NuqsTestingAdapter } from "nuqs/adapters/testing";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { EventWeek } from "./EventWeek";

import { getPublicEvents } from "@/events/publicIndex";
import type { PublishedEvent } from "@/events/schema";
import { buildEventWeek } from "@/events/week";

const base = getPublicEvents()[0]!;
const today = "2026-12-09";

function event(
  id: string,
  date: string,
  host: string,
  hostId: string,
): PublishedEvent {
  return {
    ...base,
    id,
    name: `Event ${id}`,
    relevance: undefined,
    dateOrCadence: `${date} 6:00 PM`,
    occurrenceDates: [date],
    rangeEndDate: null,
    venue: "Angola Public Library, 34 N Main St, Angola, NY 14006",
    host,
    organization: { ...base.organization, id: hostId },
    organizationRecord: undefined,
    admission: undefined,
  };
}

const library = "Buffalo & Erie County Public Library";
const week = buildEventWeek(
  [
    // Four from one host on Wednesday fold into a pile.
    ...["a", "b", "c", "d"].map((id) =>
      event(`lib-${id}`, "2026-12-09", library, "org-library"),
    ),
    event("friday", "2026-12-11", "Infosec 716", "org-infosec"),
    event("tuesday", "2026-12-15", "Infosec 716", "org-infosec"),
  ],
  today,
  () => null,
);

function renderWeek(searchParams = "") {
  return render(
    <EventWeek
      week={week}
      calendarPath="/events/calendar.ics"
      mapPath="/?layers=event"
    />,
    {
      wrapper: ({ children }) => (
        <NuqsTestingAdapter searchParams={searchParams}>
          {children}
        </NuqsTestingAdapter>
      ),
    },
  );
}

function desktopWeek() {
  return screen.getByRole("region", { name: /by day and hour/u });
}

beforeEach(() => {
  vi.useFakeTimers({ toFake: ["Date"], shouldAdvanceTime: true });
  // Wednesday, December 9, 2026, 9 am in Buffalo.
  vi.setSystemTime(new Date("2026-12-09T14:00:00.000Z"));
});

afterEach(() => vi.useRealTimers());

describe("the week", () => {
  it("folds a host's busy day into one line, then says what each pile holds", async () => {
    renderWeek();
    // The pile leaves the hours: the day says how many more, and from whom.
    const [more] = within(desktopWeek()).getAllByRole("button", {
      name: "+4 more",
    });
    expect(more).toHaveAttribute(
      "title",
      "4 more events from Buffalo & Erie County Public Library",
    );
    await userEvent.click(more!);
    expect(more).toHaveTextContent("Hide 4");
    const [pile] = within(desktopWeek()).getAllByRole("button", {
      name: /4 events from Buffalo & Erie County Public Library/u,
    });
    expect(pile).toHaveAttribute("aria-expanded", "false");
    expect(pile).toHaveTextContent("Show all 4");
    expect(pile).not.toHaveTextContent(/\bOPEN\b/u);
    await userEvent.click(pile!);
    expect(pile).toHaveAttribute("aria-expanded", "true");
    expect(pile).toHaveTextContent("Hide them");
  });

  it("shows all seven days with no when", () => {
    renderWeek();
    expect(screen.getByText(/This week · Wed 9–Tue 15/u)).toBeInTheDocument();
    expect(
      within(desktopWeek()).getByRole("link", { name: /Event tuesday/u }),
    ).toBeInTheDocument();
  });

  it("narrows to the weekend for ?when=weekend", () => {
    renderWeek("?when=weekend");
    expect(
      screen.getByText(/This weekend · Fri 11–Sun 13/u),
    ).toBeInTheDocument();
    const grid = desktopWeek();
    expect(
      within(grid).getByRole("link", { name: /Event friday/u }),
    ).toBeInTheDocument();
    expect(
      within(grid).queryByRole("link", { name: /Event tuesday/u }),
    ).not.toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: "This weekend", pressed: true }),
    ).toBeInTheDocument();
  });

  it("narrows the week to a search from the bar (?q=)", () => {
    renderWeek("?q=friday");
    expect(
      screen.getByRole("heading", {
        level: 1,
        name: "Events matching “friday”",
      }),
    ).toBeInTheDocument();
    const grid = desktopWeek();
    expect(
      within(grid).getByRole("link", { name: /Event friday/u }),
    ).toBeInTheDocument();
    expect(
      within(grid).queryByRole("link", { name: /Event tuesday/u }),
    ).not.toBeInTheDocument();
  });

  it("says when a search finds nothing and lets it go", async () => {
    renderWeek("?q=zzqx");
    expect(
      screen.getAllByText(/Nothing this week matches/u).length,
    ).toBeGreaterThan(0);
    await userEvent.click(
      screen.getAllByRole("button", { name: "Show everything" })[0]!,
    );
    expect(
      await screen.findByRole("heading", {
        level: 1,
        name: "Events in Buffalo",
      }),
    ).toBeInTheDocument();
  });

  it("narrows to today for ?when=today", () => {
    renderWeek("?when=today");
    expect(screen.getByText(/Today · Wed 9/u)).toBeInTheDocument();
    expect(
      within(desktopWeek()).queryByRole("link", { name: /Event friday/u }),
    ).not.toBeInTheDocument();
  });

  it("names the week in the page bar with its three counts, no band above", () => {
    const { container } = renderWeek();
    // Linear's frame (2026-12-11): a list opens on its page bar, not a band.
    expect(container.querySelector("figure img")).toBeNull();
    const bar = container.querySelector("[data-page-bar]");
    expect(bar).toHaveTextContent("Events in Buffalo");
    const figure = (label: string) =>
      screen.getByText(label, { selector: "dt" }).nextElementSibling
        ?.textContent;
    // Six events: four Wednesday (today), one Friday, one Tuesday.
    expect(figure("This week")).toBe("6");
    expect(figure("Today")).toBe("4");
    expect(figure("This weekend")).toBe("1");
  });

  it("counts the figures through the filter", async () => {
    renderWeek("?only=free");
    const figure = (label: string) =>
      screen.getByText(label, { selector: "dt" }).nextElementSibling
        ?.textContent;
    expect(figure("This week")).toBe("0");
  });
});
