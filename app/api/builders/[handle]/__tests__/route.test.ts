import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/middleware/rateLimit", () => ({
  enforceApiRateLimit: vi.fn().mockResolvedValue({ allowed: true }),
}));

vi.mock("@/services/acceleratorService", () => ({
  getBuilderByHandle: vi.fn(),
  getBuilderProjects: vi.fn(),
}));

import { enforceApiRateLimit } from "@/middleware/rateLimit";
import {
  getBuilderByHandle,
  getBuilderProjects,
} from "@/services/acceleratorService";
import { GET } from "../route";

const params = { params: Promise.resolve({ handle: "jordan" }) };

function request(path = "http://localhost/api/builders/jordan") {
  return new Request(path, { method: "GET" });
}

describe("GET /api/builders/[handle]", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(enforceApiRateLimit).mockResolvedValue({ allowed: true } as any);
    vi.mocked(getBuilderByHandle).mockResolvedValue({
      uid: "builder-1",
      handle: "jordan",
      name: "Jordan Builder",
      privacy: "public",
      track: "builder",
      tags: [],
      mode: "solo",
    } as any);
    vi.mocked(getBuilderProjects).mockResolvedValue([]);
  });

  it("does not expose every link-only project when a profile token is present", async () => {
    vi.mocked(getBuilderByHandle).mockResolvedValue({
      uid: "builder-1",
      handle: "jordan",
      name: "Jordan Builder",
      privacy: "link",
      shareToken: "profile-token",
      track: "builder",
      tags: [],
      mode: "solo",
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
        shareToken: "other-project-token",
      },
    ] as any);

    const res = await GET(
      request("http://localhost/api/builders/jordan?token=profile-token"),
      params,
    );
    const data = (await res.json()) as { projects: Array<{ title: string }> };

    expect(res.status).toBe(200);
    expect(data.projects.map((p) => p.title)).toEqual(["Public Project"]);
  });

  it("exposes only the project matching an exact project token", async () => {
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
        shareToken: "real-token",
      },
      {
        id: "other-link-project",
        title: "Other Link Project",
        privacy: "link",
        shareToken: "other-token",
      },
    ] as any);

    const res = await GET(
      request("http://localhost/api/builders/jordan?token=real-token"),
      params,
    );
    const data = (await res.json()) as { projects: Array<{ title: string }> };

    expect(res.status).toBe(200);
    expect(data.projects.map((p) => p.title)).toEqual([
      "Public Project",
      "Link Project",
    ]);
  });
});
