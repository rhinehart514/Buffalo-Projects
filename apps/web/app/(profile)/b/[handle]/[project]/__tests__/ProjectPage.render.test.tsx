import { fireEvent, render, screen, within } from "@testing-library/react";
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
    expect(
      screen.getByRole("heading", { level: 1, name: "Campus Food Prototype" }),
    ).toBeInTheDocument();
    expect(
      screen.getByText("A student ordering workflow for three dining halls."),
    ).toBeInTheDocument();

    // Live status (projectUrlStatus === "live") + link-only visibility read in
    // the identity facts line. Blue is rationed to the live truth.
    expect(screen.getAllByText("Live").length).toBeGreaterThan(0);
    expect(screen.getByText("Anyone with the link")).toBeInTheDocument();

    // Nothing the owner has not approved as an ask is read as one.
    expect(screen.queryByText(/Asking:/)).toBeNull();
    expect(screen.queryByRole("heading", { name: /^Asks/ })).toBeNull();

    // The old platform-voice labels are gone.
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

    // A witness is listed by name with who took part, as not confirmed.
    expect(screen.getAllByText(/Riley Mentor/).length).toBeGreaterThan(0);
    expect(screen.getAllByText("Not confirmed").length).toBeGreaterThan(0);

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

  it("keeps a vouch with no project, and one for another project, off this page", () => {
    const { projectId: _projectId, ...profileLevel } = vouches[0];
    render(
      <ProjectPage
        builder={builder}
        project={project}
        vouches={[
          { ...profileLevel, id: "v-profile", authorName: "Pat Profile" },
          {
            ...vouches[0],
            id: "v-other",
            projectId: "project-2",
            authorName: "Olly Other",
          },
        ]}
        workEntries={workEntries}
        handle="jordan"
        builderHref="/b/jordan"
        gitHubActivity={null}
      />,
    );
    expect(screen.queryByText(/Pat Profile/)).toBeNull();
    expect(screen.queryByText(/Olly Other/)).toBeNull();
    expect(screen.queryByText("Not confirmed")).toBeNull();
  });

  it("lists everyone both sides agreed to credit", () => {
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
            partyLabel: "Asked for",
            party: {
              kind: "organization",
              id: "organization:hub",
              name: "The Hub",
              path: "/organizations/the-hub",
            },
            projectTitle: "Campus Food Prototype",
            projectPath: "/b/jordan/campus-food",
            creditedAt: "2026-10-07T15:00:00.000Z",
          },
          {
            id: "engagement-2",
            role: "user",
            label: "Used by",
            partyLabel: "Uses",
            party: {
              kind: "organization",
              id: "organization:cafe",
              name: "Corner Cafe",
              path: null,
            },
            projectTitle: "Campus Food Prototype",
            projectPath: "/b/jordan/campus-food",
            creditedAt: "2026-10-07T15:00:00.000Z",
          },
        ]}
      />,
    );
    const side = within(
      screen.getByRole("complementary", { name: "Properties" }),
    );
    expect(side.getByText("Who took part")).toBeInTheDocument();
    expect(side.getByRole("link", { name: "The Hub" })).toHaveAttribute(
      "href",
      "/organizations/the-hub",
    );
    // One row per party: who, their part, and that both sides confirmed.
    const cafe = side.getByText("Corner Cafe").closest("div");
    expect(cafe).toHaveTextContent("Used by");
    expect(cafe).toHaveTextContent("Confirmed");
  });

  it("opens the ask a link names on its answer, which #respond reaches", () => {
    // responseUrl and the asks panel both point at #respond; without the
    // anchor the button did nothing and an emailed link landed on the top.
    render(
      <ProjectPage
        builder={builder}
        project={{
          ...project,
          privacy: "public",
          asks: [
            {
              kind: "need",
              reach: null,
              updatedAt: "2026-11-01T12:00:00.000Z",
              revision: 1,
              id: "now",
              title: "Free setup help",
              text: "An hour on the menu import.",
              expiresOn: "2026-12-20",
              status: "open",
              resolution: null,
              url: "https://buffaloprojects.com/asks/now",
              responseUrl: "https://buffaloprojects.com/asks/now#respond",
            },
          ],
        }}
        vouches={[]}
        workEntries={[]}
        handle="jordan"
        builderHref="/b/jordan"
        gitHubActivity={null}
        focusAskId="now"
      />,
    );
    expect(document.getElementById("respond")).not.toBeNull();
  });

  it("shows approved asks as they stand, open or ended, with how an ended one ended", () => {
    const ask = {
      kind: "need" as const,
      reach: null,
      updatedAt: "2026-11-01T12:00:00.000Z",
      revision: 2,
      responseUrl: null,
    };
    render(
      <ProjectPage
        builder={builder}
        project={{
          ...project,
          privacy: "public",
          asks: [
            {
              ...ask,
              id: "done",
              title: "A reviewer for the ordering flow",
              text: "Someone to try the ordering flow.",
              expiresOn: "2026-11-30",
              status: "resolved",
              resolution: "Found two reviewers",
              url: "https://buffaloprojects.com/asks/done",
            },
            {
              ...ask,
              id: "now",
              kind: "offer",
              reach: "Anyone who runs a cafe",
              title: "Free setup help",
              text: "An hour on the menu import.",
              expiresOn: "2026-12-20",
              status: "open",
              resolution: null,
              url: "https://buffaloprojects.com/asks/now",
              responseUrl: "https://buffaloprojects.com/asks/now#respond",
            },
            {
              ...ask,
              id: "old",
              title: "Beta testers",
              text: "Five people for the demo.",
              expiresOn: "2026-10-01",
              status: "expired",
              resolution: null,
              url: "https://buffaloprojects.com/asks/old",
            },
          ],
        }}
        vouches={[]}
        workEntries={[]}
        handle="jordan"
        builderHref="/b/jordan"
        gitHubActivity={null}
      />,
    );
    expect(screen.getByRole("heading", { name: /^Asks/ })).toBeInTheDocument();
    expect(screen.getByText("Open until Dec 20")).toBeInTheDocument();
    expect(screen.getByText("Resolved")).toBeInTheDocument();
    expect(screen.getByText("Expired Oct 1")).toBeInTheDocument();
    // An open ask comes first.
    const titles = screen
      .getAllByRole("button", { expanded: false })
      .map((button) => button.textContent);
    expect(titles.indexOf("Free setup help")).toBeLessThan(
      titles.indexOf("A reviewer for the ordering flow"),
    );
    // Opening an ask shows the owner's words, who it is for, its own link,
    // and how an ended one ended.
    fireEvent.click(screen.getByRole("button", { name: "Free setup help" }));
    expect(screen.getByText("For Anyone who runs a cafe")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Its own link" })).toHaveAttribute(
      "href",
      "/asks/now",
    );
    fireEvent.click(
      screen.getByRole("button", { name: "A reviewer for the ordering flow" }),
    );
    expect(
      screen.getByText("How it ended: Found two reviewers"),
    ).toBeInTheDocument();
  });
});
