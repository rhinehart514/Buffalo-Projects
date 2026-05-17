import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/lib/auth", () => ({
  verifyAuth: vi.fn(),
}));

vi.mock("@/services/launchControlService", () => ({
  createLaunch: vi.fn(),
  getLaunches: vi.fn(),
}));

vi.mock("@/services/projectService", () => ({
  getProject: vi.fn(),
}));

vi.mock("@/utils/logger", () => ({
  logger: {
    error: vi.fn(),
  },
}));

import { POST } from "../route";
import { verifyAuth } from "@/lib/auth";
import { createLaunch } from "@/services/launchControlService";
import { getProject } from "@/services/projectService";

const mockUser = { uid: "builder-1", email: "builder@example.com" };

function makeLaunchRequest(body: Record<string, unknown>) {
  return new Request("http://localhost/api/builder/launches", {
    method: "POST",
    headers: {
      Authorization: "Bearer mock-token",
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      projectId: "project-1",
      goal: "internship",
      status: "ready",
      artifactUrl: "https://buffalo.test/b/jordan/project?token=share-123",
      targetAudience: ["recruiter"],
      ...body,
    }),
  });
}

describe("POST /api/builder/launches", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(verifyAuth).mockResolvedValue(mockUser as any);
    vi.mocked(createLaunch).mockResolvedValue({
      id: "launch-1",
      projectId: "project-1",
      goal: "internship",
    } as any);
  });

  it("rejects launch artifacts for private projects", async () => {
    vi.mocked(getProject).mockResolvedValue({
      id: "project-1",
      builderId: "builder-1",
      title: "Private Packet",
      privacy: "private",
    } as any);

    const res = await POST(makeLaunchRequest({}));
    const data = (await res.json()) as { error?: string };

    expect(res.status).toBe(400);
    expect(data.error).toBe(
      "Project must be link-only or public before sending",
    );
    expect(createLaunch).not.toHaveBeenCalled();
  });

  it("rejects link-only launch artifacts without the share token", async () => {
    vi.mocked(getProject).mockResolvedValue({
      id: "project-1",
      builderId: "builder-1",
      title: "Link Packet",
      privacy: "link",
      shareToken: "share-123",
    } as any);

    const res = await POST(
      makeLaunchRequest({
        artifactUrl: "https://buffalo.test/b/jordan/project",
      }),
    );
    const data = (await res.json()) as { error?: string };

    expect(res.status).toBe(400);
    expect(data.error).toBe(
      "Link-only sends must include the project share token",
    );
    expect(createLaunch).not.toHaveBeenCalled();
  });

  it("creates a launch artifact for a link-only packet with its share token", async () => {
    vi.mocked(getProject).mockResolvedValue({
      id: "project-1",
      builderId: "builder-1",
      title: "Link Packet",
      privacy: "link",
      shareToken: "share-123",
    } as any);

    const res = await POST(makeLaunchRequest({}));
    const data = (await res.json()) as { launch?: { id: string } };

    expect(res.status).toBe(201);
    expect(createLaunch).toHaveBeenCalledWith(
      "builder-1",
      expect.objectContaining({
        projectId: "project-1",
        goal: "internship",
        artifactUrl: "https://buffalo.test/b/jordan/project?token=share-123",
      }),
    );
    expect(data.launch).toEqual(expect.objectContaining({ id: "launch-1" }));
  });

  it("allows draft launch goals without an artifact URL", async () => {
    vi.mocked(getProject).mockResolvedValue({
      id: "project-1",
      builderId: "builder-1",
      title: "Draft Packet",
      privacy: "private",
    } as any);

    const res = await POST(
      makeLaunchRequest({
        status: "draft",
        artifactUrl: undefined,
      }),
    );

    expect(res.status).toBe(201);
    expect(createLaunch).toHaveBeenCalledWith(
      "builder-1",
      expect.objectContaining({
        projectId: "project-1",
        status: "draft",
        artifactUrl: undefined,
      }),
    );
  });
});
