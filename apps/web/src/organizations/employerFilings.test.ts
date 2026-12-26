import { describe, expect, it } from "vitest";

import { filedOrganizationName } from "@/publicData/employerNames";

describe("employer filings", () => {
  it("drops trailing legal forms from a filed name", () => {
    expect(filedOrganizationName("MOOG, INC.")).toBe("MOOG");
    expect(filedOrganizationName("Example Holdings Co., Inc.")).toBe(
      "Example Holdings",
    );
    expect(filedOrganizationName("Inc.")).toBe("Inc.");
  });
});
