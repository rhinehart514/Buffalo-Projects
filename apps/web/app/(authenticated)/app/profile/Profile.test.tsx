import { projectSchema } from "@buffalo/schema";
import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { expect, it, vi } from "vitest";

import type { OwnSkillsView, SkillEvidenceLine } from "@/projects/skills";

import {
  engagementReads,
  ProfileView,
  type ProfileData,
  type ProfileState,
} from "./Profile";

import { engagementFixture } from "@/projectEngagements/__tests__/fixtures";

const project = projectSchema.parse({
  id: "p1",
  builderId: "owner",
  title: "Shop floor",
  description: "Turning a garage into a shared woodshop.",
  currentAsk: "Someone who has wired a small shop",
  createdAt: "2026-09-01T00:00:00Z",
  lastActiveAt: "2026-09-20T00:00:00Z",
});

function line(
  skill: string,
  text: string,
  entryId = `entry-${skill}`,
): SkillEvidenceLine {
  return {
    skill,
    entryId,
    projectId: "p1",
    field: "title",
    line: text,
    start: 0,
    occurredAt: "2026-10-13T23:00:00Z",
    entryVisibility: "private",
    support: "work-line",
  };
}

const skills: OwnSkillsView = {
  suggested: [
    {
      skill: "soldering",
      label: "Soldering",
      evidence: [
        line("soldering", "Soldered the PMS5003 sensor onto an ESP32 board."),
      ],
    },
  ],
  shown: [
    {
      skill: "cnc",
      label: "CNC",
      strength: "vouched",
      confirmedAt: "2026-10-14T00:00:00Z",
      audiences: [],
      evidence: [
        line("cnc", "CNC-routed the weatherproof enclosure from 6 mm HDPE."),
      ],
      vouches: [
        {
          vouchId: "v1",
          authorName: "Dana",
          authorRole: null,
          projectId: "p1",
          quote: "Mara CNC-routed every enclosure we used.",
          visible: true,
        },
      ],
    },
  ],
  dismissed: [],
  unsupported: [],
  entriesRead: 7,
  projectsRead: 2,
};

const data: ProfileData = {
  briefs: [],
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
    skillMatches: [
      {
        jobId: "assembler",
        jobTitle: "Electronics Assembler",
        employer: "Amherst Circuits",
        location: "Amherst, NY",
        kind: "Job",
        path: "/jobs/amherst-circuits-electronics-assembler-abc",
        applicationUrl: "https://example.com/apply",
        checkedAt: "2026-10-04T00:00:00Z",
        skills: [
          {
            skill: "cnc",
            label: "CNC",
            requirement: "required",
            postingQuote: "**Experience running CNC equipment**",
            work: {
              line: "CNC-routed the weatherproof enclosure from 6 mm HDPE.",
              entryId: "entry-cnc",
              projectId: "p1",
              occurredAt: "2026-10-13T23:00:00Z",
            },
            vouched: true,
          },
        ],
        credentials: [
          {
            skill: "drivers license",
            label: "Driver’s license",
            requirement: "required",
            postingQuote: "Valid driver's license",
          },
        ],
        notShownYet: [],
      },
    ],
    reachable: [
      {
        skill: "blueprint reading",
        label: "Blueprint reading",
        openings: 54,
        alongside: { skill: "cnc", label: "CNC", openings: 24 },
        project: { id: "p1", title: "Shop floor" },
        suggestion:
          "Shop floor lists Blueprint reading, but no line in your work shows it yet. Add a line saying what you made or fixed with Blueprint reading, with a photo of the result.",
      },
    ],
    shownSkills: 1,
  },
  skills,
};

