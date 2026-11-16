import { describe, expect, it } from "vitest";

import { registerProblems, websiteUrl } from "./screen";

describe("Register an organization", () => {
  it("accepts a website the way people type it", () => {
    expect(websiteUrl("example.org")).toBe("https://example.org/");
    expect(websiteUrl(" https://www.example.org/team ")).toBe(
      "https://www.example.org/team",
    );
    expect(websiteUrl("")).toBeNull();
    expect(websiteUrl("not a site")).toBeNull();
    expect(websiteUrl("ftp://example.org")).toBeNull();
    expect(websiteUrl("https://user:secret@example.org")).toBeNull();
  });

  it("says what is missing under each field, in plain words", () => {
    expect(registerProblems({ name: "", website: "", reason: "" })).toEqual({
      name: "Enter the organization’s name.",
      website: "Enter the organization’s website.",
      reason: "Say how you’re connected, so we can check it.",
    });
    expect(
      registerProblems({ name: "A", website: "nope", reason: "Owner" }),
    ).toEqual({
      name: "Enter the organization’s name.",
      website:
        "That doesn’t look like a website. Try something like example.org.",
      reason: "Say a little more, like your role and who can vouch for it.",
    });
    expect(
      registerProblems({
        name: "Design Pass Test Kitchen",
        website: "example.org",
        reason: "I run the kitchen.",
      }),
    ).toEqual({});
  });
});
