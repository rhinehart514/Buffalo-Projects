import { beforeEach, describe, expect, it, vi } from "vitest";

const { countSpy, memberSpy, verifySpy } = vi.hoisted(() => ({
  countSpy: vi.fn(),
  memberSpy: vi.fn(),
  verifySpy: vi.fn(),
}));

vi.mock("@/middleware/rateLimit", () => ({
  enforceApiRateLimit: vi.fn().mockResolvedValue({ allowed: true }),
}));
vi.mock("@/lib/auth", () => ({ verifyAuth: verifySpy }));
vi.mock("@/incubator/interest", () => ({
  countCohortMembers: countSpy,
  isCohortMember: memberSpy,
}));

import { GET } from "../route";

const request = () => new Request("http://localhost/api/cohort-interest/me");

describe("GET /api/cohort-interest/me", () => {
  beforeEach(() => {
    memberSpy.mockReset();
    verifySpy.mockReset();
    countSpy.mockReset().mockResolvedValue(4);
  });

  it("rejects a request without a signed-in user", async () => {
    verifySpy.mockResolvedValue(null);
    const response = await GET(request());
    expect(response.status).toBe(401);
    expect(memberSpy).not.toHaveBeenCalled();
    expect(countSpy).not.toHaveBeenCalled();
  });

  it("answers for the token's email and is never cached", async () => {
    verifySpy.mockResolvedValue({ uid: "u1", email: "a@b.co" });
    memberSpy.mockResolvedValue(true);
    const response = await GET(request());
    expect(memberSpy).toHaveBeenCalledWith("a@b.co");
    expect(await response.json()).toEqual({ joined: true, members: 4 });
    expect(response.headers.get("Cache-Control")).toBe("no-store");
  });

  it("treats an account without an email as not joined", async () => {
    verifySpy.mockResolvedValue({ uid: "u1" });
    const response = await GET(request());
    expect(await response.json()).toEqual({ joined: false, members: 4 });
    expect(memberSpy).not.toHaveBeenCalled();
  });
});
