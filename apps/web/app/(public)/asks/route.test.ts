import { NextRequest } from "next/server";
import { describe, expect, it } from "vitest";

import { GET } from "./route";

describe("/asks", () => {
  it.each([
    ["/asks", "/builders?show=asks"],
    ["/asks?query=%20design%20", "/builders?show=asks&query=design"],
    [
      "/asks?query=design&cursor=abc123",
      "/builders?show=asks&query=design&cursor=abc123",
    ],
    ["/asks?cursor=../bad&utm_source=x", "/builders?show=asks"],
  ])("permanently moves %s to the asks view of /builders", (path, location) => {
    const response = GET(new NextRequest(`https://buffaloprojects.com${path}`));
    expect(response.status).toBe(308);
    expect(response.headers.get("location")).toBe(
      `https://buffaloprojects.com${location}`,
    );
  });
});
