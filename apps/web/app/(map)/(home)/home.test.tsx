import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import {
  afterEach,
  beforeEach,
  describe,
  expect,
  it,
  vi,
  type MockInstance,
} from "vitest";

import { HomeDoor } from "./HomeDoor";
import { HomeFront } from "./HomeFront";
import { buildHomeOpen, newestJobs, selectWorthLeaving } from "./homeOpen";

import type { WeekCard, WeekDay } from "@/events/week";
import { countFunding } from "@/funding/catalog";
import type { FundingProgram } from "@/funding/contracts";
import { LEFT_IN_BROWSER } from "@/services/http/pagePerson";
import { NextRouterFrame, recordingRouter } from "@/test/NextRouterFrame";
import { canvasStandsIn } from "@/test/whole/canvas";
import * as door from "@/whole/Door";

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

const jobs = [
  { employer: "Fixture Cheese" },
  { employer: "Fixture Cheese" },
  { employer: "Fixture Telecom" },
];
const places = { places: [], total: 0 };
const open = () => buildHomeOpen({ week, jobs, newJobs, programs, places });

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
    expect(picked[0]).toMatchObject({ fact: "Today", who: "Fountain Plaza" });
    expect(picked[1]?.fact).toBe("Fri");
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
    expect(picked.map((event) => event.href)).toEqual([
      "/events/puzzle-2026-12-10",
    ]);
  });

  it("counts a program open when its deadline is ahead or it is rolling", () => {
    expect(countFunding(TODAY, programs).open).toBe(5);
  });
});

describe("what is open", () => {
  it("lists only what a source said, and leaves out a list with nothing in it", () => {
    const { lists, buildings } = open();
    expect(lists.map(({ title, all }) => [title, all])).toEqual([
      ["New jobs", "All 3"],
      ["Events this week", "All 6"],
      ["Funding", "All 5"],
    ]);
    expect(lists[0]?.rows).toEqual([
      {
        href: "/jobs/night-shift",
        name: "Night Shift Maintenance Technician",
        who: "Fixture Cheese",
        fact: expect.stringContaining("$27.90"),
      },
      {
        href: "/jobs/sales",
        name: "Sales Executive",
        who: "Fixture Telecom",
        fact: null,
      },
    ]);
    expect(lists[2]?.rows.map(({ fact }) => fact)).toContain("Always open");
    expect(buildings).toEqual([2, 1]);
  });

  it("shows one new job per employer, newest day first", () => {
    const [first, second] = newJobs;
    expect(
      newestJobs([second!, { ...first!, title: "Another" }, first!]).map(
        ({ name }) => name,
      ),
    ).toEqual(["Another", "Sales Executive"]);
  });
});

describe("home", () => {
  let shown: MockInstance;
  beforeEach(() => {
    canvasStandsIn();
    shown = vi.spyOn(door, "Door").mockImplementation(({ at, said }) => (
      <p>
        Working on {at}: {said ?? "nothing said"}
      </p>
    ));
    window.history.replaceState(null, "", "/");
  });
  afterEach(() => {
    localStorage.clear();
    shown.mockRestore();
  });
  const home = (search = "") =>
    render(
      <NextRouterFrame pathname="/" search={search} router={recordingRouter()}>
        <HomeDoor>
          <HomeFront open={open()} />
        </HomeDoor>
      </NextRouterFrame>,
    );

  it("asks one question over real links to the records and their lists", () => {
    home();
    expect(
      screen.getByRole("heading", { level: 1, name: "Build it in Buffalo" }),
    ).toBeVisible();
    const jobsList = screen.getByRole("region", { name: "New jobs" });
    expect(
      within(jobsList).getByRole("link", { name: "All 3" }),
    ).toHaveAttribute("href", "/jobs");
    expect(
      within(jobsList).getByRole("link", { name: /^Sales Executive/u }),
    ).toHaveAttribute("href", "/jobs/sales");
  });

  it("puts what they say in the address's own screen, without a reload", async () => {
    home();
    await userEvent.type(
      screen.getByRole("textbox", {
        name: /What you are making or looking for/u,
      }),
      "I make hot sauce{Enter}",
    );
    expect(window.location.search).toBe("?on=today");
  });

  it("sends the words in the box even when React never heard them typed", async () => {
    home();
    const box = screen.getByRole<HTMLInputElement>("textbox", {
      name: /What you are making or looking for/u,
    });
    box.value = "I make hot sauce";
    await userEvent.type(box, "{Enter}");
    expect(window.location.search).toBe("?on=today");
  });

  it("opens straight on a screen the address names", async () => {
    home("on=mine-t1");
    expect(
      await screen.findByText("Working on mine-t1: nothing said"),
    ).toBeVisible();
  });

  it("offers the way back only when this device holds something", () => {
    const back = () =>
      screen.queryByRole("link", { name: /Pick up where you left off/u });
    const { unmount } = home();
    expect(back()).toBeNull();
    unmount();
    localStorage.setItem(
      LEFT_IN_BROWSER.wholeApp,
      JSON.stringify({ things: [{ id: "t1" }] }),
    );
    home();
    expect(back()).toHaveAttribute("href", "/?on=today");
  });
});
