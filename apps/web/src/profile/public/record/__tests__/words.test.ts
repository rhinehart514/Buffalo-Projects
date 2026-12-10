import { describe, expect, it } from "vitest";

import { factLabel } from "../words";

describe("factLabel", () => {
  it("names the keys sources write in words a person reads", () => {
    expect(factLabel("commits30d")).toBe("Commits, 30 days");
    expect(factLabel("pushed")).toBe("Last push");
    expect(factLabel("homepage")).toBe("Website");
  });

  it("keeps a name a person already wrote, and spaces out any other key", () => {
    expect(factLabel("GitHub stars")).toBe("GitHub stars");
    expect(factLabel("weeklyVisitors")).toBe("Weekly visitors");
    expect(factLabel("open_issues")).toBe("Open issues");
  });
});
