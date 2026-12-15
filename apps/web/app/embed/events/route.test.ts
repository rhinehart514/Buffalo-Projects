import { describe, expect, it } from "vitest";

import { GET } from "./route";

describe("GET /embed/events", () => {
  it("lists startup events by default and is framable from any site", async () => {
    const response = await GET(
      new Request("https://buffaloprojects.com/embed/events"),
    );
    const body = await response.text();

    expect(response.status).toBe(200);
    expect(response.headers.get("content-security-policy")).toContain(
      "frame-ancestors *",
    );
    expect(body).toContain("Startup");
    expect(body).toContain("/events/topic/startups?via=embed");
    expect(body).toContain(
      'via <a href="https://buffaloprojects.com/?via=embed"',
    );
  });

  it("answers an unknown topic with 404", async () => {
    const response = await GET(
      new Request("https://buffaloprojects.com/embed/events?topic=nope"),
    );
    expect(response.status).toBe(404);
  });
});
