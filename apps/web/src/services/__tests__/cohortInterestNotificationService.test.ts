import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const { sendMail, renderTemplate, generateToken } = vi.hoisted(() => ({
  sendMail: vi.fn(),
  renderTemplate: vi.fn(() => ({
    subject: "subject",
    html: "<p>body</p>",
    text: "body",
  })),
  generateToken: vi.fn(() => "signed-token"),
}));

vi.mock("@/services/emailTransport", () => ({
  SMTP_FROM: "Buffalo <hello@example.com>",
  transporter: { sendMail },
}));
vi.mock("@/services/notifications/templates", () => ({ renderTemplate }));
vi.mock("@/lib/cohortInterestToken", () => ({
  generateCohortInterestRemovalToken: generateToken,
}));
vi.mock("@/utils/env", () => ({
  getSiteUrl: vi.fn(() => "https://buffaloprojects.com"),
}));
vi.mock("@/utils/logger", () => ({
  logger: { info: vi.fn(), error: vi.fn() },
}));

import { sendCohortInterestConfirmation } from "../cohortInterestNotificationService";

describe("cohort interest notification service", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    process.env["SMTP_USER"] = "smtp-user";
    process.env["SMTP_PASS"] = "smtp-pass";
    sendMail.mockResolvedValue({ messageId: "message-1" });
  });

  afterEach(() => {
    delete process.env["SMTP_USER"];
    delete process.env["SMTP_PASS"];
  });

  it("sends first-time confirmation with an opaque removal link", async () => {
    const result = await sendCohortInterestConfirmation({
      id: "ci_1",
      email: "builder@example.com",
    });

    expect(result).toEqual({ sent: true });
    expect(generateToken).toHaveBeenCalledWith("ci_1");
    expect(renderTemplate).toHaveBeenCalledWith(
      "cohort.interestConfirmed",
      "email",
      {
        removeUrl:
          "https://buffaloprojects.com/api/cohort-interest/unsubscribe/signed-token",
      },
    );
    expect(sendMail).toHaveBeenCalledWith(
      expect.objectContaining({ to: "builder@example.com" }),
    );
  });

  it("uses the resubscription acknowledgment when consent is restored", async () => {
    await sendCohortInterestConfirmation({
      id: "ci_1",
      email: "builder@example.com",
      resubscribed: true,
    });

    expect(renderTemplate).toHaveBeenCalledWith(
      "cohort.interestResubscribed",
      "email",
      expect.any(Object),
    );
  });
});
