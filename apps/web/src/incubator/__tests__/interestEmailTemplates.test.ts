import { EMAIL_THEME } from "@/tokens/email";
import { describe, expect, it } from "vitest";

import { renderCohortInterestEmail } from "../interestEmailTemplates";

const requiredPromise = [
  "If a schedule is confirmed",
  "only about this planned working room",
  "remove your interest anytime",
  "not use it for marketing or referrals",
];

describe("cohort interest email templates", () => {
  it("requires mailbox confirmation before claiming registration", () => {
    const rendered = renderCohortInterestEmail("cohort.interestVerify", {
      confirmUrl: "https://example.com/confirm?a=1&b=2",
    });

    expect(rendered.subject).toBe(
      "Confirm your working-room interest — Buffalo Projects",
    );
    expect(rendered.text).toContain("before Buffalo Projects registers");
    expect(rendered.text).toContain("ignore this message");
    expect(rendered.html).toContain("https://example.com/confirm?a=1&amp;b=2");
    expect(rendered.html).toContain("background-color: #F5F4EF");
    expect(rendered.html).toContain(`background-color: ${EMAIL_THEME.primary}`);
    expect(rendered.html).toContain("color: #102A36");
    expect(rendered.html).not.toContain("${");
    expect(rendered.text).not.toContain("Your interest is registered.");
  });

  it.each([
    {
      template: "cohort.interestConfirmed",
      subject: "Interest registered — Buffalo Projects",
      confirmation:
        "Thanks. Your interest in the planned Buffalo Projects working room is registered.",
    },
    {
      template: "cohort.interestResubscribed",
      subject: "Interest registered again — Buffalo Projects",
      confirmation:
        "Your interest in the planned Buffalo Projects working room is registered again.",
    },
  ] as const)(
    "states the in-person planning and consent boundaries in $template",
    ({ template, subject, confirmation }) => {
      const rendered = renderCohortInterestEmail(template, {
        removeUrl: "https://example.com/remove?a=1&b=2",
      });

      expect(rendered.subject).toBe(subject);
      expect(rendered.text).toContain(confirmation);
      expect(rendered.text).toContain(
        "If a schedule is confirmed, we’ll email you the details and next steps.",
      );
      for (const promise of requiredPromise) {
        expect(rendered.text).toContain(promise);
      }
      expect(rendered.html).toContain("https://example.com/remove?a=1&amp;b=2");
      expect(rendered.html).not.toContain("Manage notification preferences");
    },
  );
});
