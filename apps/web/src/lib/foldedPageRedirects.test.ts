import { describe, expect, it } from "vitest";

import { foldedPageRedirect } from "./foldedPageRedirects";

const at = (path: string) =>
  foldedPageRedirect(new URL(path, "https://buffaloprojects.com"))?.toString();

describe("foldedPageRedirect", () => {
  it("sends the old event views to the week", () => {
    expect(at("/events/this-week")).toBe("https://buffaloprojects.com/events");
    expect(at("/events/this-weekend/")).toBe(
      "https://buffaloprojects.com/events?when=weekend",
    );
    expect(at("/tonight")).toBe(
      "https://buffaloprojects.com/events?when=today",
    );
  });

  it("carries a checked address into Your projects", () => {
    expect(at("/check?address=example.com")).toBe(
      "https://buffaloprojects.com/projects?start=example.com",
    );
    expect(at("/check")).toBe("https://buffaloprojects.com/projects");
    expect(at("/check/badge.svg?address=x")).toBe(
      "https://buffaloprojects.com/projects",
    );
  });

  it("sends /field to the map and leaves live pages alone", () => {
    expect(at("/field")).toBe("https://buffaloprojects.com/");
    expect(at("/events")).toBeUndefined();
    expect(at("/events/some-event-2026-12-10")).toBeUndefined();
    expect(at("/projects")).toBeUndefined();
  });
});