function show(
  state: ProfileState,
  members = 4,
  onSkillCommand = vi.fn(async () => true),
) {
  render(
    <ProfileView
      state={state}
      onSkillCommand={onSkillCommand}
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
  expect(
    screen.getByRole("link", { name: "562 openings listed now" }),
  ).toHaveAttribute("href", "/jobs");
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
      opportunities: {
        matches: [],
        openings: 562,
        skillMatches: [],
        reachable: [],
        shownSkills: 0,
      },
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

it("shows a suggestion with its exact line and lets you confirm or dismiss it", async () => {
  const onSkillCommand = vi.fn(async () => true);
  show({ status: "ready", data }, 4, onSkillCommand);
  const card = screen.getByRole("article", {
    name: "Soldering, found in your work",
  });
  expect(
    within(card).getByText(
      "“Soldered the PMS5003 sensor onto an ESP32 board.”",
    ),
  ).toBeInTheDocument();

  await userEvent.click(
    within(card).getByRole("button", { name: /Yes, I did this/u }),
  );
  expect(onSkillCommand).toHaveBeenCalledWith({
    action: "confirm",
    skill: "soldering",
  });
});

it("sends 'Not me' for that entry only", async () => {
  const onSkillCommand = vi.fn(async () => true);
  show({ status: "ready", data }, 4, onSkillCommand);
  const card = screen.getByRole("article", {
    name: "Soldering, found in your work",
  });
  await userEvent.click(within(card).getByRole("button", { name: "Not me" }));
  expect(onSkillCommand).toHaveBeenCalledWith({
    action: "dismiss",
    skill: "soldering",
    entryId: "entry-soldering",
  });
});

it("shows a vouched skill as only yours until you choose who sees it", async () => {
  const onSkillCommand = vi.fn(async () => true);
  show({ status: "ready", data }, 4, onSkillCommand);
  const card = screen.getByRole("article", { name: "CNC, shown in your work" });
  expect(within(card).getByText("Vouched")).toBeInTheDocument();
  expect(
    within(card).getByText("“Mara CNC-routed every enclosure we used.”"),
  ).toBeInTheDocument();

  await userEvent.click(within(card).getByRole("button", { name: "Only me" }));
  expect(
    within(card).getByText(
      /every line behind this skill is in a private entry/iu,
    ),
  ).toBeInTheDocument();
  await userEvent.click(
    within(card).getByRole("radio", {
      name: /People in my projects and my room/u,
    }),
  );
  await userEvent.click(
    within(card).getByRole("button", { name: "Share with 1 group" }),
  );
  expect(onSkillCommand).toHaveBeenCalledWith({
    action: "set-audiences",
    skill: "cnc",
    audiences: [{ kind: "community" }],
  });
});

it("matches an opening only with both quotes and names the credential plainly", () => {
  show({ status: "ready", data });
  const match = screen.getByRole("article", { name: "Electronics Assembler" });
  expect(
    within(match).getByText(/“Experience running CNC equipment”/u),
  ).toBeInTheDocument();
  expect(
    within(match).getByText(
      "“CNC-routed the weatherproof enclosure from 6 mm HDPE.”",
    ),
  ).toBeInTheDocument();
  expect(
    within(match).getByText(/Also required: Driver’s license/u),
  ).toBeInTheDocument();
  expect(
    within(match).getByRole("link", { name: /Open application/u }),
  ).toHaveAttribute("href", "https://example.com/apply");
  expect(screen.getByText(/It never applies\s+for you/u)).toBeInTheDocument();
});

it("turns a nearby skill into a concrete next piece of evidence", () => {
  show({ status: "ready", data });
  const reach = screen.getByRole("complementary", { name: "One step away" });
  expect(
    within(reach).getByText(/54 openings ask for Blueprint reading/u),
  ).toBeInTheDocument();
  expect(
    within(reach).getByRole("link", { name: /Add it to Shop floor/u }),
  ).toHaveAttribute("href", "/app/p1");
});

it("starts from your work when there is none yet", () => {
  show({
    status: "ready",
    data: {
      ...data,
      skills: {
        ...skills,
        suggested: [],
        shown: [],
        entriesRead: 0,
        projectsRead: 0,
      },
    },
  });
  expect(
    screen.getByRole("heading", {
      name: "Your profile builds itself from your work.",
    }),
  ).toBeInTheDocument();
  expect(
    screen.getByRole("link", { name: /Write what you did today/u }),
  ).toHaveAttribute("href", "/app");
});

it("shows Organization credits and whether each is on your public profile", () => {
  const accepted = engagementFixture({
    id: "accepted",
    ownerId: "owner",
    projectId: "p1",
    organizationName: "The Hub",
    projectTitle: "Shop floor",
    state: "accepted",
    credit: { builder: true, organization: true },
  });
  show({
    status: "ready",
    data: {
      ...data,
      projects: [{ ...project, privacy: "public" }],
      engagements: [
        accepted,
        engagementFixture({
          id: "hidden",
          role: "user",
          organizationName: "Westside Works",
          state: "active",
          brief: null,
          credit: { builder: false, organization: true },
        }),
        engagementFixture({
          id: "waiting",
          organizationName: "Not yet",
          state: "delivered",
          credit: { builder: true, organization: true },
        }),
      ],
    },
  });
  const section = screen.getByRole("region", { name: "Organizations" });
  expect(section).toHaveTextContent("Built for");
  expect(
    screen.getByRole("link", { name: /The Hub.*Both sides agreed/u }),
  ).toHaveAttribute("href", "/app/p1");
  expect(
    screen.getByRole("link", { name: /Westside Works.*turned off/u }),
  ).toBeInTheDocument();
  // Delivered work is not credited until the Organization accepts it.
  expect(screen.queryByText("Not yet")).toBeNull();
});

it("says a private Project's credit waits until the Project is public", () => {
  show({
    status: "ready",
    data: {
      ...data,
      engagements: [
        engagementFixture({
          ownerId: "owner",
          projectId: "p1",
          state: "accepted",
          credit: { builder: true, organization: true },
        }),
      ],
    },
  });
  expect(
    screen.getByText("Shown once this project is public."),
  ).toBeInTheDocument();
});

it("leaves the Organizations section out until something is credited", () => {
  show({ status: "ready", data });
  expect(screen.queryByRole("region", { name: "Organizations" })).toBeNull();
});

it("reads credits on Projects you co-own, not only Projects stored under you", () => {
  expect(
    engagementReads("owner", [
      { id: "p1", builderId: "owner" },
      { id: "shared", builderId: "partner" },
    ]),
  ).toEqual([
    "/api/building/engagements",
    "/api/building/engagements?ownerId=partner&projectId=shared",
  ]);
});

it("shows a co-owned Project's credit with that Project's visibility", () => {
  show({
    status: "ready",
    data: {
      ...data,
      projects: [
        project,
        { ...project, id: "shared", builderId: "partner", privacy: "public" },
      ],
      engagements: [
        engagementFixture({
          ownerId: "partner",
          projectId: "shared",
          organizationName: "The Hub",
          state: "accepted",
          credit: { builder: true, organization: true },
        }),
      ],
    },
  });
  expect(
    screen.getByRole("link", { name: /The Hub.*Both sides agreed/u }),
  ).toHaveAttribute("href", "/app/shared");
});
