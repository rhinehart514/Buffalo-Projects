import { BUFFALO_BRAND } from "@/tokens/brand";
import { PUBLIC_EDITORIAL } from "@/tokens/semantic/colors";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { createCohortInterestConfirmationHandlers } from "../handler";

const confirmSpy = vi.fn();
const verifySpy = vi.fn();
const { GET, POST } = createCohortInterestConfirmationHandlers({
  confirmInterest: confirmSpy,
  logError: vi.fn(),
  siteUrl: "https://buffaloprojects.com",
  verifyToken: verifySpy,
});

const context = { params: Promise.resolve({ token: "signed-token" }) };

describe("cohort interest confirmation route", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    verifySpy.mockReturnValue({ valid: true, interestId: "ci_1" });
    confirmSpy.mockResolvedValue(true);
  });

  it("does not activate interest when an email scanner follows GET", async () => {
    const response = await GET(new Request("http://localhost"), context);
    const html = await response.text();

    expect(response.status).toBe(200);
    expect(html).toContain("Confirm working-room interest?");
    expect(html).toContain('method="post"');
    expect(html).toContain(`background: ${BUFFALO_BRAND.accent.primary}`);
    expect(html).toContain(`color: ${BUFFALO_BRAND.accent.foreground}`);
    expect(html).toContain(`background:${PUBLIC_EDITORIAL.canvas}`);
    expect(confirmSpy).not.toHaveBeenCalled();
  });

  it("activates verified interest only after explicit POST", async () => {
    const response = await POST(new Request("http://localhost"), context);
    const html = await response.text();

    expect(confirmSpy).toHaveBeenCalledWith("ci_1");
    expect(response.status).toBe(200);
    expect(html).toContain("Interest confirmed");
    expect(response.headers.get("x-robots-tag")).toBe("noindex, nofollow");
  });

  it("rejects an invalid token without touching stored interest", async () => {
    verifySpy.mockReturnValue({ valid: false, error: "invalid_signature" });

    const response = await POST(new Request("http://localhost"), context);

    expect(response.status).toBe(400);
    expect(confirmSpy).not.toHaveBeenCalled();
  });
});
