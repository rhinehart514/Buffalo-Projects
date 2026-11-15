import { describe, expect, it } from "vitest";

import { authContext } from "../authContext";

describe("destination-specific authentication context", () => {
  it.each([
    ["/organizations/tech-buffalo/claim", "Organization stewardship"],
    ["/app/project-one", "Your work"],
    [null, "Your work"],
  ])("keeps %s connected to its task", (destination, eyebrow) => {
    expect(authContext(destination).eyebrow).toBe(eyebrow);
  });

  it("does not interpret a similar project or public path as a claim", () => {
    expect(authContext("/app/profile-draft").eyebrow).toBe("Your work");
    expect(authContext("/organizations/example").eyebrow).toBe("Your work");
    expect(authContext("/manage").eyebrow).toBe("Your work");
  });
});
