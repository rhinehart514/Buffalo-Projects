import { beforeEach, describe, expect, it, vi } from "vitest";

const { getUserByEmail, createUser } = vi.hoisted(() => ({
  getUserByEmail: vi.fn(),
  createUser: vi.fn(),
}));

import { ensureCohortSignupAccount } from "../signupAccount";

const auth = { getUserByEmail, createUser };

describe("cohort signup account", () => {
  beforeEach(() => {
    vi.resetAllMocks();
    getUserByEmail.mockRejectedValue({ code: "auth/user-not-found" });
    createUser.mockResolvedValue({ uid: "new-account" });
  });

  it("creates a verified account after mailbox confirmation", async () => {
    await expect(
      ensureCohortSignupAccount(" Person@Example.com ", auth),
    ).resolves.toBeUndefined();
    expect(getUserByEmail).toHaveBeenCalledWith("person@example.com");
    expect(createUser).toHaveBeenCalledExactlyOnceWith({
      email: "person@example.com",
      emailVerified: true,
    });
  });

  it("leaves an existing account untouched and returns no credentials", async () => {
    getUserByEmail.mockResolvedValue({ uid: "existing", emailVerified: true });
    await expect(
      ensureCohortSignupAccount("person@example.com", auth),
    ).resolves.toBeUndefined();
    expect(createUser).not.toHaveBeenCalled();
  });

  it("accepts concurrent creation without changing the winning account", async () => {
    createUser.mockRejectedValue({ code: "auth/email-already-exists" });
    await expect(
      ensureCohortSignupAccount("person@example.com", auth),
    ).resolves.toBeUndefined();
  });

  it("propagates lookup outages instead of attempting a new account", async () => {
    getUserByEmail.mockRejectedValue(new Error("unavailable"));
    await expect(
      ensureCohortSignupAccount("person@example.com", auth),
    ).rejects.toThrow("unavailable");
    expect(createUser).not.toHaveBeenCalled();
  });

  it("propagates creation failures so signup can retry", async () => {
    createUser.mockRejectedValue(new Error("unavailable"));
    await expect(
      ensureCohortSignupAccount("person@example.com", auth),
    ).rejects.toThrow("unavailable");
  });
});
