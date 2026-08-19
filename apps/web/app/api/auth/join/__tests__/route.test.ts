import { describe, expect, it } from "vitest";

import { isInviteExpired } from "../inviteExpiry";

const application = {
  email: "builder@example.com",
  name: "Builder",
  track: "builder",
};

describe("legacy join invite expiry", () => {
  it("fails closed when the application has no invite timestamp", () => {
    expect(isInviteExpired(application)).toBe(true);
  });

  it("fails closed for malformed or unsupported timestamps", () => {
    expect(isInviteExpired({ ...application, createdAt: "not-a-date" })).toBe(
      true,
    );
    expect(isInviteExpired({ ...application, createdAt: {} })).toBe(true);
  });

  it("accepts a recent legacy timestamp and rejects an old fallback timestamp", () => {
    const now = Date.now();
    const day = 24 * 60 * 60 * 1000;

    expect(
      isInviteExpired({
        ...application,
        createdAt: new Date(now - day),
      }),
    ).toBe(false);
    expect(
      isInviteExpired({
        ...application,
        submittedAt: new Date(now - 8 * day),
      }),
    ).toBe(true);
  });
});
