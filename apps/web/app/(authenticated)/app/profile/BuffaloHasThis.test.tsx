import { fireEvent, render, screen, within } from "@testing-library/react";
import { expect, it, vi } from "vitest";

import { BuffaloHasThis } from "./BuffaloHasThis";

const brief = {
  organizationId: "org",
  organizationName: "Demo organization",
  offeringId: "brief",
  title: "Community event signup",
  description: "Build an attendance form",
  deadline: null,
  path: "/app/connect/org?offering=brief",
  projectId: "p",
  projectTitle: "Door list",
  because: ["community", "event"],
};
const opportunities = {
  openings: 1,
  skillMatches: [],
  reachable: [],
  shownSkills: 0,
  matches: [
    {
      projectId: "p",
      projectTitle: "Door list",
      jobTitle: "Event organizer",
      employer: "Demo employer",
      location: "Buffalo",
      kind: "Job",
      path: "/jobs/event-organizer",
      because: ["event"],
    },
  ],
};

it("puts job and brief links in the same For you list", () => {
  render(
    <BuffaloHasThis
      opportunities={opportunities}
      briefs={[brief]}
      onRetry={vi.fn()}
    />,
  );
  expect(screen.getByRole("heading", { name: "For you" })).toBeVisible();
  const list = screen.getByRole("list");
  expect(
    within(list).getByRole("link", { name: /Event organizer/ }),
  ).toHaveAttribute("href", "/jobs/event-organizer");
  expect(
    within(list).getByRole("link", { name: /Read brief/ }),
  ).toHaveAttribute("href", brief.path);
});

it("keeps briefs usable when jobs fail and lets the owner retry", () => {
  const retry = vi.fn();
  render(
    <BuffaloHasThis opportunities={null} briefs={[brief]} onRetry={retry} />,
  );
  expect(screen.getByRole("link", { name: /Read brief/ })).toBeVisible();
  fireEvent.click(screen.getByRole("button", { name: "Try jobs again" }));
  expect(retry).toHaveBeenCalledOnce();
  expect(
    screen.queryByText(/Nothing fits closely yet/),
  ).not.toBeInTheDocument();
});

it("keeps job matches usable when briefs fail", () => {
  render(
    <BuffaloHasThis
      opportunities={opportunities}
      briefs={null}
      onRetry={vi.fn()}
    />,
  );
  expect(screen.getByRole("link", { name: /Event organizer/ })).toBeVisible();
  expect(
    screen.getByRole("button", { name: "Try briefs again" }),
  ).toBeVisible();
  expect(
    screen.queryByText(/Nothing fits closely yet/),
  ).not.toBeInTheDocument();
});
