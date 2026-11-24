// @vitest-environment node
import { afterAll, beforeEach, describe, expect, it, vi } from "vitest";

import { BuildConflict } from "@/lib/operationErrors";
import * as apiKeys from "@/lib/http/apiKeyAuth";
import * as asks from "@/projectAsks/service";
import {
  jsonRequest,
  routeBuilder,
  stubBuildRouteAccess,
} from "@/test/buildRouteAccess";

const access = stubBuildRouteAccess();
const list = vi.spyOn(asks, "listOwnedAsks").mockResolvedValue([]);
const listForProject = vi.spyOn(asks, "listProjectAsks").mockResolvedValue([]);
const execute = vi.spyOn(asks, "executeAsk");
const { GET, POST } = await import("./route");
const url = "https://buffaloprojects.com/api/building/asks";
const publish = JSON.stringify({
  action: "publish",
  id: "ask-1",
  expectedRevision: 1,
  approveExactContent: true,
});
const keyRequest = (body: string) =>
  new Request(url, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: "Bearer bp_key",
    },
    body,
  });

beforeEach(() => {
  vi.clearAllMocks();
  access.subject.mockResolvedValue(routeBuilder);
});
afterAll(() => vi.restoreAllMocks());

describe("/api/building/asks", () => {
  it("requires a builder session before listing", async () => {
    access.subject.mockResolvedValueOnce(null);
    expect((await GET(new Request(url))).status).toBe(401);
    expect(list).not.toHaveBeenCalled();
  });

  it("lists the signed-in builder's asks", async () => {
    const response = await GET(new Request(url));
    expect(response.status).toBe(200);
    await expect(response.json()).resolves.toEqual({ asks: [] });
    expect(list).toHaveBeenCalledWith("builder-1");
  });

  it("lists one Project's asks for the signed-in builder only", async () => {
    const response = await GET(new Request(`${url}?projectId=project-1`));
    expect(response.status).toBe(200);
    expect(listForProject).toHaveBeenCalledWith("builder-1", {
      ownerId: "builder-1",
      projectId: "project-1",
    });
    expect((await GET(new Request(`${url}?projectId=bad%20id`))).status).toBe(
      400,
    );
  });

  it("lets the builder's own key keep asks but never publish one", async () => {
    access.subject.mockResolvedValue(null);
    vi.spyOn(apiKeys, "verifyApiKey").mockResolvedValue({
      uid: "builder-1",
    } as Awaited<ReturnType<typeof apiKeys.verifyApiKey>>);
    execute.mockResolvedValue({ id: "ask-1" });

    const withdraw = JSON.stringify({
      action: "withdraw",
      id: "ask-1",
      expectedRevision: 1,
    });
    expect((await POST(keyRequest(withdraw))).status).toBe(200);
    const refused = await POST(keyRequest(publish));
    expect(refused.status).toBe(403);
    expect(execute).toHaveBeenCalledTimes(1);
  });

  it("executes a valid command and maps conflicts and invalid bodies", async () => {
    execute.mockResolvedValueOnce({ id: "ask-1" });
    const saved = await POST(jsonRequest(url, publish));
    expect(saved.status).toBe(200);
    await expect(saved.json()).resolves.toEqual({ ask: { id: "ask-1" } });
    expect(execute).toHaveBeenCalledWith(
      "builder-1",
      expect.objectContaining({ action: "publish", id: "ask-1" }),
    );

    execute.mockRejectedValueOnce(new BuildConflict("Revision changed"));
    expect((await POST(jsonRequest(url, publish))).status).toBe(409);

    expect((await POST(jsonRequest(url, "{}"))).status).toBe(400);
  });
});
