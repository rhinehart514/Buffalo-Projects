import { fireEvent, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it } from "vitest";

import { nextForBuilders } from "./nextUp";
import { buildHomeWeek, selectWorthLeaving } from "./weekSelection";
import { HomeWeek } from "./HomeWeek";

import { getPublicEvents } from "@/events/publicIndex";
import type { PublishedEvent } from "@/events/schema";
import type { WeekCard, WeekDay } from "@/events/week";
import { countFunding } from "@/funding/catalog";
import type { FundingProgram } from "@/funding/contracts";
import { fundingItem } from "@/listings/resolve";
import { NextRouterFrame, recordingRouter } from "@/test/NextRouterFrame";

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

const next = programs.slice(0, 1).map(fundingItem);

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
      day: "Today",
      today: true,
      place: "Fountain Plaza",
    });
    expect(picked[1]?.day).toBe("Fri");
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

describe("next up for builders", () => {
  it("holds the next Tuesday night and deadlines inside five weeks, in date order", () => {
    const items = nextForBuilders({
      events: [],
      programs,
      today: TODAY,
      now: new Date(`${TODAY}T15:00:00Z`),
    });
    expect(items.map((item) => [item.path, item.date])).toEqual([
      ["/funding/today", TODAY],
      ["/tuesdays", "2026-12-15"],
      ["/funding/soon", "2026-12-23"],
    ]);
  });

  it("leads a full week with deadlines and startup nights, then the rest", () => {
    const base = getPublicEvents()[0]!;
    const event = (name: string, date: string): PublishedEvent => ({
      ...base,
      id: name.toLowerCase().replaceAll(" ", "-"),
      name,
      host: "Fixture Host",
      type: "event",
      audience: "public",
      relevance: undefined,
      dateOrCadence: `${date} 6:00 PM`,
      occurrenceDates: [date],
      rangeEndDate: null,
    });
    const items = nextForBuilders({
      events: [
        event("Woodworking Open Shop", "2026-12-14"),
        event("Knit & Crochet Club", "2026-12-14"),
        event("Startup Pitch Night", "2026-12-17"),
      ],
      programs: programs
        .slice(0, 1)
        .map((program) => ({ ...program, deadline: "2026-12-18" })),
      today: TODAY,
      now: new Date(`${TODAY}T15:00:00Z`),
    });
    expect(items.map((item) => item.date)).toEqual([
      "2026-12-15",
      "2026-12-17",
      "2026-12-18",
      "2026-12-14",
    ]);
  });
});

describe("HomeWeek", () => {
  afterEach(() => {
    window.localStorage.clear();
  });

  function renderHome(jobs = newJobs, router = recordingRouter()) {
    return render(
      <NextRouterFrame pathname="/" router={router}>
        <HomeWeek
          week={buildHomeWeek({ week, newJobs: jobs, programs })}
          next={next}
        />
      </NextRouterFrame>,
    );
  }

  it("leads with the title and the week's three numbers, each opening its list", () => {
    renderHome();
    expect(
      screen.getByRole("heading", { level: 1, name: "Build it in Buffalo." }),
    ).toBeVisible();
    const figures = screen.getByRole("list", {
      name: "This week, counted today",
    });
    expect(
      within(figures)
        .getAllByRole("link")
        .map((link) => [link.textContent, link.getAttribute("href")]),
    ).toEqual([
      ["2 new jobs this week", "/jobs?show=new"],
      ["6 events this week", "/events"],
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

  it("carries what was picked into the project it starts", async () => {
    const user = userEvent.setup();
    const router = recordingRouter();
    renderHome(newJobs, router);
    const add = screen.getByRole("button", {
      name: "Add Soon Grant to your project",
    });
    await user.click(add);
    expect(add).toHaveAttribute("aria-pressed", "true");
    await user.type(
      screen.getByRole("textbox", { name: /What you are making/u }),
      "A bakery app",
    );
    await user.click(screen.getByRole("button", { name: "Start with 1" }));
    expect(router.visits.at(-1)).toBe(
      "/projects?idea=A%20bakery%20app&with=%2Ffunding%2Fsoon",
    );
    // Repositories open their reading instead, and nothing typed opens the door.
    await user.click(add);
    await user.clear(screen.getByRole("textbox"));
    await user.type(screen.getByRole("textbox"), "ada/engine");
    await user.click(screen.getByRole("button", { name: "Start" }));
    expect(router.visits.at(-1)).toBe("/projects?bring=ada%2Fengine");
    await user.clear(screen.getByRole("textbox"));
    fireEvent.submit(screen.getByRole("textbox").closest("form")!);
    expect(router.visits.at(-1)).toBe("/projects");
  });

  it("lists the week's events and newest jobs, with pay only when the employer posted it", () => {
    renderHome();
    const list = (name: string) =>
      within(screen.getByRole("heading", { name }).closest("section")!)
        .getAllByRole("listitem")
        .map((row) => {
          const link = within(row).getByRole("link");
          return [link.textContent, link.getAttribute("href")];
        });
    expect(list("Out in Buffalo this week")).toEqual([
      ["TodayHoliday LoopFountain Plaza", "/events/holiday-loop"],
      ["TodayPlain TalkFixture Hall", "/events/plain-talk"],
      ["FriFrozenFixture Hall", "/events/frozen"],
      ["SatCoffee ClubFixture Hall", "/events/coffee-club"],
      ["MonLate ShowFixture Hall", "/events/late-show"],
    ]);
    expect(list("New jobs this week")).toEqual([
      [
        "Night Shift Maintenance TechnicianFixture Cheese$27.90–34.60/hr",
        "/jobs/night-shift",
      ],
      ["Sales ExecutiveFixture Telecom", "/jobs/sales"],
    ]);
  });

  it("leaves out a section with nothing in it", () => {
    render(
      <NextRouterFrame pathname="/">
        <HomeWeek
          week={buildHomeWeek({
            week: { today: TODAY, days: [], count: 0 },
            newJobs: [],
            programs: [],
          })}
          next={[]}
        />
      </NextRouterFrame>,
    );
    expect(screen.queryAllByRole("heading", { level: 2 })).toEqual([]);
  });
});
