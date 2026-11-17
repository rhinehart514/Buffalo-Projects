import { afterEach, describe, expect, it, vi } from "vitest";

import { readBetaAdmission } from "./handler";
import { GET } from "./route";

const request = () =>
  new Request("https://buffaloprojects.com/api/account/beta");
const subject = {
  uid: "u1",
  email: "maker@example.com",
  emailVerified: true,
  isAdmin: false,
};

const IN = { admitted: true, waiting: false, place: null };
const OUT = { admitted: false, waiting: false, place: null };
const notInLine = async () => ({
  admitted: false,
  waiting: false,
  place: null,
});

afterEach(() => {
  vi.unstubAllEnvs();
});

describe("GET /api/account/beta", () => {
  it("keeps a signed-out caller out", async () => {
    vi.stubEnv("PROFILES_BETA_OPEN", "");
    const response = await GET(request());
    await expect(response.json()).resolves.toEqual(OUT);
    expect(response.headers.get("Cache-Control")).toBe("private, no-store");
  });

  it("lets everyone in once the beta is open", async () => {
    vi.stubEnv("PROFILES_BETA_OPEN", "true");
    await expect((await GET(request())).json()).resolves.toEqual(IN);
  });

  it("admits a listed verified email and refuses an unlisted one", async () => {
    vi.stubEnv("PROFILES_BETA_OPEN", "");
    vi.stubEnv("PROFILES_BETA_EMAILS", "maker@example.com");
    vi.stubEnv("ADMIN_EMAILS", "");
    const listed = await readBetaAdmission(
      request(),
      async () => subject,
      notInLine,
    );
    await expect(listed.json()).resolves.toEqual(IN);
    const unlisted = await readBetaAdmission(
      request(),
      async () => ({ ...subject, email: "stranger@example.com" }),
      notInLine,
    );
    await expect(unlisted.json()).resolves.toEqual(OUT);
  });

  it("admits a verified email the owner let in from the waitlist", async () => {
    vi.stubEnv("PROFILES_BETA_OPEN", "");
    vi.stubEnv("PROFILES_BETA_EMAILS", "");
    vi.stubEnv("ADMIN_EMAILS", "");
    const standing = vi.fn(async () => ({
      admitted: true,
      waiting: false,
      place: null,
    }));
    const response = await readBetaAdmission(
      request(),
      async () => subject,
      standing,
    );
    await expect(response.json()).resolves.toEqual(IN);
    expect(standing).toHaveBeenCalledWith("maker@example.com");
  });

  it("tells a person waiting in line their place, and keeps them out", async () => {
    vi.stubEnv("PROFILES_BETA_OPEN", "");
    vi.stubEnv("PROFILES_BETA_EMAILS", "");
    vi.stubEnv("ADMIN_EMAILS", "");
    const response = await readBetaAdmission(
      request(),
      async () => subject,
      async () => ({ admitted: false, waiting: true, place: 7 }),
    );
    await expect(response.json()).resolves.toEqual({
      admitted: false,
      waiting: true,
      place: 7,
    });
  });

  it("never trusts an unverified email's waitlist entry", async () => {
    vi.stubEnv("PROFILES_BETA_OPEN", "");
    vi.stubEnv("PROFILES_BETA_EMAILS", "");
    vi.stubEnv("ADMIN_EMAILS", "");
    const standing = vi.fn(async (email: string | null) =>
      email === null
        ? { admitted: false, waiting: false, place: null }
        : { admitted: true, waiting: false, place: null },
    );
    const response = await readBetaAdmission(
      request(),
      async () => ({ ...subject, emailVerified: false }),
      standing,
    );
    await expect(response.json()).resolves.toEqual(OUT);
    expect(standing).toHaveBeenCalledWith(null);
  });

  it("keeps the person out when the waitlist can't be read", async () => {
    vi.stubEnv("PROFILES_BETA_OPEN", "");
    vi.stubEnv("PROFILES_BETA_EMAILS", "");
    vi.stubEnv("ADMIN_EMAILS", "");
    const response = await readBetaAdmission(
      request(),
      async () => subject,
      async () => {
        throw new Error("down");
      },
    );
    await expect(response.json()).resolves.toEqual(OUT);
  });
});
