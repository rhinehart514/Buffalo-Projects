import { describe, expect, it } from "vitest";

import { agentRulesSchema } from "@/teams/contracts";

import { composeAsksFirst, readAsksFirst } from "./TeamAsksFirst";

describe("composeAsksFirst", () => {
  it("makes the default sentence from its three choices", () => {
    expect(
      composeAsksFirst({
        choices: ["promise", "money", "people"],
        other: "",
      }),
    ).toBe(agentRulesSchema.parse({}).asksFirst);
  });

  it("says one choice plainly and puts something else last", () => {
    expect(composeAsksFirst({ choices: ["dates"], other: "" })).toBe(
      "Anything about dates and deadlines",
    );
    expect(
      composeAsksFirst({ choices: ["money", "public"], other: " hiring " }),
    ).toBe("Anything about money, posting in public or hiring");
  });

  it("saves something else alone as typed, and nothing as nothing", () => {
    expect(composeAsksFirst({ choices: [], other: "Every reply" })).toBe(
      "Every reply",
    );
    expect(composeAsksFirst({ choices: [], other: "  " })).toBe("");
  });
});

describe("readAsksFirst", () => {
  it("reads the default back into its choices", () => {
    expect(readAsksFirst(agentRulesSchema.parse({}).asksFirst)).toEqual({
      choices: ["money", "people", "promise"],
      other: "",
    });
  });

  it("reads back every sentence it makes", () => {
    const picks = [
      { choices: ["dates" as const], other: "" },
      { choices: ["money" as const, "public" as const], other: "hiring" },
      { choices: ["people" as const], other: "refunds, returns" },
    ];
    for (const pick of picks) {
      expect(readAsksFirst(composeAsksFirst(pick))).toEqual(pick);
    }
  });

  it("puts a sentence it can't make back into something else, whole", () => {
    for (const text of [
      "Refunds over $50",
      "Anything about people and money",
      "Anything about hiring or money",
    ]) {
      expect(readAsksFirst(text)).toEqual({ choices: [], other: text });
    }
  });
});
