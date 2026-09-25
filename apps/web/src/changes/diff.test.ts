import { describe, expect, it } from "vitest";

import { diffRecords } from "./diff";

interface Row {
  id: string;
  url: string | null;
  price: number;
  tags: string[];
}

const row = (id: string, overrides: Partial<Row> = {}): Row => ({
  id,
  url: `https://example.com/${id}`,
  price: 1,
  tags: [],
  ...overrides,
});

const fields = {
  price: (value: Row) => value.price,
  tags: (value: Row) => value.tags,
};

describe("diffRecords", () => {
  it("separates added, removed, and field-level changes", () => {
    const diff = diffRecords({
      before: [row("a"), row("b"), row("c", { tags: ["x"] })],
      after: [row("c", { tags: ["x", "y"] }), row("a"), row("d")],
      key: (value) => value.id,
      fields,
    });
    expect(diff.added.map((value) => value.id)).toEqual(["d"]);
    expect(diff.removed.map((value) => value.id)).toEqual(["b"]);
    expect(diff.changed).toEqual([
      {
        key: "c",
        previousKey: "c",
        before: row("c", { tags: ["x"] }),
        after: row("c", { tags: ["x", "y"] }),
        fields: [{ field: "tags", before: ["x"], after: ["x", "y"] }],
      },
    ]);
  });

  it("ignores changes outside the named fields and deep-equal values", () => {
    const diff = diffRecords({
      before: [row("a", { url: "https://old.example" })],
      after: [row("a", { url: "https://new.example" })],
      key: (value) => value.id,
      fields,
    });
    expect(diff).toEqual({ added: [], removed: [], changed: [] });
  });

  it("treats empty snapshots on either side as all added or all removed", () => {
    const key = (value: Row) => value.id;
    expect(
      diffRecords({ before: [], after: [row("a")], key, fields }).added,
    ).toHaveLength(1);
    expect(
      diffRecords({ before: [row("a")], after: [], key, fields }).removed,
    ).toHaveLength(1);
  });

  it("refuses snapshots with duplicate keys", () => {
    expect(() =>
      diffRecords({
        before: [row("a"), row("a")],
        after: [],
        key: (value) => value.id,
        fields,
      }),
    ).toThrow('duplicate key "a" in before records');
  });

  it("re-pairs a record whose key changed when the second identity is unique", () => {
    const diff = diffRecords({
      before: [
        row("launch-2026-10-01", { url: "https://luma.com/x", price: 1 }),
      ],
      after: [
        row("launch-2026-10-08", { url: "https://luma.com/x", price: 2 }),
      ],
      key: (value) => value.id,
      rekey: (value) => value.url,
      fields,
    });
    expect(diff.added).toEqual([]);
    expect(diff.removed).toEqual([]);
    expect(diff.changed).toMatchObject([
      {
        key: "launch-2026-10-08",
        previousKey: "launch-2026-10-01",
        fields: [{ field: "price", before: 1, after: 2 }],
      },
    ]);
  });

  it("reports a key-only change even when no named field differs", () => {
    const diff = diffRecords({
      before: [row("a", { url: "u" })],
      after: [row("a-2", { url: "u" })],
      key: (value) => value.id,
      rekey: (value) => value.url,
      fields,
    });
    expect(diff.changed).toMatchObject([
      { key: "a-2", previousKey: "a", fields: [] },
    ]);
  });

  it("does not guess when a second identity is shared or missing", () => {
    const diff = diffRecords({
      before: [row("a", { url: "page" }), row("b", { url: null })],
      after: [
        row("c", { url: "page" }),
        row("d", { url: "page" }),
        row("e", { url: null }),
      ],
      key: (value) => value.id,
      rekey: (value) => value.url,
      fields,
    });
    expect(diff.changed).toEqual([]);
    expect(diff.removed.map((value) => value.id)).toEqual(["a", "b"]);
    expect(diff.added.map((value) => value.id)).toEqual(["c", "d", "e"]);
  });
});
