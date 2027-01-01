import { describe, expect, it } from "vitest";

import { listApprenticeships, listTraining, trainingAsOf } from "./catalog";
import {
  applicationWindowSchema,
  trainingCatalogSchema,
  trainingFactSchema,
  trainingProgramSchema,
  type TrainingProgram,
} from "./contracts";
import { applicationsLine, opensAgainLine } from "./display";

import { tradePay } from "@/citations/live";
import onet from "@/jobs/onetOccupations.json";
import { roleSlug } from "@/jobs/roles";

const window = (opens: string, closes: string, written: string) => ({
  opens,
  closes,
  places: null,
  how: "Apply at the hall.",
  quotes: [written],
  url: "https://union.example/notice",
  checkedAt: "2027-01-01",
});

const PROGRAM: TrainingProgram = {
  id: "steamfitters",
  provider: "Local 1",
  name: "Steamfitter",
  trades: ["electricians"],
  towns: [],
  url: "https://union.example/notice",
  windows: [
    window("2026-01-13", "2027-01-12", "January 13, 2026 to January 12, 2027"),
    window("2027-02-09", "2028-02-08", "February 9, 2027 to February 8, 2028"),
  ],
  facts: [
    {
      field: "starts",
      text: "Starts February 1, 2027.",
      until: "2027-02-01",
      quote: "Starts February 1st, 2027",
      url: "https://union.example/notice",
      checkedAt: "2026-12-30",
    },
  ],
};

describe("training as of a day", () => {
  it.each([
    ["2027-01-12", "open", "Open until Jan 12", "Opens again Feb 9."],
    ["2027-01-13", "later", "Opens Feb 9", null],
    ["2027-02-09", "open", "Open until Feb 8, 2028", null],
    ["2028-02-09", "closed", "Closed Feb 8", null],
  ])("on %s it is %s", (today, state, line, again) => {
    const program = trainingAsOf(PROGRAM, today);
    expect(program.applications?.state).toBe(state);
    expect(applicationsLine(program, today)).toBe(line);
    expect(opensAgainLine(program, today)).toBe(again);
  });

  it("drops words whose date has passed", () => {
    expect(trainingAsOf(PROGRAM, "2027-02-01").facts).toHaveLength(1);
    expect(trainingAsOf(PROGRAM, "2027-02-02").facts).toHaveLength(0);
  });

  it("lists open apprenticeships first, then the soonest to open", () => {
    const states = listApprenticeships("2027-01-13").map(
      ({ applications }) => applications,
    );
    const order = ["open", "later", "closed"];
    const ranks = states.map(({ state }) => order.indexOf(state));
    expect(ranks).toEqual([...ranks].sort());
    const opens = states
      .filter(({ state }) => state === "later")
      .map((entry) => entry.window.opens);
    expect(opens).toEqual([...opens].sort());
  });
});

describe("training contract", () => {
  it("refuses a window whose dates its quotes don't say", () => {
    const wrong = window("2027-01-05", "2028-01-04", "from January 5, 2027");
    expect(applicationWindowSchema.safeParse(wrong).success).toBe(false);
  });

  it("refuses a dated fact with no last day", () => {
    const fact = { ...PROGRAM.facts[0]!, until: null };
    expect(trainingFactSchema.safeParse(fact).success).toBe(false);
  });

  it("refuses a window that closes before it opens", () => {
    const backwards = window(
      "2027-02-05",
      "2027-01-05",
      "February 5, 2027 to January 5, 2027",
    );
    expect(applicationWindowSchema.safeParse(backwards).success).toBe(false);
  });

  it.each([
    ["a page nothing quotes", { url: "https://union.example/home" }],
    ["a page that isn't https", { url: "http://union.example/notice" }],
    ["a trade listed twice", { trades: ["electricians", "electricians"] }],
    ["a town listed twice", { towns: ["Elma", "Elma"] }],
  ])("refuses %s", (_what, change) => {
    expect(trainingProgramSchema.safeParse(PROGRAM).success).toBe(true);
    expect(
      trainingProgramSchema.safeParse({ ...PROGRAM, ...change }).success,
    ).toBe(false);
  });

  it("refuses two programs under one id", () => {
    expect(trainingCatalogSchema.safeParse([PROGRAM]).success).toBe(true);
    expect(trainingCatalogSchema.safeParse([PROGRAM, PROGRAM]).success).toBe(
      false,
    );
  });
});

describe("the training list", () => {
  it("names only occupations a role page can have", () => {
    const slugs = new Set(onet.occupations.map(({ title }) => roleSlug(title)));
    const unknown = listTraining("2027-01-01")
      .flatMap(({ trades }) => trades)
      .filter((trade) => !slugs.has(trade));
    expect(unknown).toEqual([]);
  });

  it("finds what the state says an apprentice's trade earns", () => {
    for (const { trades } of listApprenticeships("2027-01-01")) {
      expect(tradePay(trades[0]!)).not.toBeNull();
    }
    expect(tradePay("lighthouse-keepers")).toBeNull();
  });
});
