import { describe, expect, it, vi } from "vitest";

import {
  verifyNetworkSubject,
  type NetworkAuthDependencies,
} from "@/lib/http/networkAuth";

function request(authorization?: string): Request {
  return new Request("https://buffaloprojects.com/api/manage/organizations/x", {
    headers: authorization ? { Authorization: authorization } : undefined,
  });
}

function dependencies(
  decoded: Awaited<ReturnType<NetworkAuthDependencies["verifyIdToken"]>>,
): NetworkAuthDependencies {
  return {
    verifyIdToken: vi.fn().mockResolvedValue(decoded),
  };
}

describe("verifyNetworkSubject", () => {
  it("authenticates without requiring a Builder identity", async () => {
    const auth = dependencies({
      uid: "person-1",
      email: " Person@Example.com ",
      email_verified: true,
    });

    await expect(
      verifyNetworkSubject(request("Bearer valid-token"), auth),
    ).resolves.toEqual({
      uid: "person-1",
      email: "person@example.com",
      emailVerified: true,
      isAdmin: false,
    });
    expect(auth.verifyIdToken).toHaveBeenCalledWith("valid-token", true);
  });

  it.each([undefined, "Basic token", "Bearer", "Bearer   "])(
    "rejects a missing or malformed bearer header",
    async (authorization) => {
      const auth = dependencies({ uid: "person-1" });
      await expect(
        verifyNetworkSubject(request(authorization), auth),
      ).resolves.toBeNull();
      expect(auth.verifyIdToken).not.toHaveBeenCalled();
    },
  );

  it("fails closed when the token is revoked or invalid", async () => {
    const auth: NetworkAuthDependencies = {
      verifyIdToken: vi.fn().mockRejectedValue(new Error("revoked")),
    };
    await expect(
      verifyNetworkSubject(request("Bearer revoked-token"), auth),
    ).resolves.toBeNull();
  });

  it("does not require an email for an authenticated subject", async () => {
    const auth = dependencies({ uid: "service-backed-person" });
    await expect(
      verifyNetworkSubject(request("Bearer valid-token"), auth),
    ).resolves.toEqual({
      uid: "service-backed-person",
      email: null,
      emailVerified: false,
      isAdmin: false,
    });
  });
});
