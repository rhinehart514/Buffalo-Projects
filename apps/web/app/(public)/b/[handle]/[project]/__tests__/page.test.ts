import { describe, expect, it, vi, beforeEach } from "vitest";

vi.mock("@/services/domainService", () => ({
  getBuilderByHandle: vi.fn(),
  getProjectById: vi.fn(),
  getVouchesForBuilder: vi.fn(),
}));

vi.mock("@/services/workEntryService", () => ({
  getWorkEntries: vi.fn(),
}));

vi.mock("@/utils/env", () => ({
  getSiteUrl: vi.fn(() => "https://buffalo.test"),
  isDevelopment: vi.fn(() => false),
}));

import ProjectDetailPage, { generateMetadata } from "../page";
import { getBuilderByHandle, getProjectById } from "@/services/domainService";

const baseProps = {
  params: Promise.resolve({ handle: "jordan", project: "project-1" }),
  searchParams: Promise.resolve({}),
};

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
});
