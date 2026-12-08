import { beforeEach, describe, expect, it, vi } from "vitest";
import type * as ProjectRepositoryModule from "@/projects/repository";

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

// The cards here never render, so their fonts stay offline: ogFonts() falls
// back to Satori's default face.
beforeEach(() => {
  vi.stubGlobal(
    "fetch",
    vi.fn(async () => {
      throw new Error("offline");
    }),
  );
});

vi.mock("@/builders/service", () => ({
  getBuilderByHandle: vi.fn(),
}));

vi.mock("@/projects/repository", async (importActual) => ({
  ...(await importActual<typeof ProjectRepositoryModule>()),
  getProjectById: vi.fn(),
}));

vi.mock("@/utils/env", () => ({
  getSiteUrl: vi.fn(() => "https://buffalo.test"),
}));

import { GET } from "../route";
import { getProjectById } from "@/projects/repository";
import { getBuilderByHandle } from "@/builders/service";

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

type MockOgResponse = {
  body: unknown;
  init: { headers?: Record<string, string> };
};

async function ogResponse(url: string) {
  return (await GET(new Request(url), params)) as unknown as MockOgResponse;
}

function ogText(response: MockOgResponse) {
  return collectText(response.body);
}

function cacheControl(response: MockOgResponse) {
  return response.init.headers?.["Cache-Control"];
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
      builderId: "builder-1",
      title: "Shared Project",
      description: "Private-ish launch proof.",
      privacy: "link",
      shareToken: "real-token",
    } as any);

    const response = await ogResponse(
      "https://buffalo.test/api/og/project/jordan/project-1",
    );
    const text = ogText(response);

    expect(text).toContain("Buffalo Projects");
    expect(text).not.toContain("Shared Project");
    expect(cacheControl(response)).toBe("private, no-store");
  });

  it("renders link-only project details with the exact project token", async () => {
    vi.mocked(getProjectById).mockResolvedValue({
      id: "project-1",
      builderId: "builder-1",
      title: "Shared Project",
      description: "Private-ish launch proof.",
      privacy: "link",
      shareToken: "real-token",
    } as any);

    const response = await ogResponse(
      "https://buffalo.test/api/og/project/jordan/project-1?token=real-token",
    );
    const text = ogText(response);

    expect(text).toContain("Shared Project");
    expect(text).toContain("Jordan Builder");
    expect(cacheControl(response)).toBe("private, no-store");
  });

  it("does not render a private project with its stale former token", async () => {
    vi.mocked(getProjectById).mockResolvedValue({
      id: "project-1",
      builderId: "builder-1",
      title: "Must Stay Private",
      description: "Never disclose this.",
      privacy: "private",
      shareToken: "stale-token",
    } as any);

    const response = await ogResponse(
      "https://buffalo.test/api/og/project/jordan/project-1?token=stale-token",
    );
    const text = ogText(response);

    expect(text).toContain("Buffalo Projects");
    expect(text).not.toContain("Must Stay Private");
    expect(cacheControl(response)).toBe("private, no-store");
  });

  it("keeps legacy profiles with no privacy fields private", async () => {
    vi.mocked(getBuilderByHandle).mockResolvedValue({
      uid: "builder-1",
      name: "Jordan Builder",
      handle: "jordan",
    } as any);
    vi.mocked(getProjectById).mockResolvedValue({
      id: "project-1",
      builderId: "builder-1",
      title: "Legacy Public Project",
      description: "A project on an old profile record.",
      privacy: "public",
    } as any);

    const response = await ogResponse(
      "https://buffalo.test/api/og/project/jordan/project-1",
    );
    const text = ogText(response);

    expect(text).toContain("Buffalo Projects");
    expect(text).not.toContain("Legacy Public Project");
    expect(cacheControl(response)).toBe("private, no-store");
  });

  it("does not attribute an owner-hidden co-owned Project with a valid token", async () => {
    vi.mocked(getProjectById).mockResolvedValue({
      id: "project-1",
      builderId: "storage-owner",
      coOwnerIds: ["builder-1"],
      ownerPageVisible: ["builder-1"],
      ownerPageHidden: ["builder-1"],
      title: "Hidden Shared Project",
      privacy: "link",
      shareToken: "real-token",
    } as any);

    const response = await ogResponse(
      "https://buffalo.test/api/og/project/jordan/project-1?token=real-token",
    );
    const text = ogText(response);

    expect(text).toContain("Buffalo Projects");
    expect(text).not.toContain("Hidden Shared Project");
    expect(cacheControl(response)).toBe("private, no-store");
  });

  it("publicly caches only a fully public tokenless project", async () => {
    vi.mocked(getProjectById).mockResolvedValue({
      id: "project-1",
      builderId: "builder-1",
      title: "Public Project",
      description: "Safe public launch proof.",
      privacy: "public",
    } as any);

    const response = await ogResponse(
      "https://buffalo.test/api/og/project/jordan/project-1",
    );

    expect(ogText(response)).toContain("Public Project");
    expect(cacheControl(response)).toBe(
      "public, s-maxage=86400, stale-while-revalidate=43200",
    );
  });

  it("does not publicly cache a public project when a token parameter is present", async () => {
    vi.mocked(getProjectById).mockResolvedValue({
      id: "project-1",
      builderId: "builder-1",
      title: "Public Project",
      description: "Safe public launch proof.",
      privacy: "public",
    } as any);

    const response = await ogResponse(
      "https://buffalo.test/api/og/project/jordan/project-1?token=revoked-token",
    );

    expect(ogText(response)).toContain("Public Project");
    expect(cacheControl(response)).toBe("private, no-store");
  });
});
