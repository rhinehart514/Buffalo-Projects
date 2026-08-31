import { beforeEach, describe, expect, it, vi } from "vitest";

import type * as WorkEntryService from "@/services/workEntryService";

vi.mock("@/lib/auth", () => ({ verifyAuth: vi.fn() }));
vi.mock("@/services/workEntryService", async (importOriginal) => ({
  ...(await importOriginal<typeof WorkEntryService>()),
  deleteWorkEntry: vi.fn(),
  updateWorkEntry: vi.fn(),
}));

import { PATCH } from "../route";
import { verifyAuth } from "@/lib/auth";
import { updateWorkEntry } from "@/services/workEntryService";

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
    vi.mocked(verifyAuth).mockResolvedValue({ uid: "builder-1" } as never);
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

  it("normalizes the empty-string unlink command before writing", async () => {
    const response = await PATCH(request({ projectId: "" }), context);

    expect(response.status).toBe(200);
    expect(updateWorkEntry).toHaveBeenCalledWith("builder-1", "entry-1", {
      projectId: null,
    });
  });
});
