import { projectSchema } from "@buffalo/schema";
import { render, screen } from "@testing-library/react";
import { expect, it } from "vitest";

import { ProfileView, type ProfileData, type ProfileState } from "./Profile";

const project = projectSchema.parse({
  id: "p1",
  builderId: "owner",
  title: "Shop floor",
  description: "Turning a garage into a shared woodshop.",
  currentAsk: "Someone who has wired a small shop",
  createdAt: "2026-09-01T00:00:00Z",
  lastActiveAt: "2026-09-20T00:00:00Z",
});

const data: ProfileData = {
  builder: {
    name: "Mara Ellis",
    handle: "mara",
    oneLiner: "Making a woodshop anyone can use.",
  },
  projects: [project],
  opportunities: {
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
  },
};

function show(state: ProfileState, members = 4) {
  render(
    <ProfileView
      state={state}
      room={{ joined: true, members }}
      ticket={<div>Ticket</div>}
      onEdit={() => undefined}
      onRetry={() => undefined}
    />,
  );
}

it("shows who you are, your projects, and what Buffalo has for them", () => {
  show({ status: "ready", data });
  expect(
    screen.getByRole("heading", { level: 1, name: "Mara Ellis" }),
  ).toBeVisible();
  expect(
    screen.getByText("You and 3 others so far.", { exact: false }),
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

it("stands on its own when you are the first one in the room", () => {
  show({ status: "ready", data }, 1);
  expect(
    screen.getByText("You’re the first on the list. Bring someone."),
  ).toBeInTheDocument();
});

it("says so plainly when nothing fits yet", () => {
  show({
    status: "ready",
    data: {
      ...data,
      projects: [],
      opportunities: { matches: [], openings: 562 },
    },
  });
  expect(
    screen.getByText("Nothing fits closely yet.", { exact: false }),
  ).toBeInTheDocument();
  expect(screen.getByText("Your first project")).toBeInTheDocument();
});

it("offers a retry when the profile cannot load", () => {
  show({ status: "failed" });
  expect(screen.getByRole("alert")).toHaveTextContent(
    "Your profile couldn’t load.",
  );
});
