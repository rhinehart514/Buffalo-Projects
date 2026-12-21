import { act, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";

import { buildHomeWeek, selectWorthLeaving } from "./weekSelection";
import { HomeWeek } from "./HomeWeek";

import type { WeekCard, WeekDay } from "@/events/week";
import { countFunding } from "@/funding/catalog";
import type { FundingProgram } from "@/funding/contracts";
import type { Around } from "@/profile/projects/around";
import { NextRouterFrame } from "@/test/NextRouterFrame";

const TODAY = "2026-12-10";

function card(
  overrides: Partial<WeekCard> & { name: string; date: string },
): WeekCard {
  const slug = overrides.name.toLowerCase().replaceAll(/[^a-z]+/gu, "-");
  return {
    key: `${slug}@${overrides.date}`,
    path: `/events/${slug}`,
    start: 19 * 60,
    end: null,
    timeLabel: "7:00 PM",
    schedule: "Thursday 7 PM",
    venue: "Fixture Hall",
    host: "Fixture Host",
    hostKey: "organization:fixture",
    hostPath: null,
    admission: null,
    organizerUrl: null,
    source: "fixture.example",
    checkedAt: "2026-12-10T00:00:00.000Z",
    imagePath: null,
    topics: [],
    forBuilders: false,
    ...overrides,
  };
}

function day(date: string, cards: readonly WeekCard[]): WeekDay {
  return {
    date,
    weekday: "THU",
    day: date.slice(8),
    label: date,
    count: cards.length,
    allDay: [],
    hours: { 19: cards.map((each) => ({ kind: "card" as const, card: each })) },
  };
}

const days: WeekDay[] = [
  day("2026-12-10", [
    card({ name: "Plain Talk", date: "2026-12-10" }),
    card({
      name: "Holiday Loop",
      date: "2026-12-10",
      imagePath: "/events/holiday-loop.jpg",
      venue: "Fountain Plaza",
    }),
  ]),
  day("2026-12-11", [
    card({
      name: "Frozen",
      date: "2026-12-11",
      imagePath: "/events/frozen.jpg",
      timeLabel: "7:30 PM",
    }),
  ]),
  day("2026-12-12", [
    // A series on two days is one event.
    card({ name: "Coffee Club", date: "2026-12-12" }),
  ]),
  day("2026-12-13", [card({ name: "Coffee Club", date: "2026-12-13" })]),
  day("2026-12-14", [card({ name: "Late Show", date: "2026-12-14" })]),
];

const week = { today: TODAY, days, count: 6 };

const base = {
  organizer: { name: "Fixture Fund", url: "https://fixture.example/" },
  summary: "A fixture program.",
  sourceUrl: "https://fixture.example/program",
  applyUrl: "https://fixture.example/apply",
  opensAt: null,
  checkedAt: "2026-12-07",
  rules: [],
  kind: "grant",
} as const;

const award = {
  field: "award",
  text: "$100K at the start",
  quote: "$100,000 at the start",
} as const;

const programs: FundingProgram[] = [
  {
    ...base,
    id: "soon",
    name: "Soon Grant",
    status: "deadline",
    deadline: "2026-12-23",
    facts: [award],
  },
  {
    ...base,
    id: "today",
    name: "Today Grant",
    status: "deadline",
    deadline: TODAY,
    facts: [],
  },
  {
    ...base,
    id: "later",
    name: "Later Grant",
    status: "deadline",
    deadline: "2027-01-11",
    facts: [],
  },
  {
    ...base,
    id: "far",
    name: "Far Grant",
    status: "deadline",
    deadline: "2027-03-01",
    facts: [],
  },
  {
    ...base,
    id: "rolling",
    name: "Rolling Loan",
    status: "rolling",
    deadline: null,
    facts: [],
  },
  {
    ...base,
    id: "upcoming",
    name: "Spring Program",
    status: "upcoming",
    deadline: null,
    opensAt: "2027-02-01",
    facts: [],
  },
];

const newJobs = [
  {
    id: "job:1",
    title: "Night Shift Maintenance Technician",
    employer: "Fixture Cheese",
    pay: "$27.90–$34.60 an hour",
    detailPath: "/jobs/night-shift",
    firstSeenAt: "2026-12-10T12:00:00Z",
  },
  {
    id: "job:2",
    title: "Sales Executive",
    employer: "Fixture Telecom",
    pay: null,
    detailPath: "/jobs/sales",
    firstSeenAt: "2026-12-09T12:00:00Z",
  },
];
const NEW_SINCE = "2026-12-03T12:00:00Z";

const around: Around = {
  night: {
    date: "2026-12-15",
    day: "Tuesday, December 15",
    phase: "ahead",
    hours: "6–9 pm",
    place: "469 Franklin",
    href: "/tuesdays",
  },
  deadlines: [
    {
      id: "soon",
      name: "Soon Grant",
      organizer: "Fixture Fund",
      amount: "$100,000",
      daysLeft: 13,
      href: "/funding/soon",
    },
  ],
  openPrograms: 5,
  mentors: [],
  jobs: null,
};

describe("the week's selection", () => {
  it("picks one event per day with a cover first, each event once, in date order", () => {
    // Four, so the one-a-day pass is all that fills it.
    const picked = selectWorthLeaving({ today: TODAY, days }, 4);
    expect(picked.map((event) => event.name)).toEqual([
      "Holiday Loop",
      "Frozen",
      "Coffee Club",
      "Late Show",
    ]);
    expect(picked[0]).toMatchObject({
      when: "Today · 7:00 PM",
      today: true,
      place: "Fountain Plaza",
      imagePath: "/events/holiday-loop.jpg",
    });
    expect(picked[1]?.when).toBe("Fri · 7:30 PM");
  });

  it("shows a run listed as one event per day once", () => {
    const run = ["2026-12-10", "2026-12-11", "2026-12-12"].map((date) =>
      day(date, [
        card({
          name: "Community Puzzle",
          date,
          path: `/events/puzzle-${date}`,
        }),
      ]),
    );
    const picked = selectWorthLeaving({ today: TODAY, days: run });
    expect(picked.map((event) => event.date)).toEqual(["2026-12-10"]);
  });

  it("counts a program open when its deadline is ahead or it is rolling", () => {
    expect(countFunding(TODAY, programs).open).toBe(5);
  });
});

describe("HomeWeek", () => {
  afterEach(() => {
    window.localStorage.clear();
    window.sessionStorage.clear();
  });

  function renderHome(jobs = newJobs) {
    const home = buildHomeWeek({
      week,
      newJobs: jobs,
      newSince: NEW_SINCE,
      programs,
    });
    return render(
      <NextRouterFrame pathname="/">
        <HomeWeek week={home} around={around} />
      </NextRouterFrame>,
    );
  }

  it("leads with the title and the week's three numbers, each opening its list", () => {
    renderHome();
    const title = screen.getByRole("heading", {
      level: 1,
      name: "Buffalo, this week",
    });
    expect(title).toBeVisible();
    // The numbers are said once, large under the title, not again in the bar.
    expect(title.parentElement).not.toHaveTextContent(/new jobs/u);
    const figures = screen.getByRole("list", {
      name: "This week, counted today",
    });
    expect(
      within(figures)
        .getAllByRole("link")
        .map((link) => [link.textContent, link.getAttribute("href")]),
    ).toEqual([
      ["2 new jobs", "/new-this-week"],
      ["6 events", "/events"],
      ["5 programs open", "/funding"],
    ]);
    expect(screen.getByRole("img", { name: /grain elevators/u })).toBeVisible();
  });

  it("leaves a zero out of the week's numbers", () => {
    renderHome([]);
    const figures = screen.getByRole("list", {
      name: "This week, counted today",
    });
    expect(within(figures).queryByText(/new jobs/u)).toBeNull();
    expect(within(figures).getAllByRole("link")).toHaveLength(2);
  });

  it("renders the sections in order: coming up, events, new jobs", () => {
    renderHome();
    const headings = screen
      .getAllByRole("heading", { level: 2 })
      .map((heading) => heading.textContent);
    expect(headings.slice(0, 3)).toEqual([
      "Coming up in Buffalo",
      "Worth leaving the house for",
      "New jobs this week",
    ]);
  });

  it("asks a builder to start a project, under the title", () => {
    renderHome();
    expect(
      screen.getByText(/Building something\? See your last twelve weeks/u),
    ).toBeVisible();
    expect(
      screen.getByRole("link", { name: "Start a project" }),
    ).toHaveAttribute("href", "/projects");
  });

  it("links each event, with the host's cover or else its day", () => {
    renderHome();
    const events = screen
      .getByRole("heading", { name: "Worth leaving the house for" })
      .closest("section")!;
    const links = within(events).getAllByRole("link", {
      name: /Today|Fri|Sat|Mon/u,
    });
    expect(links.map((link) => link.getAttribute("href"))).toEqual([
      "/events/holiday-loop",
      "/events/plain-talk",
      "/events/frozen",
      "/events/coffee-club",
      "/events/late-show",
    ]);
    expect(links[0]!.querySelector("img")).not.toBeNull();
    expect(links[3]!.querySelector("img")).toBeNull();
    expect(links[3]).toHaveTextContent(/Dec\s*12/u);
    // A cover that never draws gives way to the event's day.
    fireEvent.error(links[0]!.querySelector("img")!);
    expect(links[0]!.querySelector("img")).toBeNull();
    expect(links[0]).toHaveTextContent(/Dec\s*10/u);
    expect(
      within(events).getByRole("link", { name: "All events" }),
    ).toHaveAttribute("href", "/events");
  });

  it("shows pay only when the employer posted it", () => {
    renderHome();
    const jobs = screen.getByRole("list", {
      name: "New jobs this week, newest first",
    });
    expect(
      within(jobs).getByText("Fixture Cheese · $27.90–34.60/hr"),
    ).toBeVisible();
    expect(within(jobs).getByText("Fixture Telecom")).toBeVisible();
  });

  it("lists the week's new jobs on one plate, newest day first, each saying its day", () => {
    renderHome();
    expect(screen.queryAllByRole("heading", { level: 3 })).toEqual([]);
    const rows = within(
      screen.getByRole("list", { name: "New jobs this week, newest first" }),
    ).getAllByRole("listitem");
    expect(
      rows.map((row) => within(row).getByRole("link").textContent),
    ).toEqual(["Night Shift Maintenance Technician", "Sales Executive"]);
    expect(rows[0]).toHaveTextContent(/Today$/u);
    expect(rows[1]).toHaveTextContent(/Yesterday$/u);
  });

  it("marks what is new since this browser last looked, and says how many", async () => {
    window.localStorage.setItem(
      "bp:since:jobs",
      String(Date.parse("2026-12-10T00:00:00Z")),
    );
    await act(async () => {
      renderHome();
    });
    expect(screen.getByRole("status")).toHaveTextContent(
      /^1 new since you looked on /u,
    );
    expect(screen.getAllByText("New since you looked")).toHaveLength(1);
    const [today] = within(
      screen.getByRole("list", { name: "New jobs this week, newest first" }),
    ).getAllByRole("listitem");
    expect(
      within(today!).getByText("New since you looked"),
    ).toBeInTheDocument();
  });

  it("says nothing about a last visit on a first visit", async () => {
    await act(async () => {
      renderHome();
    });
    expect(screen.queryByRole("status")).toBeNull();
    expect(screen.queryByText("New since you looked")).toBeNull();
  });

  it("puts the next Tuesday night first, then deadlines, on the rows Projects uses", () => {
    renderHome();
    const coming = screen
      .getByRole("heading", { name: "Coming up in Buffalo" })
      .closest("section")!;
    expect(
      within(coming).getByRole("link", { name: "All 5 open programs" }),
    ).toHaveAttribute("href", "/funding");
    const rows = within(coming)
      .getAllByRole("listitem")
      .map((item) => within(item).getByRole("link"));
    expect(rows.map((row) => row.getAttribute("href"))).toEqual([
      "/tuesdays",
      "/funding/soon",
    ]);
    expect(rows[1]).toHaveTextContent(
      "13 daysSoon Grant$100,000 · Fixture Fund",
    );
  });

  it("leaves out a section with nothing in it", () => {
    const home = buildHomeWeek({
      week: { today: TODAY, days: [], count: 0 },
      newJobs: [],
      newSince: NEW_SINCE,
      programs: [],
    });
    render(
      <NextRouterFrame pathname="/">
        <HomeWeek week={home} around={around} />
      </NextRouterFrame>,
    );
    expect(screen.queryByRole("heading", { name: /New jobs/u })).toBeNull();
    expect(
      screen.queryByRole("navigation", { name: "Everything in Buffalo" }),
    ).toBeNull();
  });
});
