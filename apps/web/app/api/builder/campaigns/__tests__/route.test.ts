import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/lib/auth", () => ({
  verifyAuth: vi.fn(),
}));

vi.mock("@/services/launchControlService", () => ({
  createCampaign: vi.fn(),
  getCampaigns: vi.fn(),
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
import { createCampaign, getLaunches } from "@/services/launchControlService";
import { getProject } from "@/services/projectService";

const mockUser = { uid: "builder-1", email: "builder@example.com" };

function makeCampaignRequest(body: Record<string, unknown>) {
  return new Request("http://localhost/api/builder/campaigns", {
    method: "POST",
    headers: {
      Authorization: "Bearer mock-token",
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      launchId: "launch-1",
      projectId: "project-1",
      channel: "direct",
      target: "first reviewer",
      message: "Please review this project page.",
      artifactUrl: "https://buffalo.test/b/jordan/project?token=share-123",
      ...body,
    }),
  });
}

describe("POST /api/builder/campaigns", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(verifyAuth).mockResolvedValue(mockUser as any);
    vi.mocked(getLaunches).mockResolvedValue([
      {
        id: "launch-1",
        builderId: "builder-1",
        projectId: "project-1",
        goal: "internship",
      },
    ] as any);
    vi.mocked(createCampaign).mockResolvedValue({
      id: "campaign-1",
      trackingUrl: "https://buffalo.test/t/campaign-1",
    } as any);
  });

  it("rejects tracked sends for private projects", async () => {
    vi.mocked(getProject).mockResolvedValue({
      id: "project-1",
      builderId: "builder-1",
      title: "Private Packet",
      privacy: "private",
    } as any);

    const res = await POST(makeCampaignRequest({}));
    const data = (await res.json()) as { error?: string };

    expect(res.status).toBe(400);
    expect(data.error).toBe(
      "Project must be link-only or public before sending",
    );
    expect(createCampaign).not.toHaveBeenCalled();
  });

  it("rejects link-only sends that omit the share token", async () => {
    vi.mocked(getProject).mockResolvedValue({
      id: "project-1",
      builderId: "builder-1",
      title: "Link Packet",
      privacy: "link",
      shareToken: "share-123",
    } as any);

    const res = await POST(
      makeCampaignRequest({
        artifactUrl: "https://buffalo.test/b/jordan/project",
      }),
    );
    const data = (await res.json()) as { error?: string };

    expect(res.status).toBe(400);
    expect(data.error).toBe(
      "Link-only sends must include the project share token",
    );
    expect(createCampaign).not.toHaveBeenCalled();
  });

  it("creates a tracked send for a link-only packet with its share token", async () => {
    vi.mocked(getProject).mockResolvedValue({
      id: "project-1",
      builderId: "builder-1",
      title: "Link Packet",
      privacy: "link",
      shareToken: "share-123",
    } as any);

    const res = await POST(makeCampaignRequest({}));
    const data = (await res.json()) as { campaign?: { id: string } };

    expect(res.status).toBe(201);
    expect(createCampaign).toHaveBeenCalledWith(
      "builder-1",
      expect.objectContaining({
        projectId: "project-1",
        launchId: "launch-1",
        artifactUrl: "https://buffalo.test/b/jordan/project?token=share-123",
      }),
    );
    expect(data.campaign).toEqual(
      expect.objectContaining({ id: "campaign-1" }),
    );
  });
});
