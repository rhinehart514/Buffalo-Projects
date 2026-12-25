import { describe, expect, it } from "vitest";

import {
  closedOf,
  doneWhenShort,
  moveNote,
  ruleLine,
  whoseMove,
} from "./handoffWords";

import { dayWords } from "@/time/buffaloDate";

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

  it("says a check-in's day as that day, and a dropped suggestion as dropped", () => {
    expect(dayWords("2026-12-22")).toBe("Dec 22");
    const over = (state: "failed" | "canceled") =>
      whoseMove(
        {
          ...base,
          state,
          turn: "done",
          checkIn: { on: "2026-12-22", accepted: false },
        },
        people,
      );
    expect(over("failed")).toBe("Dropped");
    expect(over("canceled")).toBe("Taken back");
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
    // Your own next step: you finished it, nobody accepted it.
    expect(
      closedOf(
        {
          ...base,
          to: { kind: "person", id: "ana" },
          state: "completed",
          turn: "done",
          closedBy: "person",
          history: [
            {
              state: "completed",
              at,
              by: { kind: "person", id: "ana" },
              message: null,
            },
          ],
        },
        people,
      ),
    ).toMatchObject({ verb: "Marked done by", who: "Ana" });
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

describe("every move and what opened it", () => {
  const evidence = {
    eventId: "e",
    sourceId: "s",
    title: "Fix date picker on rentals",
    url: "https://github.com/x/y/commit/9e1d07b",
    at,
  };

  it("shows a source's close as the evidence title, never the raw words", () => {
    const move = {
      state: "completed",
      at,
      by: { kind: "source", sourceId: "s", adapter: "github" },
      message: `Closed by evidence: ${evidence.title} (${evidence.url})`,
    } as const;
    expect(
      moveNote(move, { closedBy: "evidence", evidence, rule: null }),
    ).toEqual({
      kind: "evidence",
      title: evidence.title,
      url: evidence.url,
    });
    const said = {
      state: "working",
      at,
      by: { kind: "person", id: "sam" },
      message: "On it",
    } as const;
    expect(
      moveNote(said, { closedBy: "evidence", evidence, rule: null }),
    ).toEqual({
      kind: "words",
      words: "On it",
    });
    expect(
      moveNote(
        { ...said, message: null },
        { closedBy: null, evidence: null, rule: null },
      ),
    ).toBeNull();
  });

  it("leaves the rule's own opening move to the rule line", () => {
    const opened = {
      state: "submitted",
      at,
      by: { kind: "system", job: "rule:site-down" },
      message: "Opened by the rule. Turn it off at https://x.test/app/settings",
    } as const;
    const rule = { id: "site-down", key: "site-down:s" } as const;
    expect(
      moveNote(opened, { closedBy: null, evidence: null, rule }),
    ).toBeNull();
    expect(
      moveNote(opened, { closedBy: null, evidence: null, rule: null }),
    ).toEqual({ kind: "words", words: opened.message });
  });

  it("names the rule that opened an ask, and nothing for one a person made", () => {
    expect(ruleLine({ rule: { id: "site-down", key: "site-down:s" } })).toBe(
      "Opened by the “when a site check fails” rule",
    );
    expect(ruleLine({ rule: null })).toBeNull();
  });
});
