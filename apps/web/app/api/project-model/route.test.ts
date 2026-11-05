// @vitest-environment node
import { afterAll, beforeEach, describe, expect, it, vi } from "vitest";

import { BuildConflict, BuildInvalid } from "@/lib/operationErrors";
import * as service from "@/projectModel/service";
import { emptyModel } from "@/projectModel/core";
import { jsonRequest, stubBuildRouteAccess } from "@/test/buildRouteAccess";

const access = stubBuildRouteAccess();
const reference = { ownerId: "jacob", projectId: "bp" };
const read = {
  context: {
    reference,
    title: "Buffalo Projects",
    access: "edit" as const,
    ownerIds: ["jacob"],
  },
  model: emptyModel("jacob", "bp"),
};
const readModel = vi.spyOn(service, "readProjectModel").mockResolvedValue(read);
const change = vi.spyOn(service, "changeProjectModel").mockResolvedValue(read);
const { GET, POST } = await import("./route");
const url = "https://buffaloprojects.com/api/project-model";
const body = JSON.stringify({
  project: reference,
  expectedRevision: 0,
  changes: [
    {
      kind: "setAmbition",
      text: "Be the default way Buffalo gets things done",
    },
  ],
});

beforeEach(() => vi.clearAllMocks());
afterAll(() => vi.restoreAllMocks());

describe("/api/project-model", () => {
  it("requires a signed-in builder", async () => {
    access.subject.mockResolvedValueOnce(null);
    expect(
      (await GET(new Request(`${url}?ownerId=jacob&projectId=bp`))).status,
    ).toBe(401);
    expect(readModel).not.toHaveBeenCalled();
  });

  it("reads the model for an explicit owner and Project", async () => {
    const response = await GET(
      new Request(`${url}?ownerId=jacob&projectId=bp`),
    );
    expect(response.status).toBe(200);
    expect(readModel).toHaveBeenCalledWith("builder-1", reference);
  });

  it("rejects a malformed Project id", async () => {
    expect(
      (await GET(new Request(`${url}?ownerId=jacob&projectId=bad/id`))).status,
    ).toBe(400);
  });

  it("applies changes and maps rule, conflict and body errors", async () => {
    expect((await POST(jsonRequest(url, body))).status).toBe(200);
    expect(change).toHaveBeenCalledWith("builder-1", reference, 0, [
      {
        kind: "setAmbition",
        text: "Be the default way Buffalo gets things done",
      },
    ]);
    change.mockRejectedValueOnce(new BuildInvalid("Part has no gaps"));
    const invalid = await POST(jsonRequest(url, body));
    expect(invalid.status).toBe(400);
    await expect(invalid.json()).resolves.toEqual({
      error: "Part has no gaps",
    });
    change.mockRejectedValueOnce(new BuildConflict("changed"));
    expect((await POST(jsonRequest(url, body))).status).toBe(409);
    expect((await POST(jsonRequest(url, "{}"))).status).toBe(400);
  });
});
