import { afterEach, describe, expect, it, vi } from "vitest";

import { POST } from "../route";

describe("the 469 Franklin route as deployed", () => {
  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it("refuses sign-ups that don't carry the shared secret", async () => {
    vi.stubEnv("COHORT_INTEREST_469_FRANKLIN_SECRET", "deployed-secret");
    const response = await POST(
      new Request("http://localhost/api/cohort-interest/469-franklin", {
        method: "POST",
        headers: {
          "content-type": "application/json",
          authorization: "Bearer someone-else",
        },
        body: '{"email":"person@example.com","communicationConsent":true}',
      }),
    );

    expect(response.status).toBe(401);
  });
});
