import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/lib/http/adminAuth", () => ({ verifyAdmin: vi.fn() }));
vi.mock("@/incubator/interest", () => ({
  listCohortInterests: vi.fn(),
}));
vi.mock("@/utils/logger", () => ({
  logger: { error: vi.fn() },
}));

import { GET } from "../route";
import { verifyAdmin } from "@/lib/http/adminAuth";
import { listCohortInterests } from "@/incubator/interest";

describe("GET /api/admin/cohort/interests", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(verifyAdmin).mockResolvedValue({ uid: "admin-1" } as never);
    vi.mocked(listCohortInterests).mockResolvedValue({
      interests: [],
      nextCreatedAt: null,
    });
  });

  it("requires an admin", async () => {
    vi.mocked(verifyAdmin).mockResolvedValue(null);

    const response = await GET(new Request("http://localhost"));

    expect(response.status).toBe(401);
    expect(listCohortInterests).not.toHaveBeenCalled();
  });

  it("returns the interest records without legacy applications", async () => {
    vi.mocked(listCohortInterests).mockResolvedValue({
      interests: [
        {
          id: "ci_1",
          email: "builder@example.com",
          exploration: "Civic hardware",
          source: "open_cohorts_landing",
          status: "active",
          communicationConsent: true,
          communicationConsentAt: new Date("2026-07-31T10:00:00Z"),
          createdAt: new Date("2026-07-31T10:00:00Z"),
          updatedAt: new Date("2026-07-31T10:00:00Z"),
          unsubscribedAt: null,
        },
      ],
      nextCreatedAt: null,
    });

    const response = await GET(new Request("http://localhost"));
    const body = await response.json();

    expect(response.status).toBe(200);
    expect(listCohortInterests).toHaveBeenCalledWith({ limit: 100 });
    expect(body.data[0]).toMatchObject({
      email: "builder@example.com",
      exploration: "Civic hardware",
      status: "active",
    });
  });
});
