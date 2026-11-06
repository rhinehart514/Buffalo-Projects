import { createHash } from "node:crypto";

import { EMAIL_THEME } from "@/tokens/email";
import { describe, expect, it } from "vitest";

import { renderCohortInterestVerification } from "../interestEmailTemplates";

describe("cohort interest email templates", () => {
  it("requires mailbox confirmation before claiming registration", () => {
    const rendered = renderCohortInterestVerification(
      "https://example.com/confirm?a=1&b=2",
    );

    expect(
      createHash("sha256").update(JSON.stringify(rendered)).digest("hex"),
    ).toBe("0bf55d314022eb0ed251105d7b5e8c742cbb364a8bfcfddcd0762038ab9b21ab");
    expect(rendered.subject).toBe("Confirm your interest — Buffalo Projects");
    expect(rendered.text).toContain("before Buffalo Projects registers");
    expect(rendered.text).toContain("ignore this message");
    expect(rendered.html).toContain("https://example.com/confirm?a=1&amp;b=2");
    expect(rendered.html).toContain("background-color: #F5F4EF");
    expect(rendered.html).toContain(`background-color: ${EMAIL_THEME.primary}`);
    expect(rendered.html).toContain("color: #102A36");
    expect(rendered.html).not.toContain("${");
    expect(rendered.text).not.toContain("Your interest is registered.");
  });
});
