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

vi.mock("@/projects/repository", () => ({
  getBuilderProjects: vi.fn(),
}));

vi.mock("@/vouches/vouchService", () => ({
  getVouchesForBuilder: vi.fn(),
}));

vi.mock("@/utils/env", () => ({
  getSiteUrl: vi.fn(() => "https://buffalo.test"),
}));

import { getBuilderProjects } from "@/projects/repository";
import { getBuilderByHandle } from "@/builders/service";
import { getVouchesForBuilder } from "@/vouches/vouchService";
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

interface CapturedImage {
  body: unknown;
  init: { headers?: Record<string, string> };
}

async function og(url: string): Promise<CapturedImage> {
  const response: unknown = await GET(new Request(url), params);
  // SAFETY: next/og is replaced above by a class that records body and init.
  return response as CapturedImage;
}

async function ogText(url: string) {
  return collectText((await og(url)).body);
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
    // The name is typed by the witness, so the card says so.
    expect(text).toContain("Reviewer");
    expect(text).toContain("not confirmed");
    expect(text).toContain("1 Project");
    // A quote, never a count: testimony does not decorate or rank people.
    expect(text).not.toMatch(/\d+ Vouch/);
    expect(text).not.toContain("Link-only project page.");
    expect(text).not.toContain("Hidden project page.");
    expect(text).not.toContain("2 Projects");
  });

  it("keeps public cards publicly cacheable without a token", async () => {
    const response = await og("https://buffalo.test/api/og/builder/jordan");

    expect(getBuilderByHandle).toHaveBeenCalledWith("jordan", undefined);
    expect(response.init.headers?.["Cache-Control"]).toMatch(/^public/);
    expect(response.init.headers).not.toHaveProperty("X-Robots-Tag");
  });

  it("renders a link-only profile card with its share token, privately", async () => {
    // SAFETY: The card reads only these Builder fields.
    const linkBuilder = {
      uid: "builder-1",
      name: "Link Builder",
      handle: "jordan",
      track: "builder",
      tags: [],
      privacy: "link",
      shareToken: "profile-token",
    } as any;
    vi.mocked(getBuilderByHandle).mockImplementation(
      async (_handle, options) =>
        options?.shareToken === "profile-token" ? linkBuilder : null,
    );

    const response = await og(
      "https://buffalo.test/api/og/builder/jordan?token=profile-token",
    );

    expect(getBuilderByHandle).toHaveBeenCalledWith("jordan", {
      shareToken: "profile-token",
    });
    expect(collectText(response.body)).toContain("Link Builder");
    expect(collectText(response.body)).not.toContain("Link-only project page.");
    expect(response.init.headers).toEqual({
      "Cache-Control": "private, no-store",
      "X-Robots-Tag": "noindex, nofollow",
    });
  });

  it("falls back privately when a token does not admit the profile", async () => {
    vi.mocked(getBuilderByHandle).mockResolvedValue(null);

    const response = await og(
      "https://buffalo.test/api/og/builder/jordan?token=wrong-token",
    );

    expect(collectText(response.body)).not.toContain("Jordan Builder");
    expect(response.init.headers?.["Cache-Control"]).toBe("private, no-store");
  });
});
