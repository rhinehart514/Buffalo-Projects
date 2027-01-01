import { describe, expect, it } from "vitest";

import { jobsRoute } from "./jobsAddress";

const at = (path: string) => jobsRoute(new URL(path, "https://example.test"));

describe("jobsRoute", () => {
  it("leaves plain /jobs to the cached page", () => {
    expect(at("/jobs")).toBeNull();
    expect(at("/jobs?utm_source=x")).toBeNull();
  });

  it("serves a search from /jobs/search, query and chip intact", () => {
    const search = at("/jobs?q=nurse&show=pay");
    expect(search?.kind).toBe("rewrite");
    expect(search?.url.pathname).toBe("/jobs/search");
    expect(search?.url.searchParams.get("q")).toBe("nurse");
    expect(search?.url.searchParams.get("show")).toBe("pay");
  });

  it("serves a chip alone from its cached page", () => {
    const chip = at("/jobs?show=pay&q=");
    expect(chip?.kind).toBe("rewrite");
    expect(chip?.url.pathname).toBe("/jobs/show/pay");
    expect(chip?.url.search).toBe("");
  });

  it("sends an unknown chip back to plain /jobs", () => {
    const unknown = at("/jobs?show=astronaut");
    expect(unknown?.kind).toBe("redirect");
    expect(unknown?.url.href).toBe("https://example.test/jobs");
  });

  it("keeps one public address for a chip's page", () => {
    const direct = at("/jobs/show/remote");
    expect(direct?.kind).toBe("redirect");
    expect(direct?.url.href).toBe("https://example.test/jobs?show=remote");
    expect(at("/jobs/show/astronaut")?.url.href).toBe(
      "https://example.test/jobs",
    );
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

  it("serves a later page of any list from /jobs/search", () => {
    const later = at("/jobs?page=2&in=tech");
    expect(later?.kind).toBe("rewrite");
    expect(later?.url.href).toBe("https://example.test/jobs/search?page=2");
    expect(at("/jobs?show=new&page=3")?.url.pathname).toBe("/jobs/search");
    const town = at("/jobs/location/buffalo?page=2");
    expect(town?.kind).toBe("rewrite");
    expect(town?.url.pathname).toBe("/jobs/search");
    expect(town?.url.searchParams.get("in")).toBe("location/buffalo");
  });

  it("serves a collection's chip from /jobs/search, on any page", () => {
    const chip = at("/jobs/location/amherst?show=part-time");
    expect(chip?.kind).toBe("rewrite");
    expect(chip?.url.pathname).toBe("/jobs/search");
    expect(chip?.url.searchParams.get("in")).toBe("location/amherst");
    expect(chip?.url.searchParams.get("show")).toBe("part-time");
    expect(
      at("/jobs/sector/health-care?show=pay&page=2")?.url.searchParams.get(
        "page",
      ),
    ).toBe("2");
    // An unknown chip is the plain, cached page.
    expect(at("/jobs/location/amherst?show=astronaut")).toBeNull();
  });

  it("sends a first or unreadable page back to the list itself", () => {
    expect(at("/jobs?page=1")?.url.href).toBe("https://example.test/jobs");
    expect(at("/jobs?page=x")?.url.href).toBe("https://example.test/jobs");
    expect(at("/jobs?show=pay&page=1")?.url.pathname).toBe("/jobs/show/pay");
    expect(at("/jobs/tech?page=1")).toBeNull();
    expect(at("/jobs/acme-engineer-1abc?page=2")).toBeNull();
  });

  it("ignores job records", () => {
    expect(at("/jobs/acme-engineer-1abc?q=x")).toBeNull();
  });
});
