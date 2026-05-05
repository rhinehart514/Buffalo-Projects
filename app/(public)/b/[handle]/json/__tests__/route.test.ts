import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/services/acceleratorService", () => ({
  getBuilderByHandle: vi.fn(),
  getBuilderProjects: vi.fn(),
  getVouchesForBuilder: vi.fn(),
}));

vi.mock("@/services/workEntryService", () => ({
  getWorkEntries: vi.fn(),
}));

vi.mock("@/utils/env", () => ({
  getSiteUrl: vi.fn(() => "https://buffalo.test"),
}));

import { GET } from "../route";
import {
  getBuilderByHandle,
  getBuilderProjects,
  getVouchesForBuilder,
} from "@/services/acceleratorService";
import { getWorkEntries } from "@/services/workEntryService";

const params = { params: Promise.resolve({ handle: "jordan" }) };

describe("GET /b/[handle]/json", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(getBuilderByHandle).mockResolvedValue({
      uid: "builder-1",
      name: "Jordan Builder",
      handle: "jordan",
      track: "builder",
      tags: [],
    } as any);
    vi.mocked(getVouchesForBuilder).mockResolvedValue([]);
    vi.mocked(getWorkEntries).mockResolvedValue([]);
  });

  it("does not expose private projects for an arbitrary token", async () => {
    vi.mocked(getBuilderProjects).mockResolvedValue([
      {
        id: "public-project",
        title: "Public Project",
        privacy: "public",
      },
      {
        id: "private-project",
        title: "Private Project",
        privacy: "private",
        shareToken: "real-token",
      },
    ] as any);

    const res = await GET(
      new Request("https://buffalo.test/b/jordan/json?token=random"),
      params,
    );
    const data = (await res.json()) as {
      projects: Array<{ title: string }>;
    };

    expect(res.status).toBe(200);
    expect(data.projects.map((p) => p.title)).toEqual(["Public Project"]);
  });

  it("exposes only the private project matching a real share token", async () => {
    vi.mocked(getBuilderProjects).mockResolvedValue([
      {
        id: "private-project",
        title: "Private Project",
        privacy: "private",
        shareToken: "real-token",
      },
      {
        id: "other-private-project",
        title: "Other Private Project",
        privacy: "private",
        shareToken: "other-token",
      },
    ] as any);

    const res = await GET(
      new Request("https://buffalo.test/b/jordan/json?token=real-token"),
      params,
    );
    const data = (await res.json()) as {
      projects: Array<{ title: string }>;
    };

    expect(res.status).toBe(200);
    expect(data.projects.map((p) => p.title)).toEqual(["Private Project"]);
  });

  it("keeps link-only projects hidden unless their token is present", async () => {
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
    ] as any);

    const publicRes = await GET(
      new Request("https://buffalo.test/b/jordan/json"),
      params,
    );
    const publicData = (await publicRes.json()) as {
      projects: Array<{ title: string }>;
    };

    expect(publicData.projects.map((p) => p.title)).toEqual(["Public Project"]);

    const linkRes = await GET(
      new Request("https://buffalo.test/b/jordan/json?token=link-token"),
      params,
    );
    const linkData = (await linkRes.json()) as {
      projects: Array<{ title: string }>;
    };

    expect(linkRes.status).toBe(200);
    expect(linkData.projects.map((p) => p.title)).toEqual([
      "Public Project",
      "Link Project",
    ]);
  });
});
