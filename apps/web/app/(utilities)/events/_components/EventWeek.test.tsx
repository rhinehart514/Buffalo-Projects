import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { NuqsTestingAdapter } from "nuqs/adapters/testing";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { EventWeek, placeInspector, repeatedRuns, showDay } from "./EventWeek";

import { getPublicEvents } from "@/events/publicIndex";
import type { PublishedEvent } from "@/events/schema";
import { buildEventWeek } from "@/events/week";
import { NextRouterFrame } from "@/test/NextRouterFrame";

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
      // A search offers Save this search, which needs the App Router.
      wrapper: ({ children }) => (
        <NextRouterFrame pathname="/events">
          <NuqsTestingAdapter searchParams={searchParams}>
            {children}
          </NuqsTestingAdapter>
        </NextRouterFrame>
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
      screen.getByRole("heading", { name: "Nothing this week matches “zzqx”" }),
    ).toBeInTheDocument();
    // One answer in place of seven empty days.
    expect(screen.queryByRole("region")).not.toBeInTheDocument();
    expect(
      screen.getByRole("link", { name: "Search every date" }),
    ).toHaveAttribute("href", "/?layers=event&q=zzqx");
    await userEvent.click(
      screen.getByRole("button", { name: "Show everything" }),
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

  it("opens a later week with no today in it", () => {
    render(
      <EventWeek
        later
        week={buildEventWeek(
          [event("demo", "2027-01-05", "Infosec 716", "org-infosec")],
          "2027-01-04",
          () => null,
        )}
        calendarPath="/c.ics"
        mapPath="/m"
      />,
      {
        wrapper: ({ children }) => (
          <NuqsTestingAdapter searchParams="?week=2027-01-04&only=free">
            {children}
          </NuqsTestingAdapter>
        ),
      },
    );
    expect(screen.getByRole("link", { name: "Week of Jan 4" })).toHaveAttribute(
      "aria-current",
      "page",
    );
    expect(screen.getByRole("link", { name: "This week" })).toHaveAttribute(
      "href",
      "/events?only=free",
    );
    expect(screen.queryByText("Today")).not.toBeInTheDocument();
    expect(
      screen.getByText("0 of 1 in the week of Jan 4 · Mon 4–Sun 10"),
    ).toBeInTheDocument();
  });

  it("counts the figures through the filter", async () => {
    renderWeek("?only=free");
    const figure = (label: string) =>
      screen.getByText(label, { selector: "dt" }).nextElementSibling
        ?.textContent;
    expect(figure("This week")).toBe("0");
  });

  it("says what is on now and what starts next, today, by the reader's clock", () => {
    // 6 PM Wednesday is nine hours off at 9 am: the next start reads in hours.
    renderWeek();
    expect(screen.getByText("next starts in 9 hr")).toBeInTheDocument();
  });

  it("marks an event under way as on now", () => {
    vi.setSystemTime(new Date("2026-12-09T23:30:00.000Z")); // 6:30 PM
    const built = buildEventWeek(
      [event("live", "2026-12-09", "Infosec 716", "org-infosec")],
      today,
      () => null,
    );
    // The host published 6 to 8 PM.
    const live = {
      ...built,
      days: built.days.map((day) => ({
        ...day,
        hours: Object.fromEntries(
          Object.entries(day.hours).map(([hour, items]) => [
            hour,
            items.map((item) =>
              item.kind === "card"
                ? { ...item, card: { ...item.card, end: 20 * 60 } }
                : item,
            ),
          ]),
        ),
      })),
    };
    render(<EventWeek week={live} calendarPath="/c.ics" mapPath="/m" />, {
      wrapper: ({ children }) => (
        <NuqsTestingAdapter>{children}</NuqsTestingAdapter>
      ),
    });
    const card = within(desktopWeek()).getByRole("link", {
      name: /Event live/u,
    });
    expect(card).toHaveTextContent("On now");
    expect(card).toHaveAttribute("data-live");
    expect(screen.getByText(/1 on now/u)).toBeInTheDocument();
  });

  it("writes its labels in sentence case, never capitals", () => {
    const { container } = renderWeek();
    expect(container.textContent).not.toMatch(/ALL DAY|ONGOING|FREE|NOW |ESC/u);
    expect(screen.getAllByText(/^Now \d/u).length).toBeGreaterThan(0);
  });
});

