import { describe, expect, it } from "vitest";

import { readMark, readMarks, sourceMark } from "./marks";

const names = (marks: readonly { name: string }[]) => marks.map((m) => m.name);

describe("the mark for a payments source", () => {
  it("is Square's for Square and Stripe's for Stripe", () => {
    expect(sourceMark({ kind: "payments", label: "Square" }).name).toBe(
      "square",
    );
    expect(sourceMark({ kind: "payments", label: "Stripe" }).name).toBe(
      "stripe",
    );
    // A repository someone named Square keeps its own mark.
    expect(sourceMark({ kind: "repo", label: "Square" }).name).toBe("github");
  });

  it("names whichever a project's sales were read from", () => {
    expect(readMark("payments", {}).label).toBe("Stripe");
    expect(readMark("payments", { square: "only" }).label).toBe("Square");
    expect(readMark("payments", { square: "beside" }).label).toBe(
      "Stripe and Square",
    );
  });

  it("draws both when both are read, and each once", () => {
    expect(
      names(
        readMarks(
          { connected: ["repo", "payments"], square: "beside" },
          { connected: ["payments"], square: "only" },
        ),
      ),
    ).toEqual(["github", "stripe", "square"]);
  });
});
