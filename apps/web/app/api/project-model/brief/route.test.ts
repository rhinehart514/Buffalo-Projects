// @vitest-environment node
import { afterAll, beforeEach, describe, expect, it, vi } from "vitest";

import * as brief from "@/projectModel/brief";
import { emptyModel } from "@/projectModel/core";
import { BuildForbidden } from "@/lib/operationErrors";
import { stubBuildRouteAccess } from "@/test/buildRouteAccess";

const access = stubBuildRouteAccess();
const reference = { ownerId: "jacob", projectId: "bp" };
const readBrief = vi.spyOn(brief, "readProjectBrief").mockResolvedValue({
  text: "# Buffalo Projects",
  context: {
    reference,
    title: "Buffalo Projects",
    access: "edit",
    ownerIds: ["jacob"],
  },
  model: emptyModel("jacob", "bp"),
  presence: { sessions: [], overlaps: [] },
  tasks: [],
  names: {},
});
const { GET } = await import("./route");
const url = "https://buffaloprojects.com/api/project-model/brief";

beforeEach(() => vi.clearAllMocks());
afterAll(() => vi.restoreAllMocks());

describe("/api/project-model/brief", () => {
  it("requires a signed-in builder", async () => {
    access.subject.mockResolvedValueOnce(null);
    expect(
      (await GET(new Request(`${url}?ownerId=jacob&projectId=bp`))).status,
    ).toBe(401);
  });

  it("passes the session and budget through", async () => {
    const response = await GET(
      new Request(
        `${url}?ownerId=jacob&projectId=bp&sessionId=s-1&budget=4000`,
      ),
    );
    expect(response.status).toBe(200);
    await expect(response.json()).resolves.toMatchObject({
      text: "# Buffalo Projects",
    });
    expect(readBrief).toHaveBeenCalledWith("builder-1", reference, "s-1", 4000);
  });

  it("defaults to no session and the standard budget", async () => {
    await GET(new Request(`${url}?ownerId=jacob&projectId=bp`));
    expect(readBrief).toHaveBeenCalledWith(
      "builder-1",
      reference,
      null,
      undefined,
    );
  });

  it("refuses an out-of-range budget and reports the allowlist message", async () => {
    expect(
      (await GET(new Request(`${url}?ownerId=jacob&projectId=bp&budget=10`)))
        .status,
    ).toBe(400);
    readBrief.mockRejectedValueOnce(
      new BuildForbidden("Project model is not enabled for this account"),
    );
    const forbidden = await GET(
      new Request(`${url}?ownerId=jacob&projectId=bp`),
    );
    expect(forbidden.status).toBe(403);
    await expect(forbidden.json()).resolves.toEqual({
      error: "Project model is not enabled for this account",
    });
  });
});
