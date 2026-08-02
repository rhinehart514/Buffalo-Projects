import { describe, expect, it } from "vitest";

import { renderTemplate } from "../templates";

const requiredPromise = [
  "Dates are not announced yet",
  "no seat is reserved",
  "only with event communications",
  "remove your interest anytime",
  "not use it for marketing or referrals",
];

describe("cohort interest email templates", () => {
  it.each([
    {
      template: "cohort.interestConfirmed",
      subject: "Your Buffalo Projects first-room interest",
      availability: "Thanks. Your interest is registered.",
    },
    {
      template: "cohort.interestResubscribed",
      subject: "Your Buffalo Projects first-room interest is active again",
      availability: "Your first-room interest is registered again.",
    },
  ] as const)(
    "states the in-person planning and consent boundaries in $template",
    ({ template, subject, availability }) => {
      const rendered = renderTemplate(template, "email", {
        removeUrl: "https://example.com/remove?a=1&b=2",
      });

      expect(rendered.subject).toBe(subject);
      expect(rendered.text).toContain(availability);
      expect(rendered.text).toContain("469 Franklin Makerspace");
      expect(rendered.text).toContain("Twice monthly, 5–8 PM");
      for (const text of requiredPromise) {
        expect(rendered.text).toContain(text);
      }
      expect(rendered.html).toContain("https://example.com/remove?a=1&amp;b=2");
      expect(rendered.html).not.toContain("Manage notification preferences");
    },
  );
});
