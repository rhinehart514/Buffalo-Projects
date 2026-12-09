import { describe, expect, it } from "vitest";

import { skillLabel } from "../skillLabels";

describe("skill labels", () => {
  it("labels tags the way people write them", () => {
    expect(skillLabel("sql")).toBe("SQL");
    expect(skillLabel("soldering")).toBe("Soldering");
    expect(skillLabel("rn license")).toBe("RN license");
    expect(skillLabel("node.js")).toBe("Node.js");
  });
});
