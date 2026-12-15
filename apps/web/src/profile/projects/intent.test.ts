import { describe, expect, it } from "vitest";

import { matchProject, suggest } from "./intent";

const P = [
  { id: "a", name: "RodentRadar rat index", backBurner: false },
  { id: "b", name: "Company kernel", backBurner: false },
  { id: "c", name: "Buffalo Projects", backBurner: false },
  { id: "d", name: "Buffalo Projects MCP", backBurner: false },
  { id: "e", name: "Strelva IDX Home Finder", backBurner: true },
];

const first = (typed: string) => suggest(typed, P)[0]?.intent;

describe("the Projects command field", () => {
  it("maps typed words to one action by fixed rules", () => {
    expect(first("connect stripe to rodentradar")).toEqual({
      kind: "connect",
      service: "stripe",
      project: P[0],
    });
    expect(first("connect company kernel with Plausible")).toMatchObject({
      kind: "connect",
      service: "plausible",
      project: { id: "b" },
    });
    expect(first("quiet over 30 days")).toEqual({ kind: "quiet", days: 30 });
    expect(first("quiet")).toEqual({ kind: "quiet", days: 14 });
    expect(first("back burner company kernel")).toEqual({
      kind: "backBurner",
      project: P[1],
      on: true,
    });
    expect(first("bring back strelva")).toMatchObject({
      kind: "backBurner",
      on: false,
      project: { id: "e" },
    });
    expect(first("moving this week")).toEqual({ kind: "moving" });
    expect(first("add a dog walking app")).toEqual({
      kind: "add",
      text: "a dog walking app",
    });
  });

  it("filters by name when the words name no action, and offers the project they name", () => {
    const said = suggest("buffalo", P);
    expect(said[0]?.intent).toEqual({ kind: "filter", text: "buffalo" });
    expect(said[1]?.intent).toMatchObject({
      kind: "peek",
      project: { id: "c" },
    });
  });

  it("prefers the whole name, and never matches a back-burner project for a live action", () => {
    expect(matchProject("buffalo projects", P)?.id).toBe("c");
    expect(matchProject("buffalo projects mcp", P)?.id).toBe("d");
    const kinds = (typed: string) =>
      suggest(typed, P).map((s) => s.intent.kind);
    expect(kinds("back burner strelva")).toEqual(["filter"]);
    expect(kinds("connect stripe to nothing like it")).toEqual(["filter"]);
  });
});
