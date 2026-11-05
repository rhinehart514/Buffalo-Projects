// @vitest-environment node
import { afterAll, beforeEach, describe, expect, it, vi } from "vitest";

import { BuildConflict, BuildForbidden } from "@/lib/operationErrors";
import * as engagements from "@/projectEngagements/service";
import { jsonRequest, stubBuildRouteAccess } from "@/test/buildRouteAccess";

const access = stubBuildRouteAccess();
const owned = vi
  .spyOn(engagements, "listOwnedEngagements")
  .mockResolvedValue([]);
const forProject = vi
  .spyOn(engagements, "listProjectEngagements")
  .mockResolvedValue([]);
const execute = vi.spyOn(engagements, "executeBuilderEngagement");
const { GET, POST } = await import("./route");
const url = "https://buffaloprojects.com/api/building/engagements";
const deliver = JSON.stringify({
  action: "deliver",
  id: "engagement-1",
  expectedRevision: 2,
  text: "Ready for review",
  url: "https://example.org/result",
});

beforeEach(() => vi.clearAllMocks());
afterAll(() => vi.restoreAllMocks());

describe("/api/building/engagements", () => {
  it("requires a builder session", async () => {
    access.subject.mockResolvedValueOnce(null);
    expect((await GET(new Request(url))).status).toBe(401);
    access.subject.mockResolvedValueOnce(null);
    expect((await POST(jsonRequest(url, deliver))).status).toBe(401);
    expect(execute).not.toHaveBeenCalled();
  });

  it("lists owned engagements or one Project's engagements", async () => {
    expect((await GET(new Request(url))).status).toBe(200);
    expect(owned).toHaveBeenCalledWith("builder-1");
    const response = await GET(
      new Request(`${url}?ownerId=owner-1&projectId=p1`),
    );
    expect(response.status).toBe(200);
    expect(forProject).toHaveBeenCalledWith("builder-1", {
      ownerId: "owner-1",
      projectId: "p1",
    });
    expect((await GET(new Request(`${url}?ownerId=owner-1`))).status).toBe(400);
    forProject.mockRejectedValueOnce(new BuildForbidden());
    expect(
      (await GET(new Request(`${url}?ownerId=owner-1&projectId=p1`))).status,
    ).toBe(403);
  });

  it("executes commands and maps conflicts and invalid bodies", async () => {
    // SAFETY: the route only serializes the service result; its shape is the service's contract.
    execute.mockResolvedValueOnce({ id: "engagement-1" } as never);
    const response = await POST(jsonRequest(url, deliver));
    expect(response.status).toBe(200);
    expect(execute).toHaveBeenCalledWith(
      "builder-1",
      expect.objectContaining({ action: "deliver", id: "engagement-1" }),
    );
    execute.mockRejectedValueOnce(new BuildConflict("changed"));
    expect((await POST(jsonRequest(url, deliver))).status).toBe(409);
    expect(
      (
        await POST(
          jsonRequest(
            url,
            JSON.stringify({ action: "accept", id: "x", expectedRevision: 1 }),
          ),
        )
      ).status,
    ).toBe(400);
  });
});
