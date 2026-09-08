import { BUFFALO_BRAND } from "@/tokens/brand";
import { PUBLIC_EDITORIAL } from "@/tokens/semantic/colors";
import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/incubator/interestToken", () => ({
  verifyCohortInterestRemovalToken: vi.fn(),
}));
vi.mock("@/incubator/interest", () => ({
  unsubscribeCohortInterest: vi.fn(),
}));
vi.mock("@/utils/env", () => ({
  getSiteUrl: vi.fn(() => "https://buffaloprojects.com"),
}));
vi.mock("@/utils/logger", () => ({
  logger: { error: vi.fn() },
}));

import { GET, POST } from "../route";
import { verifyCohortInterestRemovalToken } from "@/incubator/interestToken";
import { unsubscribeCohortInterest } from "@/incubator/interest";

const params = { params: Promise.resolve({ token: "signed-token" }) };

describe("/api/cohort-interest/unsubscribe/[token]", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(verifyCohortInterestRemovalToken).mockReturnValue({
      valid: true,
      interestId: "ci_1",
    });
    vi.mocked(unsubscribeCohortInterest).mockResolvedValue(true);
  });

  it("does not unsubscribe on an email-scanner GET", async () => {
    const response = await GET(new Request("http://localhost"), params);
    const html = await response.text();

    expect(response.status).toBe(200);
    expect(html).toContain("Remove cohort interest?");
    expect(html).toContain('method="post"');
    expect(html).toContain(`background: ${BUFFALO_BRAND.accent.primary}`);
    expect(html).toContain(`color: ${BUFFALO_BRAND.accent.foreground}`);
    expect(html).toContain(`background:${PUBLIC_EDITORIAL.canvas}`);
    expect(unsubscribeCohortInterest).not.toHaveBeenCalled();
  });

  it("unsubscribes only after an explicit POST", async () => {
    const response = await POST(
      new Request("http://localhost", { method: "POST" }),
      params,
    );
    const html = await response.text();

    expect(response.status).toBe(200);
    expect(unsubscribeCohortInterest).toHaveBeenCalledWith("ci_1");
    expect(html).toContain("Interest removed");
    expect(html).toContain("register again anytime");
  });

  it("rejects an expired token without changing state", async () => {
    vi.mocked(verifyCohortInterestRemovalToken).mockReturnValue({
      valid: false,
      error: "expired",
    });

    const response = await POST(
      new Request("http://localhost", { method: "POST" }),
      params,
    );

    expect(response.status).toBe(410);
    expect(unsubscribeCohortInterest).not.toHaveBeenCalled();
  });
});
