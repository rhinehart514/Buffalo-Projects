import { describe, expect, it, vi } from "vitest";

import { builderRequest } from "@/builders/request";
import { ensureMinimalBuilder } from "@/builders/workflow";

const policy = { credentials: "session" as const, operation: "test" };
const ok = async (uid: string) => Response.json({ uid });
const noSession = {
  session: async () => null,
  key: async () => null,
  limit: async () => ({ allowed: true }),
};

describe("builderRequest for a signed-in account with no Builder", () => {
  it("makes the minimal Builder and runs the operation", async () => {
    const ensureBuilder = vi.fn(async () => "made" as const);
    const response = await builderRequest(
      new Request("http://localhost/api/x", {
        headers: { Authorization: "Bearer id-token" },
      }),
      ok,
      policy,
      {
        ...noSession,
        subject: async () => ({
          uid: "u1",
          email: "dana@example.com",
          emailVerified: true,
          isAdmin: false,
        }),
        ensureBuilder,
      },
    );
    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ uid: "u1" });
    expect(ensureBuilder).toHaveBeenCalledWith(
      expect.objectContaining({ uid: "u1" }),
    );
  });

  it("still refuses when nobody is signed in", async () => {
    const ensureBuilder = vi.fn(async () => "made" as const);
    const response = await builderRequest(
      new Request("http://localhost/api/x"),
      ok,
      policy,
      { ...noSession, subject: async () => null, ensureBuilder },
    );
    expect(response.status).toBe(401);
    expect(ensureBuilder).not.toHaveBeenCalled();
  });

  it("never makes a Builder for an agent key", async () => {
    const ensureBuilder = vi.fn(async () => "made" as const);
    const subject = vi.fn();
    const response = await builderRequest(
      new Request("http://localhost/api/x", {
        headers: { Authorization: "Bearer bp_key" },
      }),
      ok,
      { ...policy, credentials: "session-or-key" },
      { ...noSession, subject, ensureBuilder },
    );
    expect(response.status).toBe(401);
    expect(subject).not.toHaveBeenCalled();
  });

  it("refuses when the Builder can't be made", async () => {
    const response = await builderRequest(
      new Request("http://localhost/api/x", {
        headers: { Authorization: "Bearer id-token" },
      }),
      ok,
      policy,
      {
        ...noSession,
        subject: async () => ({
          uid: "u1",
          email: null,
          emailVerified: false,
          isAdmin: false,
        }),
        ensureBuilder: async () => "failed",
      },
    );
    expect(response.status).toBe(401);
  });
});

describe("ensureMinimalBuilder", () => {
  it("names the Builder from the email and skips the default project", async () => {
    const onboard = vi.fn(async () => ({ body: {}, status: 201 }));
    expect(
      await ensureMinimalBuilder(
        { uid: "u1", email: "dana.k@example.com", emailVerified: true },
        { onboard, suffix: () => "ab12" },
      ),
    ).toBe(true);
    expect(onboard).toHaveBeenCalledWith(
      expect.objectContaining({ uid: "u1" }),
      { name: "dana-k", handle: "dana-k", skipDefaultProject: true },
    );
  });
});
