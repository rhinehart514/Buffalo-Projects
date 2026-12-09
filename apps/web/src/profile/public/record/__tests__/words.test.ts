import { describe, expect, it } from "vitest";

import { factLabel, NEXT_STEP, STAGE_ORDER } from "../words";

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

describe("NEXT_STEP", () => {
  it("gives every Stage one next step, each naming evidence, never a form", () => {
    for (const stage of STAGE_ORDER) {
      expect(NEXT_STEP[stage].line).not.toMatch(/fill in|type your/iu);
    }
    expect(NEXT_STEP.live.act).toBe("share");
  });
});
