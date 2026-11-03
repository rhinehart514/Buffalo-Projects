import { describe, expect, it } from "vitest";

import { visitRecord, type SinceStorage } from "./visitMemory";

function store(): SinceStorage & { data: Map<string, string> } {
  const data = new Map<string, string>();
  return {
    data,
    getItem: (key) => data.get(key) ?? null,
    setItem: (key, value) => void data.set(key, value),
  };
}

const events = [
  { id: "a", at: 1_000, label: "old" },
  { id: "b", at: 5_000, label: "newer" },
  { id: "c", at: 9_000, label: "newest" },
];

describe("visitRecord", () => {
  it("reports nothing on a first visit and remembers it", () => {
    const local = store();
    const session = store();
    expect(visitRecord("person:dev", events, 10_000, local, session)).toEqual({
      since: null,
      fresh: [],
    });
    expect(local.getItem("bp:since:person:dev")).toBe("10000");
  });

  it("lists what is newer than the previous visit, newest first", () => {
    const local = store();
    local.setItem("bp:since:person:dev", "4000");
    const result = visitRecord("person:dev", events, 12_000, local, store());
    expect(result.since).toBe(4000);
    expect(result.fresh.map((event) => event.id)).toEqual(["c", "b"]);
  });

  it("keeps the same list across a reload in one visit", () => {
    const local = store();
    const session = store();
    local.setItem("bp:since:person:dev", "4000");
    visitRecord("person:dev", events, 12_000, local, session);
    const reload = visitRecord("person:dev", events, 13_000, local, session);
    expect(reload.fresh.map((event) => event.id)).toEqual(["c", "b"]);
    expect(local.getItem("bp:since:person:dev")).toBe("12000");
  });

  it("keeps a first visit quiet on reload too", () => {
    const local = store();
    const session = store();
    visitRecord("organization:kaleida", events, 10_000, local, session);
    expect(
      visitRecord("organization:kaleida", events, 11_000, local, session),
    ).toEqual({ since: null, fresh: [] });
  });

  it("keeps records separate", () => {
    const local = store();
    local.setItem("bp:since:person:a", "4000");
    expect(
      visitRecord("person:b", events, 12_000, local, store()).since,
    ).toBeNull();
  });
});
