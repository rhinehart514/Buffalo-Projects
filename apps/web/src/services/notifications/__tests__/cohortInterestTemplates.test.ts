import { describe, expect, it } from "vitest";

import { renderTemplate } from "../templates";

const requiredPromise = [
  "When the schedule is ready",
  "only with event communications",
  "remove your interest anytime",
  "not use it for marketing or referrals",
];

describe("cohort interest email templates", () => {
  it("requires mailbox confirmation before claiming registration", () => {
    const rendered = renderTemplate("cohort.interestVerify", "email", {
      confirmUrl: "https://example.com/confirm?a=1&b=2",
    });

    expect(rendered.subject).toBe(
      "Confirm your Open Cohort interest — Buffalo Projects",
    );
    expect(rendered.text).toContain("before Buffalo Projects registers");
    expect(rendered.text).toContain("ignore this message");
    expect(rendered.html).toContain("https://example.com/confirm?a=1&amp;b=2");
    expect(rendered.html).not.toContain("${");
    expect(rendered.text).not.toContain("Your interest is registered.");
  });

  it.each([
    {
      template: "cohort.interestConfirmed",
      subject: "Interest registered — Buffalo Projects",
      confirmation:
        "Thanks. Your interest in a Buffalo Projects cohort is registered.",
    },
    {
      template: "cohort.interestResubscribed",
      subject: "Interest registered again — Buffalo Projects",
      confirmation:
        "Your interest in a Buffalo Projects cohort is registered again.",
    },
  ] as const)(
    "states the in-person planning and consent boundaries in $template",
    ({ template, subject, confirmation }) => {
      const rendered = renderTemplate(template, "email", {
        removeUrl: "https://example.com/remove?a=1&b=2",
      });

      expect(rendered.subject).toBe(subject);
      expect(rendered.text).toContain(confirmation);
      expect(rendered.text).toContain(
        "When the schedule is ready, we’ll email you the details and next steps.",
      );
      for (const text of requiredPromise) {
        expect(rendered.text).toContain(text);
      }
      expect(rendered.html).toContain("https://example.com/remove?a=1&amp;b=2");
      expect(rendered.html).not.toContain("Manage notification preferences");
    },
  );
});
