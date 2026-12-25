import { expect, it } from "vitest";

import { renderCohortInterestVerification } from "../interestEmailTemplates";

it("asks for confirmation through a working link, and says what to do if it was not you", () => {
  const rendered = renderCohortInterestVerification(
    "https://example.com/confirm?a=1&b=2",
  );

  expect(rendered.html).toContain(
    'href="https://example.com/confirm?a=1&amp;b=2"',
  );
  expect(rendered.text).toContain("https://example.com/confirm?a=1&b=2");
  expect(rendered.text).toContain("ignore this message");
});
