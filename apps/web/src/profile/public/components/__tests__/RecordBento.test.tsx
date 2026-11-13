import {
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import {
  OwnerPublishPrompt,
  RecordBento,
} from "@/profile/public/components/RecordBento";
import type {
  PublicBuilderClient,
  PublicGitHubStats,
  PublicProjectClient,
  PublicVouchClient,
} from "@/composition/publicBuilderTypes";

const nowMs = Date.parse("2026-08-25T12:00:00.000Z");

function makeBuilder(
  overrides: Partial<PublicBuilderClient> = {},
): PublicBuilderClient {
  return {
    name: "Jordan Builder",
    handle: "jordan",
    track: "builder",
    tags: [],
    ...overrides,
  };
}

function makeProject(
  overrides: Partial<PublicProjectClient> = {},
): PublicProjectClient {
  return {
    id: "project-1",
    title: "Neighborhood Tool",
    description: "A useful public project for Buffalo neighbors.",
    privacy: "public",
    order: 0,
    ...overrides,
  };
}

function makeVouch(
  overrides: Partial<PublicVouchClient> = {},
): PublicVouchClient {
  return {
    id: "vouch-1",
    authorName: "Maya Chen",
    authorRole: "Mentor at UB",
    relationship: "Mentor",
    text: "Jordan shipped the neighborhood tool.",
    contribution: null,
    outcome: null,
    completedAt: "2026-08-20T12:00:00.000Z",
    ...overrides,
  };
}

function renderRecord(
  overrides: Partial<React.ComponentProps<typeof RecordBento>> = {},
) {
  return render(
    <RecordBento
      builder={makeBuilder()}
      handle="jordan"
      featuredProject={null}
      otherProjects={[]}
      vouches={[]}
      projectCount={0}
      workEntryCount={0}
      nowMs={nowMs}
      {...overrides}
    />,
  );
}

describe("RecordBento", () => {
  it("leads with what they are building and who stands behind it, then the work, then the proof", () => {
    renderRecord({
      featuredProject: makeProject(),
      projectCount: 1,
      vouches: [makeVouch()],
    });
    expect(
      screen.getByRole("link", { name: "Building Neighborhood Tool." }),
    ).toBeInTheDocument();
    expect(
      screen.getByText(/Vouched for by Maya Chen \(Mentor at UB\)\./),
    ).toBeInTheDocument();
    const proof = screen.getByRole("region", { name: "Proof" });
    const projects = screen.getByRole("region", { name: "Projects" });
    expect(
      projects.compareDocumentPosition(proof) &
        Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy();
    expect(
      within(proof).getByText(/Jordan shipped the neighborhood tool\./),
    ).toBeInTheDocument();
    expect(
      within(projects).getByRole("link", { name: /Neighborhood Tool/ }),
    ).toBeInTheDocument();
    expect(
      screen.queryByRole("region", { name: "For you" }),
    ).not.toBeInTheDocument();
  });

  it("renders public proof as one focal project with quiet supporting evidence", () => {
    renderRecord({
      builder: makeBuilder({
        oneLiner: "Turns messy local information into useful next steps.",
        bio: "A longer account of the work behind the public projects.",
        evidenceTrack: "product",
        tags: ["React", "Buffalo", "React", "Research", "Writing", "Extra"],
        socialLinks: {
          github: "https://github.com/jordan",
          linkedin: "https://linkedin.com/in/jordan",
          website: "https://jordan.example/work",
        },
      }),
      featuredProject: makeProject({
        projectUrl: "https://neighborhood.example",
        projectUrlStatus: "live",
        githubRepoUrl: "https://github.com/jordan/neighborhood-tool",
        proofStatements: [
          "A public tool neighbors can use.",
          "The source is inspectable.",
        ],
        primarySkills: ["React", "Research"],
        lastActiveAt: "2026-08-20T12:00:00.000Z",
      }),
      otherProjects: [
        makeProject({
          id: "project-2",
          title: "Quiet Archive",
          description: "A second public project.",
          lastActiveAt: "2026-08-10T12:00:00.000Z",
        }),
      ],
      vouches: [makeVouch()],
      projectCount: 2,
      workEntryCount: 3,
    });

    expect(
      screen.getByRole("heading", { name: "Jordan Builder" }),
    ).toBeInTheDocument();
    expect(screen.getByText("Product")).toBeInTheDocument();
    expect(
      screen.getByText("Turns messy local information into useful next steps."),
    ).toBeInTheDocument();
    expect(screen.getByText("Neighborhood Tool")).toBeInTheDocument();
    expect(screen.getByText("Quiet Archive")).toBeInTheDocument();
    expect(screen.getByText("Maya Chen · Mentor at UB")).toBeInTheDocument();
    expect(
      screen.getByText(
        /Last public activity: Shipped Neighborhood Tool, 5 days ago\. 3 public updates in all\./,
      ),
    ).toBeInTheDocument();
    expect(screen.getByText("About")).toBeInTheDocument();
    expect(screen.getByRole("list", { name: "Links" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /GitHub/ })).toHaveAttribute(
      "href",
      "https://github.com/jordan",
    );
    expect(screen.queryByText("Private project note")).not.toBeInTheDocument();
    expect(screen.queryByText("Publish a project")).not.toBeInTheDocument();
  });

  it("forwards a share token only to a link-only project's detail route", () => {
    renderRecord({
      featuredProject: makeProject({
        privacy: "link",
        slug: "private-looking-project",
        title: "Link-only Project",
      }),
      token: "profile token",
      projectCount: 1,
    });

    expect(
      screen.getByRole("link", { name: "Open Link-only Project" }),
    ).toHaveAttribute(
      "href",
      "/b/jordan/private-looking-project?token=profile%20token",
    );
  });

  it("does not forward a profile token to a public project", () => {
    renderRecord({
      featuredProject: makeProject({
        slug: "public-project",
        title: "Public Project",
      }),
      token: "profile-token",
      projectCount: 1,
    });

    expect(
      screen.getByRole("link", { name: "Open Public Project" }),
    ).toHaveAttribute("href", "/b/jordan/public-project");
  });

  it("makes GitHub cadence the focal proof for a sparse record", () => {
    const stats: PublicGitHubStats = {
      commitActivity: [0, 0, 0, 2, 0, 1, 0, 4],
      languages: { TypeScript: 10, CSS: 4, HTML: 2 },
      totalStars: 0,
      totalForks: 0,
      repoCount: 2,
      topRepos: [],
      recentCommits: [
        {
          message: "Ship the useful thing",
          date: "2026-08-22T12:00:00.000Z",
          repo: "neighborhood-tool",
          sha: "abc123",
        },
      ],
      releases: [],
      syncedAt: "2026-08-24T12:00:00.000Z",
    };

    renderRecord({
      builder: makeBuilder({ githubUsername: "jordan", githubStats: stats }),
      githubStats: stats,
    });

    expect(
      screen.getByRole("heading", { name: "Public code activity" }),
    ).toBeInTheDocument();
    expect(screen.getByText("commits")).toBeInTheDocument();
    expect(screen.getByText("active weeks")).toBeInTheDocument();
    expect(screen.getByText("TypeScript · CSS · HTML")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /@jordan/ })).toHaveAttribute(
      "href",
      "https://github.com/jordan",
    );
    expect(screen.queryByText("About")).not.toBeInTheDocument();
    expect(screen.queryByText("Publish a project")).not.toBeInTheDocument();
  });

  it("keeps a genuinely empty record honest and replaces a broken avatar with a monogram", async () => {
    const { container } = renderRecord({
      builder: makeBuilder({
        name: "Jordan Builder",
        avatarUrl: "https://cdn.example/avatar.jpg",
      }),
    });

    const image = container.querySelector("img");
    expect(image).not.toBeNull();
    if (!image) {
      throw new Error("Expected the configured avatar image to render.");
    }
    fireEvent.error(image);
    expect(await screen.findByText("JB")).toBeInTheDocument();
    expect(screen.queryByText("Ship signal")).not.toBeInTheDocument();
    expect(screen.queryByText("About")).not.toBeInTheDocument();
    expect(
      screen.queryByRole("list", { name: "Links" }),
    ).not.toBeInTheDocument();
    expect(screen.queryByText(/Last public activity/)).not.toBeInTheDocument();
  });

  it("shows how old the newest evidence is instead of hiding it", () => {
    renderRecord({
      builder: makeBuilder({ oneLiner: "A real but quiet description." }),
      featuredProject: makeProject({
        lastActiveAt: "2025-01-01T12:00:00.000Z",
      }),
      projectCount: 1,
    });

    expect(
      screen.getByText("A real but quiet description."),
    ).toBeInTheDocument();
    expect(
      screen.getByText(
        /Last public activity: Shipped Neighborhood Tool, over a year ago\. This may be out of date\./,
      ),
    ).toBeInTheDocument();
    expect(
      screen.getByText(
        /Self-reported so far: no vouches or organization credits yet\./,
      ),
    ).toBeInTheDocument();
  });

  it("keeps sparse, low-signal records honest across optional proof fields", () => {
    const stats: PublicGitHubStats = {
      commitActivity: [],
      languages: {},
      totalStars: 0,
      totalForks: 0,
      repoCount: 0,
      topRepos: [],
      recentCommits: [
        {
          message: "Undated import",
          date: "not-a-date",
          repo: "unknown",
          sha: "unknown",
        },
      ],
      releases: [],
      syncedAt: "also-not-a-date",
    };

    renderRecord({
      builder: makeBuilder({
        name: "Solo",
        track: "operator",
        oneLiner: "Builder",
        tags: ["One", "Two", "Three", "Four", "Five", "Six"],
        socialLinks: {
          github: "github.example/jordan",
          website: "not a url",
        },
        githubStats: stats,
      }),
      githubStats: stats,
    });

    expect(screen.getByRole("heading", { name: "Solo" })).toBeInTheDocument();
    expect(screen.getByText("Operator")).toBeInTheDocument();
    expect(screen.getByText("+1")).toBeInTheDocument();
    expect(screen.getByRole("list", { name: "Links" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /GitHub/ })).toHaveAttribute(
      "href",
      "github.example/jordan",
    );
    expect(screen.queryByText("Ship signal")).not.toBeInTheDocument();
    expect(screen.queryByText("About")).not.toBeInTheDocument();
    expect(screen.queryByText("Publish a project")).not.toBeInTheDocument();
  });

  it("demotes a one-repository cadence signal when a project is already featured", () => {
    const stats: PublicGitHubStats = {
      commitActivity: [1, 0, 2],
      languages: {},
      totalStars: 0,
      totalForks: 0,
      repoCount: 1,
      topRepos: [],
      recentCommits: [
        {
          message: "A steady update",
          date: "2026-07-25T12:00:00.000Z",
          repo: "neighborhood-tool",
          sha: "steady123",
        },
      ],
      releases: [],
      syncedAt: "2026-08-24T12:00:00.000Z",
    };

    renderRecord({
      featuredProject: makeProject({ title: "Featured Work" }),
      githubStats: stats,
    });

    expect(
      screen.getByRole("heading", { name: "Cadence" }),
    ).toBeInTheDocument();
    expect(screen.getByText("3 commits")).toBeInTheDocument();
    expect(screen.getByText(/1 repo/)).toBeInTheDocument();
    expect(
      screen.queryByRole("heading", { name: "Public code activity" }),
    ).not.toBeInTheDocument();
  });

  it("renders a minimal project without inventing status, evidence, or freshness", () => {
    renderRecord({
      featuredProject: makeProject({
        title: "Minimal Project",
        description: "",
        privacy: "private",
        proofStatements: [],
        projectUrl: "not-a-url",
        projectUrlStatus: "pending",
        lastActiveAt: new Date("not-a-date"),
      }),
      projectCount: 1,
    });

    expect(screen.getByText("Minimal Project")).toBeInTheDocument();
    expect(
      screen.getByRole("link", { name: "Open Minimal Project" }),
    ).toHaveAttribute("href", "/b/jordan/project-1");
    expect(screen.queryByText("Live work")).not.toBeInTheDocument();
    expect(screen.queryByText("Repository")).not.toBeInTheDocument();
    expect(screen.queryByText(/Shipped .*ago/)).not.toBeInTheDocument();
  });

  it("detaches the owner auth listener when the prompt unmounts", async () => {
    const unsubscribe = vi.fn();
    const subscribeToAuth = vi.fn(async (onUser: (user: null) => void) => {
      onUser(null);
      return unsubscribe;
    });

    const { unmount } = render(
      <OwnerPublishPrompt
        handle="jordan"
        hasAnyProof={false}
        subscribeToAuth={subscribeToAuth}
      />,
    );
    await waitFor(() => expect(subscribeToAuth).toHaveBeenCalledTimes(1));
    await Promise.resolve();
    expect(unsubscribe).not.toHaveBeenCalled();

    unmount();

    expect(unsubscribe).toHaveBeenCalledTimes(1);
  });

  it("detaches a listener that attaches after the prompt already unmounted", async () => {
    const unsubscribe = vi.fn();
    let attach: (detach: () => void) => void = () => undefined;
    const subscribeToAuth = vi.fn(
      () =>
        new Promise<() => void>((resolve) => {
          attach = resolve;
        }),
    );

    const { unmount } = render(
      <OwnerPublishPrompt
        handle="jordan"
        hasAnyProof={false}
        subscribeToAuth={subscribeToAuth}
      />,
    );
    unmount();
    attach(unsubscribe);

    await waitFor(() => expect(unsubscribe).toHaveBeenCalledTimes(1));
  });
});
