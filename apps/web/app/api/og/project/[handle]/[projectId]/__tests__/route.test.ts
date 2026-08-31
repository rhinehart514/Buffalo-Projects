import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("next/og", () => ({
  ImageResponse: class MockImageResponse {
    body: unknown;
    init: unknown;

    constructor(body: unknown, init: unknown) {
      this.body = body;
      this.init = init;
    }
  },
}));

vi.mock("@/services/domainService", () => ({
  getBuilderByHandle: vi.fn(),
  getProjectById: vi.fn(),
}));

vi.mock("@/utils/env", () => ({
  getSiteUrl: vi.fn(() => "https://buffalo.test"),
}));

import { GET } from "../route";
import { getBuilderByHandle, getProjectById } from "@/services/domainService";

const params = {
  params: Promise.resolve({ handle: "jordan", projectId: "project-1" }),
};

function collectText(node: unknown): string {
  if (node === null || node === undefined || typeof node === "boolean") {
    return "";
  }
  if (typeof node === "string" || typeof node === "number") {
    return String(node);
  }
  if (Array.isArray(node)) {
    return node.map(collectText).join(" ");
  }
  if (typeof node === "object" && "props" in node) {
    return collectText(
      (node as { props?: { children?: unknown } }).props?.children,
    );
  }
  return "";
}

async function ogText(url: string) {
  const response = await GET(new Request(url), params);
  return collectText((response as unknown as { body: unknown }).body);
}

describe("GET /api/og/project/[handle]/[projectId]", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(getBuilderByHandle).mockResolvedValue({
      uid: "builder-1",
      name: "Jordan Builder",
      handle: "jordan",
      privacy: "public",
    } as any);
  });

  it("does not render link-only project details without the exact token", async () => {
    vi.mocked(getProjectById).mockResolvedValue({
      id: "project-1",
      title: "Shared Project",
      description: "Private-ish launch proof.",
      privacy: "link",
      shareToken: "real-token",
    } as any);

    const text = await ogText(
      "https://buffalo.test/api/og/project/jordan/project-1",
    );

    expect(text).toContain("Buffalo Projects");
    expect(text).not.toContain("Shared Project");
  });

  it("renders link-only project details with the exact project token", async () => {
    vi.mocked(getProjectById).mockResolvedValue({
      id: "project-1",
      title: "Shared Project",
      description: "Private-ish launch proof.",
      privacy: "link",
      shareToken: "real-token",
    } as any);

    const text = await ogText(
      "https://buffalo.test/api/og/project/jordan/project-1?token=real-token",
    );

    expect(text).toContain("Shared Project");
    expect(text).toContain("Jordan Builder");
  });

  it("does not render a private project with its stale former token", async () => {
    vi.mocked(getProjectById).mockResolvedValue({
      id: "project-1",
      title: "Must Stay Private",
      description: "Never disclose this.",
      privacy: "private",
      shareToken: "stale-token",
    } as any);

    const text = await ogText(
      "https://buffalo.test/api/og/project/jordan/project-1?token=stale-token",
    );

    expect(text).toContain("Buffalo Projects");
    expect(text).not.toContain("Must Stay Private");
  });

  it("keeps legacy profiles with no privacy fields private", async () => {
    vi.mocked(getBuilderByHandle).mockResolvedValue({
      uid: "builder-1",
      name: "Jordan Builder",
      handle: "jordan",
    } as any);
    vi.mocked(getProjectById).mockResolvedValue({
      id: "project-1",
      title: "Legacy Public Project",
      description: "A project on an old profile record.",
      privacy: "public",
    } as any);

    const text = await ogText(
      "https://buffalo.test/api/og/project/jordan/project-1",
    );

    expect(text).toContain("Buffalo Projects");
    expect(text).not.toContain("Legacy Public Project");
  });
});
