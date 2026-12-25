import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";

import { Onboarding, quoted } from "./Onboarding";
import { MOVES_TO } from "./Wants";

import type { Around } from "@/profile/projects/around";
import type { Want } from "@/builders/wants";

const around: Around = {
  night: {
    date: "2026-12-15",
    day: "Tuesday, December 15",
    phase: "today",
    hours: "6–9 pm",
    place: "469 Franklin",
    href: "/tuesday-nights",
  },
  deadlines: [],
  openPrograms: 0,
  mentors: [],
  jobs: 1200,
};

const SAID = "A delivery app for Buffalo bakeries";

function start(wants: Want[]) {
  return render(
    <Onboarding
      start="keep"
      repos={[]}
      said={SAID}
      wants={wants}
      around={around}
      today="2026-12-16"
      onClose={vi.fn()}
    />,
  );
}

describe("starting from a sentence, signed out", () => {
  it("goes straight to keep without asking what they want again, and says the sentence back", () => {
    start([]);
    // The door already asked: the sheet never asks it again.
    expect(
      screen.queryByText("What do you want from Buffalo?"),
    ).not.toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: "See what’s open" }),
    ).not.toBeInTheDocument();
    expect(
      screen.getByRole("heading", { name: `Keep “${SAID}”` }),
    ).toBeInTheDocument();
    // Sign-in stays explicit, two named ways.
    expect(
      screen.getByRole("link", { name: "Keep with GitHub" }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: "Keep with email" }),
    ).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Back" })).toBeNull();
  });

  it("takes the same step when a want was picked, with what's open and the sentence said back", () => {
    start(["build", "jobs"]);
    expect(
      screen.queryByText("What do you want from Buffalo?"),
    ).not.toBeInTheDocument();
    expect(
      screen.getByText(`Keep “${SAID}” as an Idea only you see.`),
    ).toBeInTheDocument();
    // The Stage row says what moves it in a builder's words.
    expect(screen.getByText(MOVES_TO.building)).toBeInTheDocument();
    expect(screen.queryByText(/GitHub shows it/u)).toBeNull();
    expect(
      screen.getByRole("link", { name: "Keep with GitHub" }),
    ).toBeInTheDocument();
  });
});

it("shows a tapped funding answer beside other wants, and takes it back", async () => {
  const user = userEvent.setup();
  start(["funding", "jobs"]);
  const answer = () => screen.getByRole("button", { name: "Outside New York" });
  await user.click(answer());
  expect(
    screen.getByText(/From your answers: Outside New York/u),
  ).toBeVisible();
  await user.click(screen.getByRole("button", { name: "Clear them" }));
  expect(answer()).toBeInTheDocument();
});

describe("quoted", () => {
  it("says a sentence back on one line, cut short when long", () => {
    expect(quoted("  a   tool ")).toBe("“a tool”");
    const long = quoted("word ".repeat(40));
    expect(long.length).toBeLessThanOrEqual(82);
    expect(long.endsWith("…”")).toBe(true);
  });
});

it("says what was picked, and carries it through a GitHub sign-in", () => {
  render(
    <Onboarding
      start="keep"
      repos={[]}
      said={SAID}
      picks={[
        {
          path: "/funding/soon",
          kind: "funding",
          title: "Soon Grant",
          organization: "Fixture Fund",
          date: null,
          detail: null,
        },
      ]}
      around={around}
      today="2026-12-15"
      onClose={vi.fn()}
    />,
  );
  expect(screen.getByText("It starts with Soon Grant.")).toBeInTheDocument();
  const href = screen
    .getByRole("link", { name: "Keep with GitHub" })
    .getAttribute("href");
  expect(new URLSearchParams(href?.split("?")[1]).get("redirect")).toContain(
    "&with=%2Ffunding%2Fsoon",
  );
});
