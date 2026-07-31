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
  it.each(["cohort.interestConfirmed", "cohort.interestResubscribed"] as const)(
    "states the consent boundary in %s",
    (template) => {
      const rendered = renderTemplate(template, "email", {
        removeUrl: "https://example.com/remove?a=1&b=2",
      });

      for (const text of requiredPromise) {
        expect(rendered.text).toContain(text);
      }
      expect(rendered.html).toContain("https://example.com/remove?a=1&amp;b=2");
      expect(rendered.html).not.toContain("Manage notification preferences");
    },
  );
});
