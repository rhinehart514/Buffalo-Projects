import { expect, it } from "vitest";

import { savedIdOf, savedPathOf } from "./savedId";

it("names an event’s page by the id its map item has, so both are one save", () => {
  expect(savedIdOf("/events/hiring-night")).toBe("event:hiring-night");
});

it("goes from a page to its id and back", () => {
  for (const path of [
    "/jobs/acme-cook-1x2y",
    "/events/hiring-night",
    "/funding/luminate",
    "/tuesdays",
  ]) {
    expect(savedPathOf(savedIdOf(path) ?? "")).toBe(path);
  }
});

it("has no id for a list of things, and no page for the map’s own items", () => {
  expect(savedIdOf("/jobs/employer/acme")).toBeNull();
  expect(savedIdOf("https://example.com")).toBeNull();
  expect(savedPathOf("organization:acme")).toBeNull();
});
