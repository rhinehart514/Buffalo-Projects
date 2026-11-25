// @vitest-environment node
import { afterAll, beforeEach, describe, expect, it, vi } from "vitest";

import { BuildConflict, BuildForbidden } from "@/lib/operationErrors";
import * as invalidation from "@/organizations/invalidation";
import * as engagements from "@/projectEngagements/service";
import { jsonRequest, stubBuildRouteAccess } from "@/test/buildRouteAccess";

const access = stubBuildRouteAccess();
const owned = vi
  .spyOn(engagements, "listOwnedEngagements")
  .mockResolvedValue([]);
const asParty = vi
  .spyOn(engagements, "listPartyEngagements")
  .mockResolvedValue([]);
const forProject = vi
  .spyOn(engagements, "listProjectEngagements")
  .mockResolvedValue([]);
const execute = vi.spyOn(engagements, "executeBuilderEngagement");
const refresh = vi
  .spyOn(invalidation, "invalidateOrganizationById")
  .mockImplementation(() => undefined);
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

  it("lists what names the builder as the party on request", async () => {
    expect((await GET(new Request(`${url}?as=party`))).status).toBe(200);
    expect(asParty).toHaveBeenCalledWith("builder-1");
    expect(owned).not.toHaveBeenCalled();
  });

  it("takes a person's answer to an ask, and a decision on delivered work", async () => {
    // SAFETY: the route only serializes the service result; its shape is the service's contract.
    execute.mockResolvedValue({ id: "engagement-1" } as never);
    for (const body of [
      {
        action: "propose_from_ask",
        askId: "ask-1",
        role: "contributor",
        message: "I hung the second coat",
        showCredit: true,
      },
      { action: "accept", id: "engagement-1", expectedRevision: 4 },
      {
        action: "propose",
        party: { kind: "builder", handle: "dan" },
        project: { ownerId: "owner-1", projectId: "p1" },
        role: "contributor",
        showCredit: true,
      },
    ]) {
      expect((await POST(jsonRequest(url, JSON.stringify(body)))).status).toBe(
        200,
      );
    }
    expect(execute).toHaveBeenCalledTimes(3);
  });

  it("refreshes an Organization's page after a write that names it, and not one that names a person", async () => {
    // SAFETY: the route only reads the party off the service result.
    execute.mockResolvedValueOnce({
      id: "e1",
      partyKind: "organization",
      partyId: "organization:hub",
    } as never);
    await POST(jsonRequest(url, deliver));
    expect(refresh).toHaveBeenCalledWith("organization:hub");
    // SAFETY: the route only reads the party off the service result.
    execute.mockResolvedValueOnce({
      id: "e2",
      partyKind: "builder",
      partyId: "dan",
    } as never);
    await POST(jsonRequest(url, deliver));
    expect(refresh).toHaveBeenCalledTimes(1);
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
            JSON.stringify({ action: "deliver", id: "x", expectedRevision: 1 }),
          ),
        )
      ).status,
    ).toBe(400);
  });
});
