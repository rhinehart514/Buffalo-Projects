import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/services/domainService", () => ({
  getBuilderByHandle: vi.fn(),
  getProjectOwnerCredits: vi.fn(async () => []),
}));

// oxlint-disable-next-line anti-slop/no-module-mocking -- The page test isolates the canonical persistence boundary.
vi.mock("@/projects/repository", () => ({
  getBuilderProjects: vi.fn(),
  getProjectById: vi.fn(),
  isProjectVisibleOnBuilderPage: vi.fn(() => true),
}));

// oxlint-disable-next-line anti-slop/no-module-mocking -- The page test isolates the canonical Vouch boundary.
vi.mock("@/services/vouchService", () => ({
  getVouchesForBuilder: vi.fn(),
}));

vi.mock("@/services/workEntryService", () => ({
  getPublicWorkLog: vi.fn(),
  getWorkEntries: vi.fn(),
  resolveVisibleProjectIds: vi.fn(() => new Set()),
}));

vi.mock("@/utils/env", () => ({
  getFirebaseConfig: vi.fn(() => ({
    apiKey: "test-api-key",
    appId: "test-app-id",
    authDomain: "test.firebaseapp.com",
    messagingSenderId: "123456789",
    projectId: "test-project",
    storageBucket: "test.appspot.com",
  })),
  getEnvVar: vi.fn(() => undefined),
  getSiteUrl: vi.fn(() => "https://buffalo.test"),
  isDevelopment: vi.fn(() => false),
  isFirebaseEmulatorEnabled: vi.fn(() => false),
}));

import BuilderProofPage, { generateMetadata } from "../page";
import { getBuilderProjects } from "@/projects/repository";
import { getBuilderByHandle } from "@/services/domainService";
import { getVouchesForBuilder } from "@/services/vouchService";
import { getPublicWorkLog } from "@/services/workEntryService";

describe("builder project page metadata", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(getPublicWorkLog).mockResolvedValue([]);
  });

  it("does not bypass public privacy checks for metadata", async () => {
    vi.mocked(getBuilderByHandle).mockResolvedValue(null);

    const metadata = await generateMetadata({
      params: Promise.resolve({ handle: "jordan" }),
      searchParams: Promise.resolve({ token: "profile-token" }),
    });

    expect(metadata).toEqual({
      title: "Page not found",
      robots: { index: false, follow: false },
    });

    expect(getBuilderByHandle).toHaveBeenCalledWith("jordan", {
      shareToken: "profile-token",
    });
    expect(vi.mocked(getBuilderByHandle).mock.calls[0]?.[1]).not.toHaveProperty(
      "includePrivate",
    );
  });

  it("preserves a valid profile token in machine-readable metadata", async () => {
    vi.mocked(getBuilderByHandle).mockResolvedValue({
      uid: "builder-1",
      name: "Jordan Builder",
      handle: "jordan",
      privacy: "link",
      shareToken: "profile-token",
      oneLiner: "Turns messy launches into project pages.",
    } as any);

    const metadata = await generateMetadata({
      params: Promise.resolve({ handle: "jordan" }),
      searchParams: Promise.resolve({ token: "profile-token" }),
    });

    expect(metadata.openGraph?.url).toBe(
      "https://buffalo.test/b/jordan?token=profile-token",
    );
    expect(metadata.alternates?.types?.["application/json"]).toBe(
      "https://buffalo.test/b/jordan/json?token=profile-token",
    );
    expect(metadata.robots).toEqual({ index: false, follow: false });
    expect(metadata.openGraph?.images).toEqual([
      "https://buffalo.test/api/og/builder/jordan?token=profile-token",
    ]);
  });

  it("propagates a public work-log outage instead of rendering valid emptiness", async () => {
    vi.mocked(getBuilderByHandle).mockResolvedValue({
      uid: "builder-outage",
      name: "Outage Builder",
      handle: "outage-builder",
      privacy: "public",
      tags: [],
    } as any);
    vi.mocked(getBuilderProjects).mockResolvedValue([]);
    vi.mocked(getVouchesForBuilder).mockResolvedValue([]);
    vi.mocked(getPublicWorkLog).mockRejectedValue(
      new Error("work log unavailable"),
    );

    await expect(
      BuilderProofPage({
        params: Promise.resolve({ handle: "outage-builder" }),
        searchParams: Promise.resolve({}),
      }),
    ).rejects.toThrow("Public Builder record is temporarily unavailable");
  });

  it("propagates an aggregate outage instead of rendering an empty record", async () => {
    vi.mocked(getBuilderByHandle).mockResolvedValue({
      uid: "builder-project-outage",
      name: "Project Outage Builder",
      handle: "project-outage-builder",
      privacy: "public",
      tags: [],
    } as any);
    vi.mocked(getVouchesForBuilder).mockResolvedValue([]);
    vi.mocked(getBuilderProjects).mockRejectedValue(
      new Error("projects unavailable"),
    );

    await expect(
      BuilderProofPage({
        params: Promise.resolve({ handle: "project-outage-builder" }),
        searchParams: Promise.resolve({}),
      }),
    ).rejects.toThrow("Public Builder record is temporarily unavailable");

    expect(getPublicWorkLog).not.toHaveBeenCalled();
  });
});
