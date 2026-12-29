import { expect, it } from "vitest";

import type { Plan, PlanStep } from "./contracts";
import { planCalendar, planDays } from "./planCalendar";

const TODAY = "2026-12-26";
const step = (id: string, over: Partial<PlanStep>): PlanStep => ({
  key: `step:${id}`,
  title: `Do ${id}`,
  organization: `Office of ${id}`,
  what: "",
  who: null,
  cost: null,
  wait: null,
  state: "todo",
  maybe: false,
  ready: true,
  askedOn: null,
  answeredOn: null,
  note: null,
  from: TODAY,
  allowUntil: null,
  sendBy: null,
  applyUrl: null,
  sources: [],
  ...over,
});
const tax = step("tax", { sendBy: "2027-02-01" });
const way = (name: "home" | "kitchen", steps: PlanStep[]) => ({
  way: name,
  title: name,
  barred: null,
  steps,
  allowUntil: null,
  untimed: 0,
});
const plan: Plan = {
  product: "sauce",
  by: null,
  ways: [
    way("home", [tax]),
    way("kitchen", [
      tax,
      step("review", { state: "waiting", allowUntil: "2027-01-20" }),
      step("late", { sendBy: "2026-12-01" }),
      step("county", { sendBy: "2027-01-05", maybe: true }),
      step("done", { state: "done", allowUntil: "2027-01-06" }),
    ]),
  ],
  places: [
    {
      when: "opens",
      opening: {
        key: "place:fair",
        kind: "place",
        title: "Fair, big",
        organization: "Fair",
        url: null,
        sourceUrl: null,
        facts: [],
        opensOn: "2027-03-01",
        closesOn: "2027-03-26",
        checkedAt: null,
      },
    },
  ],
  next: null,
};

it("lists only days still ahead that a source or the person stated, once each", () => {
  expect(planDays(plan, TODAY).map(({ day, what }) => [day, what])).toEqual([
    ["2027-01-20", "Do review: ask Office of review where it stands"],
    ["2027-02-01", "Last day to start: Do tax"],
    ["2027-03-01", "Fair, big opens for sellers"],
    ["2027-03-26", "Last day to apply: Fair, big"],
  ]);
});

it("writes them as whole days a calendar can open", () => {
  const file = planCalendar(plan, TODAY, new Date("2026-12-26T12:00:00Z"));
  expect(file.match(/BEGIN:VEVENT/g)).toHaveLength(4);
  expect(file).toContain("DTSTART;VALUE=DATE:20270326");
  expect(file).toContain("SUMMARY:Last day to apply: Fair\\, big");
});
