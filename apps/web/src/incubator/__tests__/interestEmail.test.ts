import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const { sendMail, renderCohortInterestEmail, generateToken } = vi.hoisted(
  () => ({
    sendMail: vi.fn(),
    renderCohortInterestEmail: vi.fn(() => ({
      subject: "subject",
      html: "<p>body</p>",
      text: "body",
    })),
    generateToken: vi.fn(() => "signed-token"),
  }),
);

vi.mock("@/services/emailTransport", () => ({
  smtpFromAddress: () => "Buffalo <hello@example.com>",
  createSmtpTransport: () => ({ sendMail }),
}));
vi.mock("@/incubator/interestEmailTemplates", () => ({
  renderCohortInterestEmail,
}));
vi.mock("@/incubator/interestConfirmationToken", () => ({
  generateCohortInterestConfirmationToken: generateToken,
}));
vi.mock("@/utils/env", () => ({
  getSiteUrl: vi.fn(() => "https://buffaloprojects.com"),
}));
vi.mock("@/utils/logger", () => ({
  logger: { info: vi.fn(), error: vi.fn() },
}));

import { sendCohortInterestVerification } from "../interestEmail";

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

  it("sends mailbox verification with an opaque confirmation link", async () => {
    const result = await sendCohortInterestVerification({
      id: "ci_1",
      email: "builder@example.com",
    });

    expect(result).toEqual({ sent: true });
    expect(generateToken).toHaveBeenCalledWith("ci_1");
    expect(renderCohortInterestEmail).toHaveBeenCalledWith(
      "cohort.interestVerify",
      {
        confirmUrl:
          "https://buffaloprojects.com/api/cohort-interest/confirm/signed-token",
      },
    );
    expect(sendMail).toHaveBeenCalledWith(
      expect.objectContaining({ to: "builder@example.com" }),
    );
  });
});
