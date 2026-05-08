import { describe, expect, it, vi, beforeEach } from "vitest";

vi.mock("@/services/acceleratorService", () => ({
  getBuilderByHandle: vi.fn(),
  getProjectById: vi.fn(),
  getVouchesForBuilder: vi.fn(),
}));

vi.mock("@/services/workEntryService", () => ({
  getWorkEntries: vi.fn(),
}));

vi.mock("../../ViewTracker", () => ({
  ViewTracker: () => null,
}));

vi.mock("@/utils/env", () => ({
  getSiteUrl: vi.fn(() => "https://buffalo.test"),
  isDevelopment: vi.fn(() => false),
}));

import { generateMetadata } from "../page";
import {
  getBuilderByHandle,
  getProjectById,
} from "@/services/acceleratorService";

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

  it("does not expose private project titles in metadata", async () => {
    vi.mocked(getProjectById).mockResolvedValue({
      id: "project-1",
      title: "Private Project",
      privacy: "private",
      shareToken: "real-token",
    } as any);

    const metadata = await generateMetadata(baseProps);

    expect(metadata.title).toBe("Project Not Found — Buffalo Projects");
  });

  it("allows token-matched link-only project metadata", async () => {
    vi.mocked(getProjectById).mockResolvedValue({
      id: "project-1",
      title: "Shared Project",
      description: "Inspect this proof with a link token.",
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
    expect(metadata.description).toBe("Inspect this proof with a link token.");
  });
});
