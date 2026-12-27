import { describe, expect, it } from "vitest";

import {
  MARK_LENGTH,
  matchesAfter,
  readCursor,
  untold,
  writeCursor,
  type NewsCursor,
} from "./news";

import { markOf } from "@/lib/markOf";

const mark = (name: string, topic: keyof typeof MARK_LENGTH) =>
  markOf(MARK_LENGTH[topic], name);

describe("the cursor an agent keeps", () => {
  const cursor: NewsCursor = {
    match: { at: "2026-12-14T11:00:00.123Z", after: mark("a", "match") },
    saved: [mark("a", "saved"), mark("b", "saved")],
    funding: [],
  };

  it("reads back as written, with and without each topic", () => {
    expect(readCursor(writeCursor(cursor))).toEqual(cursor);
    const matchOnly = { match: { at: "2026-12-14T11:00:00.000Z" } };
    expect(readCursor(writeCursor(matchOnly))).toEqual(matchOnly);
    expect(readCursor(writeCursor({}))).toEqual({});
    // It travels in a URL as it is.
    expect(encodeURIComponent(writeCursor(cursor))).toBe(writeCursor(cursor));
  });

  it("is refused whole when a letter was copied wrong", () => {
    const written = writeCursor(cursor);
    for (let at = 0; at < written.length; at += 1) {
      const wrong = written[at] === "x" ? "y" : "x";
      expect(
        readCursor(written.slice(0, at) + wrong + written.slice(at + 1)),
      ).toBeNull();
    }
    for (const nonsense of ["", ".", "1", "0", "null", "a.b.c"]) {
      expect(readCursor(nonsense)).toBeNull();
    }
  });
});

describe("matchesAfter", () => {
  const LEDGER = "2026-12-14T11:00:00.000Z";
  const found = [
    { mark: "c", at: LEDGER },
    { mark: "a", at: LEDGER },
    { mark: "b", at: "2026-12-13T11:00:00.000Z" },
  ];
  const step = (over: Partial<Parameters<typeof matchesAfter>[0]>) =>
    matchesAfter({
      matches: found,
      from: { at: "2026-12-12T11:00:00.000Z" },
      ledgerAt: LEDGER,
      limit: 20,
      ...over,
    });
  const marks = (told: readonly { mark: string }[]) =>
    told.map((match) => match.mark);

  it("starts from now and tells nothing", () => {
    expect(step({ from: null })).toEqual({
      told: [],
      state: { at: LEDGER },
      more: false,
      missed: false,
    });
  });

  it("pages oldest first, never repeating or skipping one of the same time", () => {
    const told: string[] = [];
    let from = { at: "2026-12-12T11:00:00.000Z" };
    for (const more of [true, true, false]) {
      const page = step({ from, limit: 1 });
      expect(page.more).toBe(more);
      told.push(...marks(page.told));
      from = page.state;
    }
    expect(told).toEqual(["b", "a", "c"]);
    expect(step({ from })).toMatchObject({ told: [], state: { at: LEDGER } });
  });

  it("never moves back when a server is a refresh behind", () => {
    const from = { at: "2026-12-15T11:00:00.000Z" };
    expect(step({ from })).toMatchObject({ told: [], state: from });
  });

  it("says when something may have been skipped", () => {
    expect(step({ from: { at: "2026-11-01T11:00:00.000Z" } }).missed).toBe(
      true,
    );
    const recent = step({ notBefore: LEDGER });
    expect(marks(recent.told)).toEqual(["a", "c"]);
    expect(recent.missed).toBe(true);
    expect(step({}).missed).toBe(false);
  });
});

describe("untold", () => {
  const standing = (...names: string[]) =>
    names.map((name) => ({ mark: name, item: name }));
  const never = () => false;

  it("counts everything standing at the start as told", () => {
    expect(
      untold({
        standing: standing("a", "b"),
        marks: null,
        unsure: never,
        limit: 20,
      }),
    ).toMatchObject({ told: [], state: ["a", "b"], more: false });
  });

  it("tells each new one once, and again only after it ended", () => {
    const first = untold({
      standing: standing("a", "b", "c"),
      marks: ["a"],
      unsure: never,
      limit: 1,
    });
    expect(first).toMatchObject({ told: ["b"], state: ["a", "b"], more: true });
    const second = untold({
      standing: standing("b", "c"),
      marks: first.state,
      unsure: never,
      limit: 1,
    });
    expect(second).toMatchObject({ told: ["c"], state: ["b", "c"] });
    expect(
      untold({
        standing: standing("a"),
        marks: second.state,
        unsure: never,
        limit: 1,
      }).told,
    ).toEqual(["a"]);
  });

  it("keeps what was told of one it can't check now", () => {
    expect(
      untold({
        standing: [],
        marks: ["a", "b"],
        unsure: (known) => known === "a",
        limit: 20,
      }).state,
    ).toEqual(["a"]);
  });
});
