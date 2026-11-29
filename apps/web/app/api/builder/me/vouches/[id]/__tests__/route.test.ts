import { beforeEach, describe, expect, it, vi } from "vitest";

import { changeVouchVisibility } from "../handler";

import type { setOwnVouchVisibility } from "@/vouches/vouchService";

const set = vi.fn<typeof setOwnVouchVisibility>();
const session = vi.fn<(request: Request) => Promise<{ uid: string } | null>>();
const key = vi.fn<(request: Request) => Promise<{ uid: string } | null>>();

function patch(body: { visible: boolean; text?: string }) {
  return changeVouchVisibility(
    new Request("https://buffaloprojects.com/api/builder/me/vouches/v1", {
      method: "PATCH",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(body),
    }),
    "v1",
    {
      setOwnVouchVisibility: set,
      ports: { session, key, limit: async () => ({ allowed: true }) },
    },
  );
}

describe("PATCH /api/builder/me/vouches/[id]", () => {
  beforeEach(() => {
    vi.resetAllMocks();
    session.mockResolvedValue({ uid: "builder-1" });
    key.mockResolvedValue(null);
  });

  it("changes only the caller's own vouch", async () => {
    set.mockResolvedValue({ ok: true });
    const response = await patch({ visible: false });
    expect(response.status).toBe(200);
    expect(set).toHaveBeenCalledWith({
      builderId: "builder-1",
      id: "v1",
      visible: false,
    });
  });

  it("does not take an agent key, only a session", async () => {
    session.mockResolvedValue(null);
    key.mockResolvedValue({ uid: "builder-1" });
    expect((await patch({ visible: false })).status).toBe(401);
    expect(set).not.toHaveBeenCalled();
  });

  it("says so when Buffalo Projects hid it", async () => {
    set.mockResolvedValue({ ok: false, reason: "held_by_moderation" });
    expect((await patch({ visible: true })).status).toBe(409);
  });

  it("does not reveal another builder's vouch", async () => {
    set.mockResolvedValue({ ok: false, reason: "not_found" });
    expect((await patch({ visible: true })).status).toBe(404);
  });

  it("rejects a body that says anything else", async () => {
    expect((await patch({ visible: true, text: "x" })).status).toBe(400);
    expect(set).not.toHaveBeenCalled();
  });
});
