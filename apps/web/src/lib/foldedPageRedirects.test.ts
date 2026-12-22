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

  it("sends /methodology to its one page", () => {
    expect(at("/methodology")).toBe(
      "https://buffaloprojects.com/methodology/jobs-and-events",
    );
    expect(at("/methodology/jobs-and-events")).toBeUndefined();
  });

  it("carries a checked address into Your projects", () => {
    expect(at("/check?address=example.com")).toBe(
      "https://buffaloprojects.com/projects?start=example.com",
    );
    expect(at("/check")).toBe("https://buffaloprojects.com/projects");
    expect(at("/check/badge.svg")).toBe("https://buffaloprojects.com/projects");
  });

  it("sends the pages merged on December 21 to their one page, query kept", () => {
    const site = "https://buffaloprojects.com";
    expect(at("/week")).toBe(`${site}/saved`);
    expect(at("/week?utm_source=email")).toBe(`${site}/saved?utm_source=email`);
    expect(at("/map?saved=1")).toBe(`${site}/saved`);
    expect(at("/?saved=1&utm_source=x")).toBe(`${site}/saved?utm_source=x`);
    expect(at("/sources?connect=github&project=tract")).toBe(
      `${site}/projects?view=sources&connect=github&project=tract`,
    );
    expect(at("/new-this-week/")).toBe(`${site}/jobs?show=new`);
    expect(at("/guides/ai-events-buffalo")).toBe(
      `${site}/guides/learn-ai-buffalo`,
    );
    expect(at("/guides/wny-ai-resources")).toBe(
      `${site}/guides/learn-ai-buffalo`,
    );
    expect(at("/chatgpt?ref=x")).toBe(`${site}/developers?ref=x#chatgpt`);
    expect(at("/map?q=welder")).toBeUndefined();
    expect(at("/guides/learn-ai-buffalo")).toBeUndefined();
  });

  it("sends the retired vision and Build Season pages home", () => {
    for (const path of [
      "/vision",
      "/vision/jobs",
      "/build-season",
      "/build-season/events?utm_source=x",
    ]) {
      expect(at(path)).toBe("https://buffaloprojects.com/");
    }
    expect(at("/visionary")).toBeUndefined();
  });

  it("sends an event's retired stage screen to the event", () => {
    expect(at("/events/hosted-abc123abc123/stage")).toBe(
      "https://buffaloprojects.com/events/hosted-abc123abc123",
    );
    expect(at("/events/hosted-abc123abc123/stage/")).toBe(
      "https://buffaloprojects.com/events/hosted-abc123abc123",
    );
    expect(at("/events/stage")).toBeUndefined();
  });

  it("sends /field to the map and leaves live pages alone", () => {
    expect(at("/field")).toBe("https://buffaloprojects.com/");
    expect(at("/events")).toBeUndefined();
    expect(at("/events/some-event-2026-12-10")).toBeUndefined();
    expect(at("/projects")).toBeUndefined();
  });
});
