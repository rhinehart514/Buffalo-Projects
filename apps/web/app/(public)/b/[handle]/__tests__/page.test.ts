import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/services/domainService", () => ({
  getBuilderByHandle: vi.fn(),
  getBuilderProjects: vi.fn(),
  getMilestones: vi.fn(),
  getVouchesForBuilder: vi.fn(),
}));

vi.mock("@/services/milestoneService", () => ({
  getMilestones: vi.fn(),
}));

vi.mock("@/services/workEntryService", () => ({
  getWorkEntries: vi.fn(),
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
  getSiteUrl: vi.fn(() => "https://buffalo.test"),
  isDevelopment: vi.fn(() => false),
  isFirebaseEmulatorEnabled: vi.fn(() => false),
}));

import { generateMetadata } from "../page";
import { getBuilderByHandle } from "@/services/domainService";

describe("builder project page metadata", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("does not bypass public privacy checks for metadata", async () => {
    vi.mocked(getBuilderByHandle).mockResolvedValue(null);

    // Missing/private builders throw notFound() from generateMetadata — that
    // is what renders the 404 boundary (with auto-noindex) instead of
    // leaking a soft metadata-only "Not found" on a normal page render.
    await expect(
      generateMetadata({
        params: Promise.resolve({ handle: "jordan" }),
        searchParams: Promise.resolve({ token: "profile-token" }),
      }),
    ).rejects.toThrow();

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
  });
});
