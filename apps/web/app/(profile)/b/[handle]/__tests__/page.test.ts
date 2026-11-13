import { beforeEach, describe, expect, it, vi } from "vitest";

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

import { createBuilderProofPage } from "@/profile/public/builderPage";
import {
  resolvePublicBuilderRecord,
  type PublicBuilderReadDependencies,
} from "@/composition/publicBuilderReads";

const getBuilderByHandle = vi.fn<PublicBuilderReadDependencies["getBuilder"]>();
const getBuilderProjects =
  vi.fn<PublicBuilderReadDependencies["getProjects"]>();
const getVouchesForBuilder =
  vi.fn<PublicBuilderReadDependencies["getVouches"]>();
const getPublicWorkLog =
  vi.fn<PublicBuilderReadDependencies["getPublicWork"]>();
const dependencies: PublicBuilderReadDependencies = {
  getBuilder: getBuilderByHandle,
  getProjects: getBuilderProjects,
  getProject: vi.fn(),
  getVouches: getVouchesForBuilder,
  getPublicWork: getPublicWorkLog,
  getProjectWork: vi.fn(),
  getOwnerCredits: vi.fn(async () => []),
  getOrganizationCredits: vi.fn(async () => []),
  getShownSkills: vi.fn(async () => []),
};
const resolveRetiredHandle = vi.fn(async (): Promise<string | null> => null);
const { BuilderProofPage, generateMetadata } = createBuilderProofPage(
  (input) => resolvePublicBuilderRecord(input, dependencies),
  resolveRetiredHandle,
);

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

  it("redirects a retired handle to the owner's current handle", async () => {
    vi.mocked(getBuilderByHandle).mockResolvedValue(null);
    resolveRetiredHandle.mockResolvedValueOnce("new-handle");

    await expect(
      BuilderProofPage({
        params: Promise.resolve({ handle: "old-handle" }),
        searchParams: Promise.resolve({ token: "profile-token" }),
      }),
    ).rejects.toMatchObject({
      digest: expect.stringContaining("/b/new-handle?token=profile-token"),
    });
    expect(resolveRetiredHandle).toHaveBeenCalledWith("old-handle", {
      shareToken: "profile-token",
    });
  });

  it("404s an unknown handle that was never retired", async () => {
    vi.mocked(getBuilderByHandle).mockResolvedValue(null);

    await expect(
      BuilderProofPage({
        params: Promise.resolve({ handle: "nobody" }),
        searchParams: Promise.resolve({}),
      }),
    ).rejects.toMatchObject({
      digest: expect.stringContaining("NEXT_HTTP_ERROR_FALLBACK;404"),
    });
  });
});
