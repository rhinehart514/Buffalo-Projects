import { NextRequest } from "next/server";
import { describe, expect, it } from "vitest";

import { proxy } from "../../../proxy";

describe("middleware /data", () => {
  it("sends /data to the jobs data permanently, query intact", () => {
    const response = proxy(
      new NextRequest("https://buffaloprojects.com/data?ref=x"),
    );
    expect(response.status).toBe(308);
    expect(response.headers.get("location")).toBe(
      "https://buffaloprojects.com/data/jobs?ref=x",
    );
  });

  it("leaves /data/jobs and its files alone", () => {
    for (const path of ["/data/jobs", "/data/jobs/jobs.csv"]) {
      const response = proxy(
        new NextRequest(`https://buffaloprojects.com${path}`),
      );
      expect(response.headers.has("location")).toBe(false);
    }
  });
});
