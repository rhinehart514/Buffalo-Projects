import { beforeEach, describe, expect, it, vi } from "vitest";

import {
  readTakeBack,
  withdrawTakeBack,
  type TakeBackDependencies,
} from "../handler";

import { hydrateBuilderDocument } from "@/domain/builderHydration";

const deps = {
  previewTakeBack: vi.fn<TakeBackDependencies["previewTakeBack"]>(),
  withdrawVouch: vi.fn<TakeBackDependencies["withdrawVouch"]>(),
  getBuilder: vi.fn<TakeBackDependencies["getBuilder"]>(),
  getProjectById: vi.fn<TakeBackDependencies["getProjectById"]>(),
  enforce: vi.fn<TakeBackDependencies["enforce"]>(),
};
const now = new Date("2026-11-24T12:00:00.000Z");
const maya = hydrateBuilderDocument("b1", {
  name: "Maya",
  handle: "maya",
  email: "maya@example.com",
  track: "builder",
  role: "builder",
  mode: "solo",
  tags: [],
  privacy: "public",
  createdAt: now,
  lastActiveAt: now,
});
const mural = {
  id: "p1",
  builderId: "b1",
  title: "Mural",
  description: "",
  privacy: "public",
  order: 0,
  createdAt: now,
  lastActiveAt: now,
} as const;
const request = (method: string) =>
  new Request("https://buffaloprojects.com/api/vouch/take-back/secret-1", {
    method,
  });
const get = () => readTakeBack(request("GET"), "secret-1", deps);
const del = () => withdrawTakeBack(request("DELETE"), "secret-1", deps);

describe("a witness's take-back link", () => {
  beforeEach(() => {
    vi.resetAllMocks();
    deps.enforce.mockResolvedValue(null);
    deps.getBuilder.mockResolvedValue(maya);
    deps.getProjectById.mockResolvedValue(mural);
  });

  it("shows the witness their words and whose page they are on", async () => {
    deps.previewTakeBack.mockResolvedValue({
      builderId: "b1",
      projectId: "p1",
      authorName: "Sam",
      text: "Painted it in a week.",
    });
    const response = await get();
    expect(response.headers.get("Cache-Control")).toBe("private, no-store");
    await expect(response.json()).resolves.toEqual({
      builderName: "Maya",
      projectName: "Mural",
      authorName: "Sam",
      text: "Painted it in a week.",
    });
  });

  it("says nothing exists for a secret that matches no vouch", async () => {
    deps.previewTakeBack.mockResolvedValue(null);
    expect((await get()).status).toBe(404);
    deps.withdrawVouch.mockResolvedValue({ ok: false, reason: "not_found" });
    expect((await del()).status).toBe(404);
  });

  it("withdraws on DELETE, limited by address", async () => {
    deps.withdrawVouch.mockResolvedValue({ ok: true });
    const response = await del();
    expect(response.status).toBe(200);
    expect(deps.withdrawVouch).toHaveBeenCalledWith("secret-1");
    expect(deps.enforce).toHaveBeenCalledWith(
      "api.vouch-take-back",
      expect.any(String),
    );
  });

  it("stops before reading storage when rate limited", async () => {
    deps.enforce.mockResolvedValue(Response.json({}, { status: 429 }));
    expect((await del()).status).toBe(429);
    expect(deps.withdrawVouch).not.toHaveBeenCalled();
  });
});
