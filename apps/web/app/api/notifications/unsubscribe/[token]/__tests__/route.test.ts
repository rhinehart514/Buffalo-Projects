import { beforeEach, describe, expect, it, vi } from "vitest";

import { createNotificationUnsubscribeHandlers } from "../handler";

const updatePreference = vi.fn();
const verifyToken = vi.fn();
const { GET, POST } = createNotificationUnsubscribeHandlers({
  siteUrl: "https://buffaloprojects.com",
  updatePreference,
  verifyToken,
});

const context = { params: Promise.resolve({ token: "signed-token" }) };

describe("notification unsubscribe route", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    verifyToken.mockReturnValue({
      valid: true,
      data: { builderId: "builder-1", templateKey: "digest.weeklyBuilder" },
    });
  });

  it("does not mutate preferences when an email scanner follows GET", async () => {
    const response = await GET(new Request("http://localhost"), context);
    const html = await response.text();

    expect(response.status).toBe(200);
    expect(html).toContain("Stop these emails?");
    expect(html).toContain('method="post"');
    expect(updatePreference).not.toHaveBeenCalled();
  });

  it("updates preferences only after POST and returns a live confirmation", async () => {
    const response = await POST(new Request("http://localhost"), context);
    const html = await response.text();

    expect(response.status).toBe(200);
    expect(updatePreference).toHaveBeenCalledWith(
      "builder-1",
      "digest.weeklyBuilder",
    );
    expect(html).toContain("Email preference updated");
    expect(response.headers.get("x-robots-tag")).toBe("noindex, nofollow");
    expect(response.headers.get("location")).toBeNull();
  });
});
