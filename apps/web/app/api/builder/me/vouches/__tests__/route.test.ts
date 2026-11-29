// oxlint-disable anti-slop/no-module-mocking -- isolate owner auth and projection boundaries.
import { beforeEach, describe, expect, it, vi } from "vitest";

const {
  verifyBuilderSubject,
  verifyApiKey,
  listVouchesForBuilder,
  loggerError,
} = vi.hoisted(() => ({
  verifyBuilderSubject: vi.fn(),
  verifyApiKey: vi.fn(),
  listVouchesForBuilder: vi.fn(),
  loggerError: vi.fn(),
}));

vi.mock("@/builders/requestAuth", () => ({ verifyBuilderSubject }));
vi.mock("@/lib/http/apiKeyAuth", () => ({ verifyApiKey }));
vi.mock("@/vouches/vouchService", () => ({ listVouchesForBuilder }));
vi.mock("@/utils/logger", () => ({ logger: { error: loggerError } }));

import { GET } from "../route";

describe("GET /api/builder/me/vouches", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    verifyBuilderSubject.mockResolvedValue({ uid: "builder-1" });
    verifyApiKey.mockResolvedValue(null);
    listVouchesForBuilder.mockResolvedValue([
      {
        id: "vouch-1",
        status: "completed",
        authorName: "Private witness",
        text: "Private attestation text",
      },
      { id: "vouch-2", status: "pending", note: "Private owner note" },
    ]);
  });

  it("lists the owner's own vouches, with no count view", async () => {
    const response = await GET(
      new Request("https://buffaloprojects.com/api/builder/me/vouches"),
    );

    expect(response.status).toBe(200);
    await expect(response.json()).resolves.toMatchObject({
      vouches: [{ id: "vouch-1" }, { id: "vouch-2" }],
    });
    expect(listVouchesForBuilder).toHaveBeenCalledWith("builder-1");
  });

  it("falls back to an empty list rather than a false fact", async () => {
    listVouchesForBuilder.mockRejectedValueOnce(new Error("unavailable"));
    const response = await GET(
      new Request("https://buffaloprojects.com/api/builder/me/vouches"),
    );
    await expect(response.json()).resolves.toEqual({ vouches: [] });
  });

  it("requires Builder authentication", async () => {
    verifyBuilderSubject.mockResolvedValue(null);
    verifyApiKey.mockResolvedValue(null);

    const response = await GET(
      new Request("https://buffaloprojects.com/api/builder/me/vouches"),
    );

    expect(response.status).toBe(401);
    expect(listVouchesForBuilder).not.toHaveBeenCalled();
  });
});
