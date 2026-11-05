// oxlint-disable anti-slop/no-module-mocking -- SAFETY: This route contract test isolates owner/API-key authentication and canonical Builder persistence boundaries.
import { beforeEach, describe, expect, it, vi } from "vitest";

const {
  verifyApiKey,
  verifyBuilderSubject,
  getBuilder,
  mergeBuilderScanIgnoreKeys,
} = vi.hoisted(() => ({
  verifyApiKey: vi.fn(),
  verifyBuilderSubject: vi.fn(),
  getBuilder: vi.fn(),
  mergeBuilderScanIgnoreKeys: vi.fn(),
}));

vi.mock("@/lib/http/apiKeyAuth", () => ({ verifyApiKey }));
vi.mock("@/lib/http/networkAuth", () => ({ verifyBuilderSubject }));
vi.mock("@/services/domainService", () => ({
  getBuilder,
  mergeBuilderScanIgnoreKeys,
}));
vi.mock("@/utils/logger", () => ({ logger: { error: vi.fn() } }));

import { GET, PUT } from "../route";

describe("/api/builder/me/scan-ignore", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    verifyBuilderSubject.mockResolvedValue({ uid: "builder-1" });
    verifyApiKey.mockResolvedValue(null);
    mergeBuilderScanIgnoreKeys.mockResolvedValue([
      "existing",
      "same",
      "new-key",
    ]);
  });

  it("returns only the owner's stored scan-ignore keys", async () => {
    getBuilder.mockResolvedValue({ scanIgnoreKeys: ["env:secret"] });

    const response = await GET(
      new Request("https://buffaloprojects.com/api/builder/me/scan-ignore"),
    );

    expect(response.status).toBe(200);
    await expect(response.json()).resolves.toEqual({ keys: ["env:secret"] });
    expect(getBuilder).toHaveBeenCalledWith("builder-1");
  });

  it("sanitizes and merges keys through the allowlisted Builder patch owner", async () => {
    getBuilder.mockResolvedValue({ scanIgnoreKeys: ["existing", "same"] });

    const response = await PUT(
      new Request("https://buffaloprojects.com/api/builder/me/scan-ignore", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          keys: [" same ", "new-key", "", null, "new-key"],
        }),
      }),
    );

    expect(response.status).toBe(200);
    await expect(response.json()).resolves.toEqual({
      keys: ["existing", "same", "new-key"],
    });
    expect(mergeBuilderScanIgnoreKeys).toHaveBeenCalledWith("builder-1", [
      "same",
      "new-key",
    ]);
  });

  it("does not read or write without owner authentication", async () => {
    verifyBuilderSubject.mockResolvedValue(null);
    verifyApiKey.mockResolvedValue(null);

    const response = await PUT(
      new Request("https://buffaloprojects.com/api/builder/me/scan-ignore", {
        method: "PUT",
        body: JSON.stringify({ keys: ["private"] }),
      }),
    );

    expect(response.status).toBe(401);
    expect(getBuilder).not.toHaveBeenCalled();
    expect(mergeBuilderScanIgnoreKeys).not.toHaveBeenCalled();
  });
});
