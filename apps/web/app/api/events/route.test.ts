import { searchEventsMcpInputSchema } from "@buffalo/schema";
import { describe, expect, it } from "vitest";

import { searchAgentEvents } from "@/events/agentEvents";
import { GET } from "./route";

const request = (query = "") =>
  new Request(`https://buffaloprojects.com/api/events${query}`);

describe("GET /api/events", () => {
  it("answers exactly what search_events answers for the same filters", async () => {
    const response = await GET(
      request("?limit=3&topic=tech,startups&from=2026-01-01"),
    );
    expect(response.status).toBe(200);
    expect(response.headers.get("cache-control")).toBe(
      "public, max-age=30, s-maxage=300, must-revalidate",
    );
    const body = await response.json();
    const viaMcp = await searchAgentEvents(
      searchEventsMcpInputSchema.parse({
        limit: 3,
        topic: ["tech", "startups"],
        from: "2026-01-01",
      }),
    );
    expect(body).toEqual(JSON.parse(JSON.stringify(viaMcp)));
    expect(body.pagination.limit).toBe(3);
    expect(body.guidance.organizerAuthority).toMatch(/organizer/);
  });

  it("reads q and repeated topic the same as query and a comma list", async () => {
    const a = await (
      await GET(request("?q=library&topic=tech&topic=maker"))
    ).json();
    const b = await (
      await GET(request("?query=library&topic=tech,maker"))
    ).json();
    expect(a).toEqual(b);
  });

  it("names the parameter it rejects", async () => {
    const badLimit = await GET(request("?limit=many"));
    expect(badLimit.status).toBe(400);
    expect((await badLimit.json()).error).toMatch(/^limit: /);

    const unknown = await GET(request("?city=buffalo"));
    expect(unknown.status).toBe(400);
    expect((await unknown.json()).error).toBe("Unknown parameter: city");

    const backwards = await GET(request("?from=2026-12-20&to=2026-12-01"));
    expect(backwards.status).toBe(400);
    expect(backwards.headers.get("cache-control")).toMatch(/no-store/);
  });

  it("lets ?via= through for the usage count", async () => {
    expect((await GET(request("?via=claude&limit=1"))).status).toBe(200);
  });
});
