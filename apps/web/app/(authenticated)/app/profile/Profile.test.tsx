import { render, screen } from "@testing-library/react";
import { beforeEach, expect, it, vi } from "vitest";

import { Profile } from "./Profile";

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

vi.mock("@/stores/authStore", () => ({
  useAuthStore: (select: (s: { user: { uid: string } }) => unknown) =>
    select({ user: { uid: "owner" } }),
}));
vi.mock("@/lib/getIdToken", () => ({ getIdToken: async () => "token" }));
vi.mock("@/components/public/cohort/CohortTicket", () => ({
  CohortTicket: () => <div>Ticket</div>,
}));
vi.mock("@/components/public/cohort/useCohortMembership", () => ({
  useCohortRoom: () => room,
}));
vi.mock("../components/ProfileModal", () => ({ ProfileModal: () => null }));

beforeEach(() => {
  room = { joined: true, members: 4 };
  vi.stubGlobal(
    "fetch",
    vi.fn(async (path: string) =>
      Response.json(
        path === "/api/builder"
          ? { builder }
          : path === "/api/builder/projects"
            ? { projects }
            : opportunities,
      ),
    ),
  );
});

it("shows who you are, your projects, and what Buffalo has for them", async () => {
  render(<Profile />);
  expect(
    await screen.findByRole("heading", { level: 1, name: "Mara Ellis" }),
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

it("stands on its own when you are the first one in the room", async () => {
  room = { joined: true, members: 1 };
  render(<Profile />);
  expect(
    await screen.findByText("You’re the first on the list. Bring someone."),
  ).toBeInTheDocument();
});

it("says so plainly when nothing fits yet", async () => {
  vi.mocked(fetch).mockImplementation(async (path) =>
    Response.json(
      path === "/api/builder"
        ? { builder }
        : path === "/api/builder/projects"
          ? { projects: [] }
          : { matches: [], openings: 562 },
    ),
  );
  render(<Profile />);
  expect(
    await screen.findByText("Nothing fits closely yet.", { exact: false }),
  ).toBeInTheDocument();
  expect(screen.getByText("Your first project")).toBeInTheDocument();
});
