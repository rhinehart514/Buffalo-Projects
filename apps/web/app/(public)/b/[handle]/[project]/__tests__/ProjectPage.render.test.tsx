import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { ProjectPage } from "../ProjectPage";

import type { Builder, Project, Vouch, WorkEntry } from "@/types/domain";

const builder = {
  uid: "builder-1",
  name: "Jordan Builder",
  handle: "jordan",
  email: "jordan@example.com",
  track: "builder",
  role: "builder",
  mode: "solo",
  tags: [],
  privacy: "public",
  socialLinks: {
    linkedin: "https://linkedin.com/in/jordan",
  },
} satisfies Builder;

const project = {
  id: "project-1",
  builderId: "builder-1",
  slug: "campus-food",
  title: "Campus Food Prototype",
  description: "A student ordering workflow for three dining halls.",
  privacy: "link",
  shareToken: "project-token",
  currentAsk: "Review this project for internship fit.",
  proofStatements: [
    "I shipped a working ordering flow and can explain the implementation.",
  ],
  projectUrl: "https://example.com/demo",
  githubRepoUrl: "https://github.com/jordan/campus-food",
  evidenceBindings: {
    customUrls: [
      "https://figma.com/file/campus-food",
      "javascript:alert('nope')",
      "ftp://files.example.com/private",
      "not a reviewable source",
      "https://docs.google.com/presentation/d/campus-food",
    ],
  },
  metricLabel: "students tested",
  metricValue: "12",
  order: 0,
  createdAt: new Date("2026-04-20T12:00:00Z"),
  lastActiveAt: new Date("2026-05-01T12:00:00Z"),
} satisfies Project;

const workEntries = [
  {
    id: "entry-1",
    builderId: "builder-1",
    projectId: "project-1",
    source: "manual",
    title: "Ran first dining-flow test",
    annotation: "Tested the ordering path with classmates.",
    visibility: "public",
    dateKey: "2026-05-01",
    occurredAt: new Date("2026-05-01T12:00:00Z"),
    createdAt: new Date("2026-05-01T12:00:00Z"),
  },
] satisfies WorkEntry[];

const vouches = [
  {
    id: "vouch-1",
    builderId: "builder-1",
    projectId: "project-1",
    token: "token-1",
    authorName: "Riley Mentor",
    authorRole: "TA",
    relationship: "Course mentor",
    text: "Jordan tested the flow and responded to feedback quickly.",
    contribution: "Built and demoed the prototype.",
    outcome: "The team had a clearer ordering workflow.",
    createdAt: new Date("2026-05-02T12:00:00Z"),
    completedAt: new Date("2026-05-02T12:00:00Z"),
  },
] satisfies Vouch[];

describe("ProjectPage reviewer project", () => {
  it("leads with the project work record, source state, and reviewer inspection order", () => {
    render(
      <ProjectPage
        builder={builder}
        project={project}
        vouches={vouches}
        workEntries={workEntries}
        handle="jordan"
        builderHref="/b/jordan"
        projectPageUrl="https://buffaloprojects.com/b/jordan/campus-food"
        gitHubActivity={null}
      />,
    );

    // The title now appears in multiple surfaces (hero + sticky mobile bar);
    // assert presence, not uniqueness.
    expect(screen.getAllByText("Campus Food Prototype").length).toBeGreaterThan(
      0,
    );
    expect(
      screen.getByText("A student ordering workflow for three dining halls."),
    ).toBeInTheDocument();
    // The hero aside leads with the builder’s real ask, then one
    // plain-English orientation line — no numbered page instructions.
    expect(screen.getByText("What they’re asking")).toBeInTheDocument();
    expect(
      screen.getAllByText("Review this project for internship fit.").length,
    ).toBeGreaterThan(0);
    expect(
      screen.getByText(
        "Start with the live work, then follow the work log below.",
      ),
    ).toBeInTheDocument();
    expect(screen.getAllByText("Link-only").length).toBeGreaterThan(0);
    // Platform-voice labels ("Project work record", "Sources visible",
    // aggregate source count) are removed from the hero — the ProofStat
    // grid below carries the breakdown.
    expect(screen.queryByText("Project work record")).toBeNull();
    expect(screen.queryByText("Sources visible")).toBeNull();
    expect(screen.getAllByText("Open the live work").length).toBeGreaterThan(0);
    // The reviewer-timeline section was removed — it duplicated the work
    // log and sources in system vocabulary.
    expect(screen.queryByText("Work record")).toBeNull();
    expect(
      screen.queryByText(
        "What should the reviewer inspect or respond to first?",
      ),
    ).toBeNull();
    expect(screen.getByText("Supporting sources")).toBeInTheDocument();
    expect(screen.getAllByText("figma.com").length).toBeGreaterThan(0);
    expect(screen.getAllByText("docs.google.com").length).toBeGreaterThan(0);
    expect(screen.queryByText("not a reviewable source")).toBeNull();
    expect(screen.queryByText("ftp://files.example.com/private")).toBeNull();
    expect(screen.queryByText("javascript:alert('nope')")).toBeNull();
  });
});
