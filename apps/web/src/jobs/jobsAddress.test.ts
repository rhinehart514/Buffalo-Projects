import { describe, expect, it } from "vitest";

import { jobsRoute } from "./jobsAddress";

const at = (path: string) => jobsRoute(new URL(path, "https://example.test"));

describe("jobsRoute", () => {
  it("leaves plain /jobs to the cached page", () => {
    expect(at("/jobs")).toBeNull();
    expect(at("/jobs?utm_source=x")).toBeNull();
  });

  it("serves a search or a chip from /jobs/search, query intact", () => {
    const search = at("/jobs?q=nurse");
    expect(search?.kind).toBe("rewrite");
    expect(search?.url.pathname).toBe("/jobs/search");
    expect(search?.url.searchParams.get("q")).toBe("nurse");
    expect(at("/jobs?show=pay")?.url.pathname).toBe("/jobs/search");
  });

  it("sends a cleared search back to plain /jobs", () => {
    const cleared = at("/jobs?q=&utm_source=x");
    expect(cleared?.kind).toBe("redirect");
    expect(cleared?.url.pathname).toBe("/jobs");
    expect(cleared?.url.searchParams.has("q")).toBe(false);
    expect(cleared?.url.searchParams.get("utm_source")).toBe("x");
  });

  it("keeps one public address for the searched list", () => {
    const direct = at("/jobs/search?q=nurse");
    expect(direct?.kind).toBe("redirect");
    expect(direct?.url.pathname).toBe("/jobs");
    expect(direct?.url.searchParams.get("q")).toBe("nurse");
    expect(at("/jobs/search")?.url.href).toBe("https://example.test/jobs");
  });

  it("ignores job records", () => {
    expect(at("/jobs/acme-engineer-1abc?q=x")).toBeNull();
  });
});
