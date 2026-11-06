import { describe, expect, it } from "vitest";

import { renderCohortInterestVerification } from "../interestEmailTemplates";

describe("cohort interest email templates", () => {
  it("requires mailbox confirmation before claiming registration", () => {
    const rendered = renderCohortInterestVerification(
      "https://example.com/confirm?a=1&b=2",
    );

    expect(rendered.subject).toBe("Confirm your interest — Buffalo Projects");
    expect(rendered.text).toContain("before Buffalo Projects registers");
    expect(rendered.text).toContain("ignore this message");
    expect(rendered.html).toContain("https://example.com/confirm?a=1&amp;b=2");
    expect(rendered.html).not.toContain("${");
    expect(rendered.text).not.toContain("Your interest is registered.");
  });
});
