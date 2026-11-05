// oxlint-disable anti-slop/no-module-mocking -- isolate owner auth and projection boundaries.
import { beforeEach, describe, expect, it, vi } from "vitest";

const {
  countCompletedVouchesForBuilder,
  verifyBuilderSubject,
  verifyApiKey,
  listVouchesForBuilder,
  loggerError,
} = vi.hoisted(() => ({
  countCompletedVouchesForBuilder: vi.fn(),
  verifyBuilderSubject: vi.fn(),
  verifyApiKey: vi.fn(),
  listVouchesForBuilder: vi.fn(),
  loggerError: vi.fn(),
}));

vi.mock("@/lib/http/networkAuth", () => ({ verifyBuilderSubject }));
vi.mock("@/lib/http/apiKeyAuth", () => ({ verifyApiKey }));
vi.mock("@/services/vouchService", () => ({
  countCompletedVouchesForBuilder,
  listVouchesForBuilder,
}));
vi.mock("@/utils/logger", () => ({ logger: { error: loggerError } }));

import { GET } from "../route";

describe("GET /api/builder/me/vouches", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    verifyBuilderSubject.mockResolvedValue({ uid: "builder-1" });
    verifyApiKey.mockResolvedValue(null);
    countCompletedVouchesForBuilder.mockResolvedValue(1);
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

  it("counts only completed attestations, never active request shells", async () => {
    const response = await GET(
      new Request(
        "https://buffaloprojects.com/api/builder/me/vouches?view=count",
      ),
    );

    expect(response.status).toBe(200);
    await expect(response.json()).resolves.toEqual({ count: 1 });
    expect(countCompletedVouchesForBuilder).toHaveBeenCalledWith("builder-1");
    expect(listVouchesForBuilder).not.toHaveBeenCalled();
  });

  it("distinguishes a genuine zero from an unavailable count", async () => {
    countCompletedVouchesForBuilder.mockResolvedValueOnce(0);
    const empty = await GET(
      new Request(
        "https://buffaloprojects.com/api/builder/me/vouches?view=count",
      ),
    );
    expect(empty.status).toBe(200);
    await expect(empty.json()).resolves.toEqual({ count: 0 });

    countCompletedVouchesForBuilder.mockRejectedValueOnce(
      new Error("Firestore unavailable"),
    );
    const unavailable = await GET(
      new Request(
        "https://buffaloprojects.com/api/builder/me/vouches?view=count",
      ),
    );
    expect(unavailable.status).toBe(503);
    await expect(unavailable.json()).resolves.toEqual({
      error: "Vouch count unavailable",
    });
  });

  it("requires Builder authentication for both list and count views", async () => {
    verifyBuilderSubject.mockResolvedValue(null);
    verifyApiKey.mockResolvedValue(null);

    const response = await GET(
      new Request(
        "https://buffaloprojects.com/api/builder/me/vouches?view=count",
      ),
    );

    expect(response.status).toBe(401);
    expect(listVouchesForBuilder).not.toHaveBeenCalled();
    expect(countCompletedVouchesForBuilder).not.toHaveBeenCalled();
  });
});