describe("events on several days", () => {
  const untimed = (id: string, date: string): PublishedEvent => ({
    ...event(id, date, "Buffalo Place", "org-place"),
    name: "Holiday market",
    dateOrCadence: date,
  });

  it("lists an untimed event that comes back on several days once", () => {
    const repeat = buildEventWeek(
      [
        untimed("m1", "2026-12-09"),
        untimed("m2", "2026-12-10"),
        untimed("m3", "2026-12-11"),
        event("solo", "2026-12-10", "Infosec 716", "org-infosec"),
      ],
      today,
      () => null,
    );
    const runs = repeatedRuns(repeat.days, () => true);
    expect(runs).toHaveLength(1);
    expect(runs[0]!.dates).toEqual(["2026-12-09", "2026-12-10", "2026-12-11"]);
    render(<EventWeek week={repeat} calendarPath="/c.ics" mapPath="/m" />, {
      wrapper: ({ children }) => (
        <NuqsTestingAdapter>{children}</NuqsTestingAdapter>
      ),
    });
    const list = screen.getByRole("list", { name: /on several days/u });
    expect(within(list).getAllByRole("link")).toHaveLength(1);
    expect(list).toHaveTextContent("Wed–Fri");
    // Each day still counts it.
    expect(
      within(desktopWeek()).getByLabelText(/Thursday, December 10, 2 events/u),
    ).toBeInTheDocument();
  });

  it("keeps an untimed event on one day in that day", () => {
    const once = buildEventWeek(
      [untimed("m1", "2026-12-09")],
      today,
      () => null,
    );
    expect(repeatedRuns(once.days, () => true)).toEqual([]);
  });
});

describe("a filtered weekend (found on /events, 2026-12-16)", () => {
  const federation = "Jewish Federation of Greater Buffalo";
  // A host with four Sunday events folds into a pile; one is free, 1:30 to 4:30.
  const sunday = [
    ...["a", "b", "c"].map((id) =>
      event(`fed-${id}`, "2026-12-13", federation, "org-federation"),
    ),
    {
      ...event("art", "2026-12-13", federation, "org-federation"),
      name: "Make and Take Art Days",
      dateOrCadence: "2026-12-13 1:30 PM to 4:30 PM",
      admission: "free" as const,
    },
  ];
  const weekend = buildEventWeek(
    [
      ...sunday,
      event("friday", "2026-12-11", "Infosec 716", "org-infosec"),
      // Free by its title, as the Free events page counts it.
      {
        ...event("family", "2026-12-12", "Buffalo Place", "org-place"),
        name: "Free Family Day",
      },
    ],
    today,
    () => null,
  );
  const free = (card: { topics: readonly string[] }) =>
    card.topics.includes("free");

  it("puts a timed event that leaves a host's pile at its hour, not all day", () => {
    const day = weekend.days.find((each) => each.date === "2026-12-13")!;
    // Unfiltered, the four fold into one pile.
    expect(day.allDay).toHaveLength(1);
    const shown = showDay(day, free);
    expect(shown.allDay).toEqual([]);
    expect(shown.hours.get(13)?.map((item) => item.kind)).toEqual(["card"]);
  });

  it("opens the phone on the first day with a match and leads the bar with the weekend", () => {
    const { container } = render(
      <EventWeek week={weekend} calendarPath="/c.ics" mapPath="/m" />,
      {
        wrapper: ({ children }) => (
          <NuqsTestingAdapter searchParams="?when=weekend&only=free">
            {children}
          </NuqsTestingAdapter>
        ),
      },
    );
    // Friday has nothing free; Saturday does.
    expect(
      screen.getByRole("heading", { level: 2, name: "Saturday, December 12" }),
    ).toBeInTheDocument();
    expect(screen.queryByText(/Nothing that matches/u)).toBeNull();
    // A phone shows the bar's first count: the span being looked at.
    const first = container.querySelector("[data-page-bar] dl > div");
    expect(first).toHaveTextContent("This weekend");
    expect(first).toHaveTextContent("2");
    expect(screen.getByText(/2 of 6 this weekend/u)).toBeInTheDocument();
  });

  it("counts an event free by its title, as the Free events page does", () => {
    render(<EventWeek week={weekend} calendarPath="/c.ics" mapPath="/m" />, {
      wrapper: ({ children }) => (
        <NuqsTestingAdapter searchParams="?only=free">
          {children}
        </NuqsTestingAdapter>
      ),
    });
    expect(
      within(desktopWeek()).getByRole("link", { name: /Free Family Day/u }),
    ).toBeInTheDocument();
  });
});

describe("where the inspector floats", () => {
  // 1440 wide: days from 336 to 1416, a 288-wide inspector, a 56-tall bar.
  const frame = {
    width: 288,
    leftEdge: 336,
    rightEdge: 1416,
    barBottom: 56,
    canFlip: true,
  };

  it("sits under the page bar, never behind it", () => {
    expect(placeInspector({ ...frame, card: null }).below).toBe(56);
    expect(placeInspector({ ...frame, card: null, barBottom: -4 }).below).toBe(
      0,
    );
  });

  it("floats away from the picked card", () => {
    // Sunday's column of seven: under the right-hand inspector.
    expect(
      placeInspector({ ...frame, card: { left: 1110, right: 1260 } }).side,
    ).toBe("left");
    // Wednesday's: clear of the right edge.
    expect(
      placeInspector({ ...frame, card: { left: 345, right: 480 } }).side,
    ).toBe("right");
    // The last of three weekend columns, which the old day-index rule missed.
    expect(
      placeInspector({ ...frame, card: { left: 1060, right: 1410 } }).side,
    ).toBe("left");
  });

  it("stays right where the screen is too narrow to flip", () => {
    expect(
      placeInspector({
        ...frame,
        canFlip: false,
        card: { left: 1110, right: 1260 },
      }).side,
    ).toBe("right");
  });
});
