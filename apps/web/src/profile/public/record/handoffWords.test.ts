import { describe, expect, it } from "vitest";

import { closedOf, doneWhenShort, whoseMove } from "./handoffWords";

const at = "2026-12-17T12:00:00.000Z";
const base = {
  from: { kind: "person", id: "ana" },
  to: { kind: "person", id: "sam" },
  updatedAt: at,
  evidence: null,
  closedBy: null,
  history: [],
} as const;
const people = { ana: { name: "Ana" }, sam: { name: "Sam" } };

describe("how a handoff reads", () => {
  it("says a source's evidence closed it, with the evidence itself", () => {
    expect(
      closedOf(
        {
          ...base,
          state: "completed",
          turn: "done",
          closedBy: "evidence",
          evidence: {
            eventId: "e",
            sourceId: "s",
            title: "Fix login",
            url: "https://x.test/c",
            at,
          },
        },
        people,
      ),
    ).toEqual({
      by: "evidence",
      title: "Fix login",
      url: "https://x.test/c",
      at,
    });
  });

  it("says accepted only when who asked closed it", () => {
    const done = (by: string) =>
      closedOf(
        {
          ...base,
          state: "completed",
          turn: "done",
          closedBy: "person",
          history: [
            {
              state: "completed",
              at,
              by: { kind: "person", id: by },
              message: null,
            },
          ],
        },
        people,
      );
    expect(done("ana")).toMatchObject({ verb: "Accepted by", who: "Ana" });
    expect(done("sam")).toMatchObject({ verb: "Marked done by", who: "Sam" });
  });

  it("says whose move, a question waiting on who asked", () => {
    expect(
      whoseMove({ ...base, state: "working", turn: "theirs" }, people),
    ).toBe("Sam’s move");
    expect(
      whoseMove({ ...base, state: "input-required", turn: "theirs" }, people),
    ).toBe("Ana’s move");
    expect(
      whoseMove({ ...base, state: "working", turn: "yours" }, people),
    ).toBe("Your move");
  });

  it("drops what a done-when tells agents to do", () => {
    expect(
      doneWhenShort(
        "a page on Site answering (set url to the page's address on site.test)",
      ),
    ).toBe("a page on Site answering");
  });
});
