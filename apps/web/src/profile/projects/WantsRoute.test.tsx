import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, expect, it, vi } from "vitest";

import * as ownerActions from "@/profile/public/record/ownerActions";
import * as ownerClient from "@/profile/public/record/ownerClient";

import type { Around } from "./around";
import { WantsRoute, type YourWants } from "./Wants";

const companyFacts = vi.spyOn(ownerActions, "companyFacts");
const ownerToken = vi.spyOn(ownerClient, "ownerToken");

const around: Around = {
  night: {
    date: "2026-12-29",
    day: "Tuesday, December 29",
    phase: "upcoming",
    hours: "6–9 pm",
    place: "469 Franklin",
    href: "/tuesday-nights",
  },
  deadlines: [],
  openPrograms: 0,
  mentors: [],
  jobs: null,
};
const yours: YourWants = {
  wants: ["funding"],
  asking: false,
  ask: vi.fn(),
  cancel: vi.fn(),
  save: vi.fn(async () => undefined),
  keep: vi.fn(),
};
const show = () =>
  render(
    <WantsRoute
      yours={yours}
      projectId="p1"
      from={{ stage: "idea", readings: undefined }}
      today="2026-12-24"
      around={around}
    />,
  );

beforeEach(() => {
  ownerToken.mockResolvedValue("token");
});

it("starts from what the project already said about its company", async () => {
  companyFacts.mockResolvedValue({
    ok: true,
    value: {
      version: 1,
      rows: [
        { lineId: "a", text: "place: buffalo-city" },
        { lineId: "b", text: "founded: not-started" },
      ],
    },
  });
  show();
  expect(
    await screen.findByText(
      /From your answers: City of Buffalo · Not operating yet\./u,
    ),
  ).toBeVisible();
  expect(
    screen.queryByRole("group", { name: "Where are you based?" }),
  ).toBeNull();
  expect(screen.getAllByText(/Check their page first/u).length).toBeGreaterThan(
    0,
  );
  // An idea isn't sent to a program for businesses already running.
  expect(screen.queryByText("Reach East Marketing Accelerator")).toBeNull();
});

it("doesn't ask again when they started once the project gave its year", async () => {
  companyFacts.mockResolvedValue({
    ok: true,
    value: {
      version: 1,
      rows: [
        { lineId: "a", text: "place: buffalo-city" },
        { lineId: "b", text: "founded: 2026" },
        { lineId: "c", text: "sector: software" },
      ],
    },
  });
  show();
  expect(
    await screen.findByText(
      /City of Buffalo · Software or AI · Already operating\./u,
    ),
  ).toBeVisible();
  expect(
    screen.queryByRole("group", { name: "When did you start?" }),
  ).toBeNull();
  expect(
    screen.getByRole("link", { name: /Reach East Marketing Accelerator/u }),
  ).toHaveTextContent("Check their page first");
});

it("says no fit before anything is known, even when the facts can't be read", async () => {
  companyFacts.mockRejectedValue(new Error("offline"));
  show();
  expect(
    await screen.findByRole("list", { name: "On the way to Funding" }),
  ).toBeVisible();
  expect(
    screen.queryByText(
      /^(?:Stated rules fit|Check their page first|Needs one)/u,
    ),
  ).toBeNull();
  await userEvent.click(
    screen.getByRole("button", { name: "City of Buffalo" }),
  );
  expect(
    screen.getAllByText(/^Check their page first/u).length,
  ).toBeGreaterThan(0);
});
