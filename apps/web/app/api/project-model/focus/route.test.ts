// @vitest-environment node
import { afterAll, beforeEach, describe, expect, it, vi } from "vitest";

import * as service from "@/projectModel/service";
import { jsonRequest, stubBuildRouteAccess } from "@/test/buildRouteAccess";

const access = stubBuildRouteAccess();
const reference = { ownerId: "jacob", projectId: "bp" };
const view = { sessions: [], overlaps: [] };
const read = vi.spyOn(service, "readPresence").mockResolvedValue(view);
const report = vi.spyOn(service, "reportFocus").mockResolvedValue(view);
const end = vi.spyOn(service, "endFocus").mockResolvedValue();
const { DELETE, GET, POST } = await import("./route");
const url = "https://buffaloprojects.com/api/project-model/focus";

beforeEach(() => vi.clearAllMocks());
afterAll(() => vi.restoreAllMocks());

describe("/api/project-model/focus", () => {
  it("requires a signed-in builder", async () => {
    access.subject.mockResolvedValueOnce(null);
    expect(
      (await GET(new Request(`${url}?ownerId=jacob&projectId=bp`))).status,
    ).toBe(401);
  });

  it("reads who else is working on the Project", async () => {
    expect(
      (await GET(new Request(`${url}?ownerId=jacob&projectId=bp`))).status,
    ).toBe(200);
    expect(read).toHaveBeenCalledWith("builder-1", reference);
  });

  it("reports this session's focus with defaults filled in", async () => {
    const response = await POST(
      jsonRequest(
        url,
        JSON.stringify({
          project: reference,
          focus: { sessionId: "s-1", agent: "codex", summary: "Jobs report" },
        }),
      ),
    );
    expect(response.status).toBe(200);
    expect(report).toHaveBeenCalledWith("builder-1", reference, {
      sessionId: "s-1",
      agent: "codex",
      summary: "Jobs report",
      paths: [],
      goalIds: [],
    });
    expect((await POST(jsonRequest(url, "{}"))).status).toBe(400);
  });

  it("ends a session", async () => {
    const response = await DELETE(
      jsonRequest(
        url,
        JSON.stringify({ project: reference, sessionId: "s-1" }),
        "DELETE",
      ),
    );
    expect(response.status).toBe(200);
    expect(end).toHaveBeenCalledWith("builder-1", reference, "s-1");
  });
});
