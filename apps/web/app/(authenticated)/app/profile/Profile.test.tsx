import { render, screen } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";

import { Profile } from "./Profile";

import { forgetCohortMembership } from "@/components/public/cohort/useCohortMembership";
import { useAuthStore } from "@/stores/authStore";
import { mockAuthSignedIn, mockUser } from "@/test/setup/firebase-mocks";

const builder = {
  uid: "owner",
  name: "Mara Ellis",
  handle: "mara",
  oneLiner: "Making a woodshop anyone can use.",
  privacy: "private",
  tags: [],
};
const projects = [
  {
    id: "p1",
    title: "Shop floor",
    description: "Turning a garage into a shared woodshop.",
    currentAsk: "Someone who has wired a small shop",
    privacy: "private",
  },
];
const opportunities = {
  matches: [
    {
      projectId: "p1",
      projectTitle: "Shop floor",
      jobTitle: "Shop Electrician",
      employer: "Westside Works",
      location: "Buffalo, NY",
      kind: "Job",
      path: "/jobs/westside-works-shop-electrician-abc",
      because: ["shop", "electrician"],
    },
  ],
  openings: 562,
};
let room = { joined: true, members: 4 };
let shownProjects = projects;
let shownOpportunities = opportunities;

beforeEach(() => {
  room = { joined: true, members: 4 };
  shownProjects = projects;
  shownOpportunities = opportunities;
  forgetCohortMembership();
  mockAuthSignedIn();
  useAuthStore.setState({ user: mockUser });
  vi.stubGlobal(
    "fetch",
    vi.fn(async (input: RequestInfo | URL) => {
      const path = String(input);
      return Response.json(
        path === "/api/builder"
          ? { builder }
          : path === "/api/builder/projects"
            ? { projects: shownProjects }
            : path === "/api/cohort-interest/me"
              ? room
              : shownOpportunities,
      );
    }),
  );
});

afterEach(() => {
  vi.unstubAllGlobals();
});

it("shows who you are, your projects, and what Buffalo has for them", async () => {
  render(<Profile />);
  expect(
    await screen.findByRole("heading", { level: 1, name: "Mara Ellis" }),
  ).toBeVisible();
  expect(
    await screen.findByText("You and 3 others so far.", { exact: false }),
  ).toBeInTheDocument();
  expect(
    screen.getByRole("link", { name: /^Private\s*Shop floor/u }),
  ).toHaveAttribute("href", "/app/p1");
  expect(
    screen.getByText("Someone who has wired a small shop"),
  ).toBeInTheDocument();
  expect(
    screen.getByRole("link", { name: /Shop Electrician/u }),
  ).toHaveAttribute("href", "/jobs/westside-works-shop-electrician-abc");
  expect(screen.getByText("562")).toBeInTheDocument();
});

it("stands on its own when you are the first one in the room", async () => {
  room = { joined: true, members: 1 };
  render(<Profile />);
  expect(
    await screen.findByText("You’re the first on the list. Bring someone."),
  ).toBeInTheDocument();
});

it("says so plainly when nothing fits yet", async () => {
  shownProjects = [];
  shownOpportunities = { matches: [], openings: 562 };
  render(<Profile />);
  expect(
    await screen.findByText("Nothing fits closely yet.", { exact: false }),
  ).toBeInTheDocument();
  expect(screen.getByText("Your first project")).toBeInTheDocument();
  expect(
    await screen.findByText("You and 3 others so far.", { exact: false }),
  ).toBeInTheDocument();
});
