// @vitest-environment node
import { afterAll, beforeEach, describe, expect, it, vi } from "vitest";

import * as networkAuth from "@/lib/http/networkAuth";
import { OrganizationTeamError } from "@/organizations/managementErrors";

import * as engagements from "@/projectEngagements/service";

const subject = vi
  .spyOn(networkAuth, "verifyNetworkSubject")
  .mockResolvedValue({
    uid: "steward",
    email: "steward@example.org",
    emailVerified: true,
    isAdmin: false,
  });
const list = vi
  .spyOn(engagements, "listOrganizationEngagements")
  .mockResolvedValue([]);
const execute = vi.spyOn(engagements, "executeOrganizationEngagement");
const { GET, POST } = await import("./route");
const context = { params: Promise.resolve({ id: "organization:one" }) };
const url =
  "https://buffaloprojects.com/api/manage/organizations/organization:one/engagements";
const post = (body: Record<string, string | number | boolean>) =>
  new Request(url, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });

beforeEach(() => vi.clearAllMocks());
afterAll(() => vi.restoreAllMocks());

describe("/api/manage/organizations/[id]/engagements", () => {
  it("requires a signed-in person", async () => {
    subject.mockResolvedValueOnce(null);
    expect((await GET(new Request(url), context)).status).toBe(401);
    expect(list).not.toHaveBeenCalled();
  });

  it("lists through the organization's own authority", async () => {
    expect((await GET(new Request(url), context)).status).toBe(200);
    expect(list).toHaveBeenCalledWith(
      "organization:one",
      expect.objectContaining({ uid: "steward" }),
    );
    list.mockRejectedValueOnce(
      new OrganizationTeamError("Organization unavailable.", 404),
    );
    expect((await GET(new Request(url), context)).status).toBe(404);
  });

  it("accepts delivered work and rejects builder-only commands", async () => {
    // SAFETY: the route only serializes the service result; its shape is the service's contract.
    execute.mockResolvedValueOnce({ id: "engagement-1" } as never);
    const accepted = await POST(
      post({
        action: "accept",
        id: "engagement-1",
        expectedRevision: 3,
        note: "Thanks",
      }),
      context,
    );
    expect(accepted.status).toBe(200);
    expect(execute).toHaveBeenCalledWith(
      "organization:one",
      expect.objectContaining({ uid: "steward" }),
      expect.objectContaining({ action: "accept" }),
    );
    const deliver = await POST(
      post({
        action: "deliver",
        id: "engagement-1",
        expectedRevision: 3,
        text: "x",
      }),
      context,
    );
    expect(deliver.status).toBe(400);
    execute.mockRejectedValueOnce(new OrganizationTeamError("changed", 409));
    expect(
      (
        await POST(
          post({ action: "confirm", id: "engagement-1", expectedRevision: 1 }),
          context,
        )
      ).status,
    ).toBe(409);
  });
});
