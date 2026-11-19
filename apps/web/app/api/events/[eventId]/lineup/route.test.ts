import { describe, expect, it } from "vitest";

import { DELETE, GET, PATCH, POST } from "./route";

const params = (eventId: string) => ({ params: Promise.resolve({ eventId }) });
const URL_BASE = "http://localhost/api/events/posted-nope/lineup";

describe("/api/events/[eventId]/lineup", () => {
  it("answers 404 for an event without a lineup", async () => {
    const response = await GET(new Request(URL_BASE), params("posted-nope"));
    expect(response.status).toBe(404);
    expect(response.headers.get("cache-control")).toBe("no-store");
  });

  it("takes a same-site write through the rate limit to the event lookup", async () => {
    const response = await POST(
      new Request(URL_BASE, {
        method: "POST",
        headers: { origin: "http://localhost" },
        body: JSON.stringify({ name: "Dana", website: "" }),
      }),
      params("posted-nope"),
    );
    expect(response.status).toBe(404);
  });

  it("refuses writes from another site before reading anything", async () => {
    for (const handler of [POST, DELETE, PATCH]) {
      const response = await handler(
        new Request(URL_BASE, {
          method: "POST",
          headers: { origin: "https://evil.example" },
          body: "{}",
        }),
        params("posted-nope"),
      );
      expect(response.status).toBe(403);
    }
  });
});
