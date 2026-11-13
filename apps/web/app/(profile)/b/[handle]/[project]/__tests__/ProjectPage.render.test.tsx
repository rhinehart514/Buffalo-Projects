import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { ProjectPage } from "@/profile/public/project/ProjectPage";

import type { Builder } from "@/domain/builderContract";
import type { Project } from "@/domain/projectContract";
import type { Vouch, WorkEntry } from "@buffalo/schema";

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
  projectUrlStatus: "live",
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

describe("ProjectPage reviewer project (calm expanded detail)", () => {
  it("renders the project as one continuous read-mode panel", () => {
    render(
      <ProjectPage
        builder={builder}
        project={project}
        vouches={vouches}
        workEntries={workEntries}
        handle="jordan"
        builderHref="/b/jordan"
        gitHubActivity={null}
      />,
    );

    // Identity: title + description lead the panel.
    expect(screen.getByText("Campus Food Prototype")).toBeInTheDocument();
    expect(
      screen.getByText("A student ordering workflow for three dining halls."),
    ).toBeInTheDocument();

    // Live status (projectUrlStatus === "live") + link-only visibility read in
    // the identity facts line. Blue is rationed to the live truth.
    expect(screen.getAllByText("Live").length).toBeGreaterThan(0);
    expect(screen.getByText("Link-only")).toBeInTheDocument();

    // The builder's real ask reads inline — no platform-voice "how to read
    // this page" instructions.
    expect(
      screen.getByText("Asking: Review this project for internship fit."),
    ).toBeInTheDocument();

    // The calm panel uses dividers, not a section rail / sticky bar. The old
    // platform-voice labels are gone.
    expect(screen.queryByText("Project work record")).toBeNull();
    expect(screen.queryByText("Sources visible")).toBeNull();
    expect(
      screen.queryByText(
        "What should the reviewer inspect or respond to first?",
      ),
    ).toBeNull();

    // Work signal (the builder's own statement) renders.
    expect(
      screen.getByText(
        "I shipped a working ordering flow and can explain the implementation.",
      ),
    ).toBeInTheDocument();

    // Witnessed work renders the named voucher.
    expect(screen.getByText(/Riley Mentor/)).toBeInTheDocument();

    // Evidence sanitization: the safe sources render (Mono, host-stripped),
    // the unsafe / non-URL entries never appear.
    expect(screen.getByText("figma.com/file/campus-food")).toBeInTheDocument();
    expect(
      screen.getByText("docs.google.com/presentation/d/campus-food"),
    ).toBeInTheDocument();
    expect(screen.queryByText("not a reviewable source")).toBeNull();
    expect(screen.queryByText("ftp://files.example.com/private")).toBeNull();
    expect(screen.queryByText("javascript:alert('nope')")).toBeNull();
  });

  it("lists the organizations both sides agreed to credit", () => {
    render(
      <ProjectPage
        builder={builder}
        project={project}
        vouches={vouches}
        workEntries={workEntries}
        handle="jordan"
        builderHref="/b/jordan"
        gitHubActivity={null}
        credits={[
          {
            id: "engagement-1",
            role: "requester",
            label: "Built for",
            organizationId: "organization:hub",
            organizationName: "The Hub",
            organizationSlug: "the-hub",
            projectTitle: "Campus Food Prototype",
            projectPath: "/b/jordan/campus-food",
            creditedAt: "2026-10-07T15:00:00.000Z",
          },
          {
            id: "engagement-2",
            role: "user",
            label: "Used by",
            organizationId: "organization:cafe",
            organizationName: "Corner Cafe",
            organizationSlug: null,
            projectTitle: "Campus Food Prototype",
            projectPath: "/b/jordan/campus-food",
            creditedAt: "2026-10-07T15:00:00.000Z",
          },
        ]}
      />,
    );
    expect(screen.getByText("Organizations")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "The Hub" })).toHaveAttribute(
      "href",
      "/organizations/the-hub",
    );
    expect(screen.getByText(/Used by/)).toHaveTextContent(
      "Used by Corner Cafe",
    );
  });
});
