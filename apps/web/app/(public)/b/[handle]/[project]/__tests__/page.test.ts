import { describe, expect, it, vi, beforeEach } from "vitest";
import type * as ProjectRepositoryModule from "@/projects/repository";

vi.mock("@/services/domainService", () => ({
  getBuilderByHandle: vi.fn(),
  getProjectOwnerCredits: vi.fn(async () => []),
}));

// oxlint-disable-next-line anti-slop/no-module-mocking -- The route test isolates the canonical persistence boundary.
vi.mock("@/projects/repository", async (importActual) => ({
  ...(await importActual<typeof ProjectRepositoryModule>()),
  getProjectById: vi.fn(),
}));

// oxlint-disable-next-line anti-slop/no-module-mocking -- The route test isolates the canonical Vouch boundary.
vi.mock("@/services/vouchService", () => ({
  getVouchesForBuilder: vi.fn(),
}));

vi.mock("@/services/workEntryService", () => ({
  getWorkEntries: vi.fn(),
  getPublicWorkLog: vi.fn(),
}));

vi.mock("@/utils/env", () => ({
  getSiteUrl: vi.fn(() => "https://buffalo.test"),
  isDevelopment: vi.fn(() => false),
}));

import ProjectDetailPage, { generateMetadata } from "../page";
import { getProjectById } from "@/projects/repository";
import { getBuilderByHandle } from "@/services/domainService";
import { getVouchesForBuilder } from "@/services/vouchService";
import { getWorkEntries } from "@/services/workEntryService";

const baseProps = {
  params: Promise.resolve({ handle: "jordan", project: "project-1" }),
  searchParams: Promise.resolve({}),
};

function mockPublicProject() {
  vi.mocked(getBuilderByHandle).mockResolvedValue({
    uid: "builder-1",
    name: "Jordan Builder",
    handle: "jordan",
    privacy: "public",
  } as any);
  vi.mocked(getProjectById).mockResolvedValue({
    id: "project-1",
    builderId: "builder-1",
    title: "Public Project",
    privacy: "public",
  } as any);
}

