import { expect, it } from "vitest";

import { whyFailed } from "./whyFailed";

it.each(["Failed to fetch", "Load failed", "NetworkError when attempting"])(
  "turns the browser's %j into something to do",
  (text) => {
    expect(whyFailed(text)).toContain("Check your connection");
  },
);

it("leaves our own words alone", () => {
  expect(whyFailed("That job was taken down.")).toBe(
    "That job was taken down.",
  );
});
