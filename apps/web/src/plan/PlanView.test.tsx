import { fireEvent, render, screen, within } from "@testing-library/react";
import { expect, it, vi } from "vitest";

import { buildPlan } from "./buildPlan";
import type { PlanAnswer } from "./contracts";
import { PlanView } from "./PlanView";

import type { StepRule } from "@/openings/steps/contracts";

/** Small made-up rules: what they say is not what any office says. */
const TODAY = "2026-12-26";
const source = {
  quote: "Allow up to 42 days",
  url: "https://office.test/rules",
  checkedAt: "2026-12-20",
};
const rule = (id: string, title: string, over: Partial<StepRule> = {}) =>
  ({
    id,
    title,
    organization: "Test Office",
    products: ["sauce"],
    way: "kitchen",
    effect: "do",
    place: null,
    after: [],
    who: null,
    cost: null,
    wait: { days: 42, means: "up-to", text: "Allow 42 days", source },
    what: { text: "What it is", source },
    applyUrl: null,
    contacts: [],
    ...over,
  }) satisfies StepRule;
const rules = [
  rule("review", "Get your recipe reviewed"),
  rule("home", "Make it at home", {
    way: "home",
    effect: "bars",
    wait: null,
    what: { text: "Sauce can’t be made at home", source },
  }),
];

const show = (
  answers: PlanAnswer[],
  onAnswer = vi.fn(),
  more: StepRule[] = [],
) => {
  render(
    <PlanView
      plan={buildPlan({
        product: "sauce",
        by: "2027-03-01",
        today: TODAY,
        rules: [...rules, ...more],
        places: [],
        answers,
      })}
      today={TODAY}
      said={(key) => answers.find((each) => each.key === key)}
      onAnswer={onAnswer}
    />,
  );
  return onAnswer;
};

it("leads with the day to plan on, what is barred and the one next move", () => {
  const answer = show([]);
  expect(screen.getByText("Plan on February 6")).toBeVisible();
  expect(screen.getByText(/In time for March 1/)).toBeVisible();
  expect(screen.getByText("Sauce can’t be made at home")).toBeVisible();
  const next = screen.getByRole("region", { name: /^Next/ });
  expect(within(next).getByText("Get your recipe reviewed")).toBeVisible();
  fireEvent.click(within(next).getByRole("button", { name: "I’ve started" }));
  expect(answer).toHaveBeenCalledWith(
    expect.objectContaining({ key: "step:review" }),
  );
});

it("moves when they say what came back", () => {
  show([
    {
      key: "step:review",
      askedOn: "2026-12-01",
      said: "yes",
      answeredOn: "2026-12-20",
    },
  ]);
  expect(screen.getByText("Ready to sell")).toBeVisible();
  expect(screen.getByText("Done Dec 20")).toBeVisible();
});

it("never says ready while a step only some people need is left", () => {
  show(
    [
      {
        key: "step:review",
        askedOn: "2026-12-01",
        said: "yes",
        answeredOn: "2026-12-20",
      },
    ],
    vi.fn(),
    [rule("name", "File your business name", { place: "erie", wait: null })],
  );
  expect(screen.queryByText("Ready to sell")).toBeNull();
  expect(screen.getByText("Nearly ready to sell")).toBeVisible();
  expect(
    screen.getByText(
      "1 step left is only for some people. Check whether it’s yours.",
    ),
  ).toBeVisible();
});

it("says a no plainly, with what they were told", () => {
  show([
    {
      key: "step:review",
      askedOn: "2026-12-01",
      said: "no",
      answeredOn: "2026-12-20",
      note: "Too little vinegar",
    },
  ]);
  expect(
    screen.getByText("Get your recipe reviewed: they said no"),
  ).toBeVisible();
  expect(screen.getByText("Too little vinegar")).toBeVisible();
});