describe("project page metadata", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(getBuilderByHandle).mockResolvedValue({
      uid: "builder-1",
      name: "Jordan Builder",
      handle: "jordan",
    } as any);
  });

  it("keeps legacy profiles with no privacy fields private", async () => {
    vi.mocked(getProjectById).mockResolvedValue({
      id: "project-1",
      builderId: "builder-1",
      title: "Legacy Public Project",
      description: "A project on an old profile record.",
      privacy: "public",
    } as any);

    const metadata = await generateMetadata(baseProps);

    expect(metadata.title).toBe("Project Not Found — Buffalo Projects");
  });

  it("allows token-matched link-only project metadata", async () => {
    vi.mocked(getProjectById).mockResolvedValue({
      id: "project-1",
      builderId: "builder-1",
      title: "Shared Project",
      description: "Inspect this project with a link token.",
      privacy: "link",
      shareToken: "real-token",
    } as any);

    const metadata = await generateMetadata({
      params: Promise.resolve({ handle: "jordan", project: "project-1" }),
      searchParams: Promise.resolve({ token: "real-token" }),
    });

    expect(metadata.title).toBe(
      "Shared Project — Jordan Builder — Buffalo Projects",
    );
    expect(metadata.description).toBe(
      "Inspect this project with a link token.",
    );
    expect(metadata.openGraph?.url).toBe(
      "https://buffalo.test/b/jordan/project-1?token=real-token",
    );
    expect((metadata.openGraph?.images as string[])?.[0]).toBe(
      "https://buffalo.test/api/og/project/jordan/project-1?token=real-token",
    );
    expect(metadata.robots).toEqual({ index: false, follow: false });
  });

  it("does not revive private metadata or content with a stale former token", async () => {
    vi.mocked(getBuilderByHandle).mockResolvedValue({
      uid: "builder-1",
      name: "Jordan Builder",
      handle: "jordan",
      privacy: "public",
    } as any);
    vi.mocked(getProjectById).mockResolvedValue({
      id: "project-stale",
      builderId: "builder-1",
      title: "Must Stay Private",
      description: "Never disclose this.",
      privacy: "private",
      shareToken: "stale-token",
    } as any);
    const props = {
      params: Promise.resolve({ handle: "jordan", project: "project-stale" }),
      searchParams: Promise.resolve({ token: "stale-token" }),
    };

    const metadata = await generateMetadata(props);

    expect(metadata.title).toBe("Project Not Found — Buffalo Projects");
    await expect(ProjectDetailPage(props)).rejects.toThrow();
  });

  it("does not expose public project metadata when the profile is private", async () => {
    vi.mocked(getBuilderByHandle).mockResolvedValue({
      uid: "builder-1",
      name: "Jordan Builder",
      handle: "jordan",
      privacy: "private",
    } as any);
    vi.mocked(getProjectById).mockResolvedValue({
      id: "project-1",
      builderId: "builder-1",
      title: "Public Project Behind Private Profile",
      privacy: "public",
    } as any);

    const metadata = await generateMetadata(baseProps);

    expect(metadata.title).toBe("Project Not Found — Buffalo Projects");
  });

  it("allows an exact project token even when the profile is private", async () => {
    vi.mocked(getBuilderByHandle).mockResolvedValue({
      uid: "builder-1",
      name: "Jordan Builder",
      handle: "jordan",
      privacy: "private",
    } as any);
    vi.mocked(getProjectById).mockResolvedValue({
      id: "project-1",
      builderId: "builder-1",
      title: "Shared Private Profile Project",
      description: "A project-specific project page.",
      privacy: "link",
      shareToken: "project-token",
    } as any);

    const metadata = await generateMetadata({
      params: Promise.resolve({ handle: "jordan", project: "project-1" }),
      searchParams: Promise.resolve({ token: "project-token" }),
    });

    expect(metadata.title).toBe(
      "Shared Private Profile Project — Jordan Builder — Buffalo Projects",
    );
    expect(metadata.openGraph?.url).toBe(
      "https://buffalo.test/b/jordan/project-1?token=project-token",
    );
  });

  it("requires a profile token for public projects on link-only profiles", async () => {
    vi.mocked(getBuilderByHandle).mockResolvedValue({
      uid: "builder-1",
      name: "Jordan Builder",
      handle: "jordan",
      privacy: "link",
      shareToken: "profile-token",
    } as any);
    vi.mocked(getProjectById).mockResolvedValue({
      id: "project-1",
      builderId: "builder-1",
      title: "Profile Token Project",
      privacy: "public",
    } as any);

    const blocked = await generateMetadata(baseProps);
    expect(blocked.title).toBe("Project Not Found — Buffalo Projects");

    const allowed = await generateMetadata({
      params: Promise.resolve({ handle: "jordan", project: "project-1" }),
      searchParams: Promise.resolve({ token: "profile-token" }),
    });
    expect(allowed.title).toBe(
      "Profile Token Project — Jordan Builder — Buffalo Projects",
    );
    expect(allowed.openGraph?.url).toBe(
      "https://buffalo.test/b/jordan/project-1?token=profile-token",
    );
  });

  it("does not attribute an owner-hidden co-owned Project even with its token", async () => {
    vi.mocked(getProjectById).mockResolvedValue({
      id: "project-1",
      builderId: "storage-owner",
      coOwnerIds: ["builder-1"],
      ownerPageVisible: ["builder-1"],
      ownerPageHidden: ["builder-1"],
      title: "Hidden Shared Project",
      privacy: "link",
      shareToken: "project-token",
    } as any);
    const props = {
      params: Promise.resolve({ handle: "jordan", project: "project-1" }),
      searchParams: Promise.resolve({ token: "project-token" }),
    };

    const metadata = await generateMetadata(props);

    expect(metadata.title).toBe("Project Not Found — Buffalo Projects");
    await expect(ProjectDetailPage(props)).rejects.toThrow();
  });
});

describe("project page aggregates", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockPublicProject();
  });

  it.each([
    ["vouch", getVouchesForBuilder, getWorkEntries],
    ["work-entry", getWorkEntries, getVouchesForBuilder],
  ])(
    "propagates a %s read failure instead of rendering false emptiness",
    async (_label, failingRead, successfulRead) => {
      vi.mocked(failingRead).mockRejectedValue(
        new Error("aggregate unavailable"),
      );
      vi.mocked(successfulRead).mockResolvedValue([]);

      await expect(ProjectDetailPage(baseProps)).rejects.toThrow(
        "Public Project record is temporarily unavailable",
      );
    },
  );

  it("renders genuine empty aggregates as empty", async () => {
    vi.mocked(getVouchesForBuilder).mockResolvedValue([]);
    vi.mocked(getWorkEntries).mockResolvedValue([]);

    const result = await ProjectDetailPage(baseProps);
    const children = (result as { props: { children: unknown[] } }).props
      .children;
    const projectPage = children[1] as {
      props: { vouches: unknown[]; workEntries: unknown[] };
    };

    expect(projectPage.props.vouches).toEqual([]);
    expect(projectPage.props.workEntries).toEqual([]);
  });
});
