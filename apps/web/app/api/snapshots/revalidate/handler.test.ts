// @vitest-environment node
import { describe, expect, it } from "vitest";

import { revalidateSnapshots } from "./handler";

import { cronAuthorized } from "@/lib/http/cronAuth";

function request(authorization?: string): Request {
  return new Request("https://buffaloprojects.com/api/snapshots/revalidate", {
    method: "POST",
    headers: authorization ? { Authorization: authorization } : {},
  });
}

function harness() {
  const tags: string[] = [];
  return {
    tags,
    dependencies: {
      authorized: (incoming: Request) =>
        cronAuthorized(incoming, "cron-secret"),
      revalidate: (tag: string) => {
        tags.push(tag);
      },
    },
  };
}

describe("revalidateSnapshots", () => {
  it("drops the live events cache for the refresh", () => {
    const { tags, dependencies } = harness();
    const response = revalidateSnapshots(
      request("Bearer cron-secret"),
      dependencies,
    );
    expect(response.status).toBe(200);
    expect(tags).toEqual(["snapshots:events"]);
  });

  it("refuses anyone without the cron secret", () => {
    const { tags, dependencies } = harness();
    expect(revalidateSnapshots(request(), dependencies).status).toBe(401);
    expect(
      revalidateSnapshots(request("Bearer wrong"), dependencies).status,
    ).toBe(401);
    expect(tags).toEqual([]);
  });

  it("checks the real cron secret when no dependencies are passed", () => {
    expect(revalidateSnapshots(request("Bearer guess")).status).toBe(401);
  });
});
