// @vitest-environment node
import { afterAll, beforeEach, describe, expect, it, vi } from "vitest";

import * as responses from "@/projectAsks/responses";
import { jsonRequest, stubBuildRouteAccess } from "@/test/buildRouteAccess";

const access = stubBuildRouteAccess();
const list = vi
  .spyOn(responses, "listAskResponses")
  .mockResolvedValue({ sent: [], received: [] });
const execute = vi.spyOn(responses, "executeAskResponse");
const { GET, POST } = await import("./route");
const url = "https://buffaloprojects.com/api/building/responses";
const close = JSON.stringify({
  action: "close",
  id: "response-1",
  expectedRevision: 1,
});

beforeEach(() => vi.clearAllMocks());
afterAll(() => vi.restoreAllMocks());

describe("/api/building/responses", () => {
  it("lists responses for the signed-in builder", async () => {
    access.subject.mockResolvedValueOnce(null);
    expect((await GET(new Request(url))).status).toBe(401);

    const response = await GET(new Request(url));
    await expect(response.json()).resolves.toEqual({ sent: [], received: [] });
    expect(list).toHaveBeenCalledWith("builder-1");
  });

  it("executes response commands and rejects malformed ones", async () => {
    execute.mockResolvedValueOnce({ id: "response-1" });
    const closed = await POST(jsonRequest(url, close));
    expect(closed.status).toBe(200);
    await expect(closed.json()).resolves.toEqual({
      response: { id: "response-1" },
    });
    expect(execute).toHaveBeenCalledWith(
      "builder-1",
      expect.objectContaining({ action: "close", id: "response-1" }),
    );

    expect((await POST(jsonRequest(url, "not json"))).status).toBe(400);
  });
});
