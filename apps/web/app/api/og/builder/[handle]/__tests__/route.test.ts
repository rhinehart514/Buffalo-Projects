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
}));

vi.mock("@/projects/repository", () => ({
  getBuilderProjects: vi.fn(),
}));

vi.mock("@/services/vouchService", () => ({
  getVouchesForBuilder: vi.fn(),
}));

vi.mock("@/utils/env", () => ({
  getSiteUrl: vi.fn(() => "https://buffalo.test"),
}));

import { getBuilderProjects } from "@/projects/repository";
import { getBuilderByHandle } from "@/services/domainService";
import { getVouchesForBuilder } from "@/services/vouchService";
import { GET } from "../route";

const params = {
  params: Promise.resolve({ handle: "jordan" }),
};
const completedAt = new Date("2026-05-12T12:00:00.000Z");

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

describe("GET /api/og/builder/[handle]", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(getBuilderByHandle).mockResolvedValue({
      uid: "builder-1",
      name: "Jordan Builder",
      handle: "jordan",
      oneLiner: "Shipping inspectable proof.",
      track: "builder",
      tags: [],
      privacy: "public",
    } as any);
    vi.mocked(getBuilderProjects).mockResolvedValue([
      {
        id: "public-project",
        title: "Public Project",
        privacy: "public",
      },
      {
        id: "link-project",
        title: "Link Project",
        privacy: "link",
        shareToken: "link-token",
      },
      {
        id: "hidden-project",
        title: "Hidden Shared Project",
        privacy: "public",
        ownerPageHidden: ["builder-1"],
      },
    ] as any);
    vi.mocked(getVouchesForBuilder).mockResolvedValue([
      {
        id: "public-vouch",
        builderId: "builder-1",
        projectId: "public-project",
        token: "public-token",
        authorName: "Reviewer",
        authorRole: "Lead",
        text: "Public project page.",
        completedAt,
        createdAt: completedAt,
      },
      {
        id: "link-vouch",
        builderId: "builder-1",
        projectId: "link-project",
        token: "link-token",
        authorName: "Client",
        authorRole: "Sponsor",
        text: "Link-only project page.",
        completedAt,
        createdAt: completedAt,
      },
      {
        id: "hidden-vouch",
        builderId: "builder-1",
        projectId: "hidden-project",
        token: "hidden-token",
        authorName: "Hidden Reviewer",
        authorRole: "Lead",
        text: "Hidden project page.",
        completedAt,
        createdAt: completedAt,
      },
    ] as any);
  });

  it("does not render link-only or builder-hidden project counts or vouch quotes on the public builder card", async () => {
    const text = await ogText("https://buffalo.test/api/og/builder/jordan");

    expect(text).toContain("Jordan Builder");
    expect(text).toContain("Public project page.");
    expect(text).toContain("1 Project");
    expect(text).toContain("1 Vouch");
    expect(text).not.toContain("Link-only project page.");
    expect(text).not.toContain("Hidden project page.");
    expect(text).not.toContain("2 Projects");
    expect(text).not.toContain("2 Vouches");
  });
});
