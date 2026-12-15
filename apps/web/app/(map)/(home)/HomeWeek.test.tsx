import { act, render, screen, within } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";

import {
  buildHomeWeek,
  countProgramsOpen,
  selectClosingSoon,
  selectWorthLeaving,
} from "./weekSelection";
import { HomeWeek } from "./HomeWeek";

import type { WeekCard, WeekDay } from "@/events/week";
import type { FundingProgram } from "@/funding/contracts";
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
    pay: "$27.90 - $34.60 per hour",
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

describe("the week's selection", () => {
  it("picks one event per day with a cover first, each event once, in date order", () => {
    const picked = selectWorthLeaving({ today: TODAY, days });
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

  it("counts down only stated deadlines within forty days, soonest first, three at most", () => {
    expect(
      selectClosingSoon(programs, TODAY).map((program) => [
        program.name,
        program.days,
      ]),
    ).toEqual([
      ["Today Grant", 0],
      ["Soon Grant", 13],
      ["Later Grant", 32],
    ]);
  });

  it("lists a role posted twice by one employer once, the posting with pay", () => {
    const home = buildHomeWeek({
      week: { today: TODAY, days: [], count: 0 },
      newJobs: [
        { ...newJobs[1]!, id: "job:a" },
        { ...newJobs[1]!, id: "job:b", pay: "$80,000 per year" },
        newJobs[0]!,
      ],
      programs: [],
    });
    expect(home.jobs.map((job) => job.id)).toEqual(["job:b", "job:1"]);
    expect(home.figures.newJobs).toBe(3);
  });

  it("counts a program open when its deadline is ahead or it is rolling", () => {
    expect(countProgramsOpen(programs, TODAY)).toBe(5);
  });
});

describe("HomeWeek", () => {
  afterEach(() => {
    window.localStorage.clear();
    window.sessionStorage.clear();
  });

  function renderHome() {
    const home = buildHomeWeek({
      week,
      newJobs,
      newSince: NEW_SINCE,
      programs,
    });
    return render(
      <NextRouterFrame pathname="/">
        <HomeWeek week={home} />
      </NextRouterFrame>,
    );
  }

  it("leads with the title and three numbers counted today", () => {
    renderHome();
    expect(
      screen.getByRole("heading", { level: 1, name: "Buffalo, this week" }),
    ).toBeVisible();
    const figures = screen.getByRole("heading", { level: 1 }).parentElement!;
    expect(within(figures).getByText("new jobs").nextSibling).toHaveTextContent(
      "2",
    );
    expect(within(figures).getByText("events").nextSibling).toHaveTextContent(
      "6",
    );
    expect(
      within(figures).getByText("programs open").nextSibling,
    ).toHaveTextContent("5");
    expect(screen.getByRole("img", { name: /grain elevators/u })).toBeVisible();
  });

  it("renders the sections in order: events, new jobs, closing soon", () => {
    renderHome();
    const headings = screen
      .getAllByRole("heading", { level: 2 })
      .map((heading) => heading.textContent);
    expect(headings.slice(0, 3)).toEqual([
      "Worth leaving the house for",
      "New jobs this week",
      "Closing soon",
    ]);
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
      "/events/frozen",
      "/events/coffee-club",
      "/events/late-show",
    ]);
    expect(links[0]!.querySelector("img")).not.toBeNull();
    expect(links[2]!.querySelector("img")).toBeNull();
    expect(links[2]).toHaveTextContent(/Dec\s*12/u);
    expect(
      within(events).getByRole("link", { name: "All events →" }),
    ).toHaveAttribute("href", "/events");
  });

  it("shows pay only when the employer posted it", () => {
    renderHome();
    const today = screen.getByRole("list", {
      name: "New jobs first seen Today",
    });
    expect(
      within(today).getByText("Fixture Cheese · $27.90–34.60/hr"),
    ).toBeVisible();
    const yesterday = screen.getByRole("list", {
      name: "New jobs first seen Yesterday",
    });
    expect(within(yesterday).getByText("Fixture Telecom")).toBeVisible();
  });

  it("groups the week's new jobs by the day they first appeared, newest day first", () => {
    renderHome();
    const days = screen
      .getAllByRole("heading", { level: 3 })
      .map((heading) => heading.textContent);
    expect(days).toEqual(["Today1 new", "Yesterday1 new"]);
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
    const today = screen.getByRole("list", {
      name: "New jobs first seen Today",
    });
    expect(within(today).getByText("New since you looked")).toBeInTheDocument();
  });

  it("says nothing about a last visit on a first visit", async () => {
    await act(async () => {
      renderHome();
    });
    expect(screen.queryByRole("status")).toBeNull();
    expect(screen.queryByText("New since you looked")).toBeNull();
  });

  it("counts deadlines down on ink tiles that open the program", () => {
    renderHome();
    const closing = screen
      .getByRole("heading", { name: "Closing soon" })
      .closest("section")!;
    expect(
      within(closing).getByRole("link", { name: "All funding →" }),
    ).toHaveAttribute("href", "/funding");
    const tiles = within(closing)
      .getAllByRole("listitem")
      .map((item) => within(item).getByRole("link"));
    expect(tiles.map((tile) => tile.getAttribute("href"))).toEqual([
      "/funding/today",
      "/funding/soon",
      "/funding/later",
    ]);
    expect(tiles[1]).toHaveAccessibleName(
      /^13 days left: Soon Grant\. Dec 23/u,
    );
    expect(tiles[1]).toHaveTextContent(
      "Dec 23 · Fixture Fund · $100K at the start",
    );
    expect(tiles[0]).toHaveTextContent("Today");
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
        <HomeWeek week={home} />
      </NextRouterFrame>,
    );
    expect(screen.queryByRole("heading", { name: "Closing soon" })).toBeNull();
    expect(screen.queryByRole("heading", { name: /New jobs/u })).toBeNull();
    expect(
      screen.queryByRole("navigation", { name: "Everything in Buffalo" }),
    ).toBeNull();
  });
});
