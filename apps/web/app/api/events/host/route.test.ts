import { describe, expect, it } from "vitest";

import { GET, POST } from "./route";

describe("/api/events/host", () => {
  it("asks a signed-out person to sign in, to read or to ask", async () => {
    const read = await GET(new Request("http://localhost/api/events/host"));
    expect(read.status).toBe(401);
    expect(read.headers.get("cache-control")).toBe("private, no-store");
    const ask = await POST(
      new Request("http://localhost/api/events/host", {
        method: "POST",
        body: "{}",
      }),
    );
    expect(ask.status).toBe(401);
  });

  it("does not take a forged token as a sign-in", async () => {
    const response = await POST(
      new Request("http://localhost/api/events/host", {
        method: "POST",
        headers: { authorization: "Bearer not-a-token" },
        body: "{}",
      }),
    );
    expect(response.status).toBe(401);
  });
});
