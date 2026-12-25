import { describe, expect, it } from "vitest";

import { ownPageDestination } from "./ownPageDestination";

describe("ownPageDestination", () => {
  it("lands a signed-in builder on Your projects, or one project's room", () => {
    expect(
      ownPageDestination({ handle: "ada", project: null, here: "/app" }),
    ).toBe("/projects");
    expect(
      ownPageDestination({ handle: "ada", project: "abc", here: "/app" }),
    ).toBe("/b/ada/abc");
  });

  it("ignores a project id that is not one", () => {
    expect(
      ownPageDestination({ handle: "ada", project: "../x", here: "/app" }),
    ).toBe("/projects");
  });

  it("sends someone signed out to sign in and back", () => {
    expect(
      ownPageDestination({
        handle: null,
        project: "abc",
        here: "/app?project=abc",
      }),
    ).toBe("/signin?redirect=%2Fapp%3Fproject%3Dabc");
  });

  it("carries an address pasted before email sign-in to Your projects", () => {
    expect(
      ownPageDestination({
        handle: "ada",
        project: null,
        here: "/app?add=github.com%2Fada%2Fengine",
        add: "github.com/ada/engine",
      }),
    ).toBe("/projects?add=github.com%2Fada%2Fengine");
  });
});
