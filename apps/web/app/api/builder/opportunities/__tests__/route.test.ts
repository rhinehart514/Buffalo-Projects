import { beforeEach, describe, expect, it, vi } from "vitest";

const { builderSpy, projectsSpy, verifySpy } = vi.hoisted(() => ({
  builderSpy: vi.fn(),
  projectsSpy: vi.fn(),
  verifySpy: vi.fn(),
}));

vi.mock("@/middleware/rateLimit", () => ({
  enforceApiRateLimit: vi.fn().mockResolvedValue({ allowed: true }),
}));
vi.mock("@/lib/auth", () => ({ verifyAuth: verifySpy }));
vi.mock("@/services/domainService", () => ({ getBuilder: builderSpy }));
vi.mock("@/projects/repository", () => ({ getBuilderProjects: projectsSpy }));
vi.mock("@/utils/logger", () => ({ logger: { error: vi.fn() } }));

import { GET } from "../route";

import { getPublicJobs } from "@/jobs/publicIndex";

const request = () => new Request("http://localhost/api/builder/opportunities");

describe("GET /api/builder/opportunities", () => {
  beforeEach(() => {
    builderSpy.mockReset();
    projectsSpy.mockReset();
    verifySpy.mockReset();
  });

  it("requires a signed-in builder", async () => {
    verifySpy.mockResolvedValue(null);
    const response = await GET(request());
    expect(response.status).toBe(401);
    expect(projectsSpy).not.toHaveBeenCalled();
  });

  it("reads only the caller's own work and is never cached", async () => {
    const [job] = getPublicJobs();
    verifySpy.mockResolvedValue({ uid: "builder-1" });
    builderSpy.mockResolvedValue({ oneLiner: "", tags: [] });
    projectsSpy.mockResolvedValue([
      { id: "p1", title: job?.title ?? "", description: job?.title ?? "" },
    ]);

    const response = await GET(request());
    const body = (await response.json()) as {
      matches: { projectId: string }[];
      openings: number;
    };

    expect(builderSpy).toHaveBeenCalledWith("builder-1");
    expect(projectsSpy).toHaveBeenCalledWith("builder-1");
    expect(body.openings).toBe(getPublicJobs().length);
    expect(body.matches.every((match) => match.projectId === "p1")).toBe(true);
    expect(response.headers.get("Cache-Control")).toBe("no-store");
  });

  it("fails closed with a server error", async () => {
    verifySpy.mockResolvedValue({ uid: "builder-1" });
    builderSpy.mockRejectedValue(new Error("down"));
    projectsSpy.mockResolvedValue([]);
    const response = await GET(request());
    expect(response.status).toBe(500);
  });
});
