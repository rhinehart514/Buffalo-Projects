import { NextRequest } from "next/server";
import { describe, expect, it } from "vitest";

import { proxy } from "../../../proxy";

describe("middleware jobs report addresses", () => {
  it("moves a first-edition URL to its month page permanently", () => {
    const response = proxy(
      new NextRequest(
        "https://buffaloprojects.com/reports/buffalo-jobs-september-2026",
      ),
    );

    expect(response.status).toBe(308);
    expect(response.headers.get("location")).toBe(
      "https://buffaloprojects.com/reports/buffalo-jobs/2026-09",
    );
  });

  it("leaves the edition CSVs where they are", () => {
    const response = proxy(
      new NextRequest(
        "https://buffaloprojects.com/reports/buffalo-jobs-september-2026.csv",
      ),
    );

    expect(response.headers.has("location")).toBe(false);
  });
});
