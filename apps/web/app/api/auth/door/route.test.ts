// @vitest-environment node
import { describe, expect, it } from "vitest";

import { POST as complete } from "./complete/route";
import { POST } from "./route";

describe("/api/auth/door", () => {
  it("refuses a request from another origin before reading anything", async () => {
    const response = await POST(
      new Request("https://bp.test/api/auth/door", {
        method: "POST",
        headers: { origin: "https://elsewhere.example" },
        body: JSON.stringify({ email: "a@b.co" }),
      }),
    );
    expect(response.status).toBe(403);
  });

  it("asks someone with no sign-in to sign in before completing a door", async () => {
    const response = await complete(
      new Request("https://bp.test/api/auth/door/complete", {
        method: "POST",
        body: JSON.stringify({ door: "A".repeat(24) }),
      }),
    );
    expect(response.status).toBe(401);
  });
});
