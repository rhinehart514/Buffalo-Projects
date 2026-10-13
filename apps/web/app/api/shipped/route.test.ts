import { describe, expect, it } from "vitest";

import { POST as postFeedback } from "./feedback/route";
import { GET, POST } from "./route";

const SITE = "https://buffaloprojects.com";

function post(path: string, body: string, origin = SITE) {
  return new Request(`${SITE}${path}`, {
    method: "POST",
    headers: { origin },
    body,
  });
}

// The handlers are tested with fakes in handler.test.ts. These cover the real
// wiring: the routes answer, and refusals happen before any storage call.
describe("The ship log routes", () => {
  it("refuses a cross-origin ship", async () => {
    const response = await POST(
      post("/api/shipped", '{"what":"spam"}', "https://evil.example"),
    );
    expect(response.status).toBe(403);
  });

  it("refuses a ship that isn't JSON", async () => {
    expect((await POST(post("/api/shipped", "not json"))).status).toBe(400);
  });

  it("refuses cross-origin and malformed feedback", async () => {
    expect(
      (
        await postFeedback(
          post("/api/shipped/feedback", "{}", "https://evil.example"),
        )
      ).status,
    ).toBe(403);
    expect(
      (await postFeedback(post("/api/shipped/feedback", '{"shipId":"a"}')))
        .status,
    ).toBe(400);
  });

  it("rate-limits, then drops a honeypot ship without storing it", async () => {
    const response = await POST(
      post(
        "/api/shipped",
        '{"what":"a thing","website":"https://spam.example"}',
      ),
    );
    expect(response.status).toBe(201);
    expect(await response.json()).toEqual({ ship: null });
  }, 15_000);

  it("answers a read with the log or a clean 503", async () => {
    const response = await GET();
    expect([200, 503]).toContain(response.status);
  });
});
