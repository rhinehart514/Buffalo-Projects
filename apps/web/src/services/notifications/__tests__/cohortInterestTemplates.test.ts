import { describe, expect, it } from "vitest";

import { renderTemplate } from "../templates";

const requiredPromise = [
  "No date has been set",
  "no seat is reserved",
  "only with event communications",
  "remove your interest anytime",
  "not use it for marketing or referrals",
];

describe("cohort interest email templates", () => {
  it.each([
    {
      template: "cohort.interestConfirmed",
      subject: "We have your cohort availability",
      availability:
        "Thanks. We have your availability for a Buffalo Projects cohort.",
    },
    {
      template: "cohort.interestResubscribed",
      subject: "We have your cohort availability again",
      availability:
        "We have your availability for a Buffalo Projects cohort again.",
    },
  ] as const)(
    "states the in-person planning and consent boundaries in $template",
    ({ template, subject, availability }) => {
      const rendered = renderTemplate(template, "email", {
        removeUrl: "https://example.com/remove?a=1&b=2",
      });

      expect(rendered.subject).toBe(subject);
      expect(rendered.text).toContain(availability);
      expect(rendered.text).toContain(
        "Once we find a time that works for enough people, we’ll email you the details.",
      );
      for (const text of requiredPromise) {
        expect(rendered.text).toContain(text);
      }
      expect(rendered.html).toContain("https://example.com/remove?a=1&amp;b=2");
      expect(rendered.html).not.toContain("Manage notification preferences");
    },
  );
});
