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

afterEach(() => {
  vi.unstubAllEnvs();
});

describe("GET /api/account/beta", () => {
  it("keeps a signed-out caller out", async () => {
    vi.stubEnv("PROFILES_BETA_OPEN", "");
    const response = await GET(request());
    await expect(response.json()).resolves.toEqual({ admitted: false });
    expect(response.headers.get("Cache-Control")).toBe("private, no-store");
  });

  it("lets everyone in once the beta is open", async () => {
    vi.stubEnv("PROFILES_BETA_OPEN", "true");
    await expect((await GET(request())).json()).resolves.toEqual({
      admitted: true,
    });
  });

  it("admits a listed verified email and refuses an unlisted one", async () => {
    vi.stubEnv("PROFILES_BETA_OPEN", "");
    vi.stubEnv("PROFILES_BETA_EMAILS", "maker@example.com");
    vi.stubEnv("ADMIN_EMAILS", "");
    const listed = await readBetaAdmission(request(), async () => subject);
    await expect(listed.json()).resolves.toEqual({ admitted: true });
    const unlisted = await readBetaAdmission(request(), async () => ({
      ...subject,
      email: "stranger@example.com",
    }));
    await expect(unlisted.json()).resolves.toEqual({ admitted: false });
  });
});
