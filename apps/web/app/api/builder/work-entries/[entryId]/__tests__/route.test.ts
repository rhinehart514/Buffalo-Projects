import { beforeEach, describe, expect, it, vi } from "vitest";

import type * as WorkEntryService from "@/services/workEntryService";

vi.mock("@/lib/http/networkAuth", () => ({ verifyBuilderSubject: vi.fn() }));
vi.mock("@/services/workEntryService", async (importOriginal) => ({
  ...(await importOriginal<typeof WorkEntryService>()),
  deleteWorkEntry: vi.fn(),
  updateWorkEntry: vi.fn(),
}));

import { PATCH } from "../route";
import { verifyBuilderSubject } from "@/lib/http/networkAuth";
import { scheduleSkillRefresh } from "@/projects/skills/server";
import * as SkillsServer from "@/projects/skills/server";

vi.spyOn(SkillsServer, "scheduleSkillRefresh").mockImplementation(
  () => undefined,
);
import {
  updateWorkEntry,
  WorkEntryAccessError,
} from "@/services/workEntryService";

const context = { params: Promise.resolve({ entryId: "entry-1" }) };

function request(body: unknown) {
  return new Request("http://localhost/api/builder/work-entries/entry-1", {
    method: "PATCH",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(body),
  });
}

describe("PATCH /api/builder/work-entries/[entryId]", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(verifyBuilderSubject).mockResolvedValue({
      uid: "builder-1",
      email: null,
      emailVerified: false,
      isAdmin: false,
    });
    vi.mocked(updateWorkEntry).mockResolvedValue(undefined);
  });

  it.each([
    ["blank title", { title: "   " }],
    ["wrong annotation type", { annotation: 42 }],
    ["invalid visibility", { visibility: "everyone" }],
    ["unknown field", { metric: { label: "Revenue", value: 10, unit: "usd" } }],
    ["no fields", {}],
  ])("rejects %s without calling the write service", async (_case, body) => {
    const response = await PATCH(request(body), context);

    expect(response.status).toBe(400);
    expect(updateWorkEntry).not.toHaveBeenCalled();
  });

  it("returns 404 when the entry does not exist", async () => {
    vi.mocked(updateWorkEntry).mockRejectedValue({ code: 5 });
    const response = await PATCH(request({ title: "Updated" }), context);
    expect(response.status).toBe(404);
  });

  it("maps denied project authority without exposing a server error", async () => {
    vi.mocked(updateWorkEntry).mockRejectedValue(
      new WorkEntryAccessError("Project unavailable", 404),
    );
    const response = await PATCH(
      request({ projectId: "other-project" }),
      context,
    );
    expect(response.status).toBe(404);
  });

  it("normalizes the empty-string unlink command before writing", async () => {
    const response = await PATCH(request({ projectId: "" }), context);

    expect(response.status).toBe(200);
    expect(updateWorkEntry).toHaveBeenCalledWith("builder-1", "entry-1", {
      projectId: null,
    });
  });

  it("re-reads the author's skills after a visibility change, and not after a failed write", async () => {
    const response = await PATCH(request({ visibility: "private" }), context);
    expect(response.status).toBe(200);
    expect(scheduleSkillRefresh).toHaveBeenCalledWith("builder-1");

    vi.mocked(scheduleSkillRefresh).mockClear();
    vi.mocked(updateWorkEntry).mockRejectedValue({ code: 5 });
    await PATCH(request({ visibility: "public" }), context);
    expect(scheduleSkillRefresh).not.toHaveBeenCalled();
  });
});
