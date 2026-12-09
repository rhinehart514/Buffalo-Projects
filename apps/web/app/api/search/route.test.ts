import { describe, expect, it } from "vitest";
import { z } from "zod";

import { dynamic, GET, runtime } from "./route";

const QuickFindBody = z.object({
  jobs: z.array(z.object({ href: z.string() })),
  events: z.array(z.object({ href: z.string() })),
});

// The route as Next mounts it: the real rate limit and the published Map
// records the build bundles.
describe("/api/search route", () => {
  it("is a dynamic Node route", () => {
    expect(dynamic).toBe("force-dynamic");
    expect(runtime).toBe("nodejs");
  });

  it("answers a query from the published Map records", async () => {
    const response = await GET(
      new Request("https://buffaloprojects.com/api/search?q=buffalo"),
    );
    expect(response.status).toBe(200);
    const body = QuickFindBody.parse(await response.json());
    for (const hit of [...body.jobs, ...body.events]) {
      expect(hit.href.startsWith("/")).toBe(true);
    }
  });

  it("rejects a blank query", async () => {
    const response = await GET(
      new Request("https://buffaloprojects.com/api/search?q=%20"),
    );
    expect(response.status).toBe(400);
  });
});
