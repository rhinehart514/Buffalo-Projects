import assert from "node:assert/strict";
import { describe, it } from "node:test";

import {
  STYLE_FIELDS,
  compareMeasures,
  diffSnapshots,
  distinctCounts,
  formatSnapshotDiff,
  frequencyTables,
  gridShare,
  lowerBaseline,
  mergeTables,
  parseArgs,
  pickDetailHref,
  pixelDelta,
  ratchetRises,
  tableDelta,
  widthsFlag,
} from "./ui-parity.mjs";

const fields = ["color", "fontSize"];

function snapshot(elements, path = "/") {
  return { fields, pages: { "/@390": { path, elements } } };
}

describe("diffSnapshots", () => {
  it("is identical when styles, text and boxes match", () => {
    const element = { s: ["red", "14px"], b: [0, 0, 100, 20], t: "Hi" };
    const result = diffSnapshots(
      snapshot({ a: element }),
      snapshot({ a: { ...element } }),
    );
    assert.equal(result.identical, true);
    assert.deepEqual(formatSnapshotDiff(result), ["No element changed."]);
  });

  it("allows box movement up to the tolerance and no more", () => {
    const before = snapshot({ a: { s: ["red", "14px"], b: [0, 0, 100, 20] } });
    const within = snapshot({
      a: { s: ["red", "14px"], b: [0.5, 0, 100.4, 20] },
    });
    const beyond = snapshot({
      a: { s: ["red", "14px"], b: [0, 0.6, 100, 20] },
    });
    assert.equal(diffSnapshots(before, within).identical, true);
    const result = diffSnapshots(before, beyond);
    assert.deepEqual(result.pages[0].changed, [
      { key: "a", differences: [["y", 0, 0.6]] },
    ]);
  });

  it("names each changed property, text and added or removed elements", () => {
    const before = snapshot({
      a: { s: ["red", "14px"], b: [0, 0, 10, 10], t: "Old" },
      gone: { s: ["red", "14px"], b: [0, 0, 1, 1] },
    });
    const after = snapshot({
      a: { s: ["blue", "14px"], b: [0, 0, 10, 10], t: "New" },
      fresh: { s: ["red", "14px"], b: [0, 0, 1, 1] },
    });
    const [page] = diffSnapshots(before, after).pages;
    assert.deepEqual(page.changed[0].differences, [
      ["color", "red", "blue"],
      ["text", "Old", "New"],
    ]);
    assert.deepEqual(page.added, ["fresh"]);
    assert.deepEqual(page.removed, ["gone"]);
    const lines = formatSnapshotDiff(diffSnapshots(before, after));
    assert.equal(lines[0], "/@390: 1 changed, 1 added, 1 removed");
    assert.ok(lines.includes("      color: red -> blue"));
  });

  it("reports pages captured on only one side and pages of different records", () => {
    const before = snapshot({});
    const missing = diffSnapshots(before, { fields, pages: {} });
    assert.equal(missing.pages[0].missing, "after");
    const moved = diffSnapshots(
      snapshot({}, "/jobs/a"),
      snapshot({}, "/jobs/b"),
    );
    assert.deepEqual(moved.pages[0].path, ["/jobs/a", "/jobs/b"]);
  });

  it("refuses snapshots that record different property lists", () => {
    assert.throws(
      () => diffSnapshots(snapshot({}), { fields: ["color"], pages: {} }),
      /different property lists/,
    );
  });
});

describe("frequency tables", () => {
  const style = Object.fromEntries(STYLE_FIELDS.map((field) => [field, ""]));
  const element = (overrides, extra = {}) => ({
    s: { ...style, ...overrides },
    text: true,
    ctl: null,
    b: [0, 0, 100, 40],
    ...extra,
  });

  it("counts text styles only for text-bearing elements and box styles for all", () => {
    const tables = frequencyTables([
      element({
        fontSize: "14px",
        lineHeight: "20px",
        fontFamily: '"Inter", sans-serif',
        backgroundColor: "rgb(255, 255, 255)",
        borderRadius: "12px 12px 12px 12px",
        borderWidth: "0px/0px/1px/0px",
        borderStyle: "none/none/solid/none",
        padding: "8px/12px/8px/12px",
        margin: "0px/0px/-4px/0px",
        display: "flex",
        rowGap: "8px",
        columnGap: "8px",
      }),
      element(
        { fontSize: "16px", backgroundColor: "rgba(0, 0, 0, 0)" },
        { text: false, ctl: "button", b: [0, 0, 80, 40.2] },
      ),
    ]);
    assert.deepEqual(tables.fontSize, { "14px": 1 });
    assert.deepEqual(tables.textStyle, { "Inter 14px  1.43": 1 });
    assert.deepEqual(tables.fontFamily, { Inter: 1 });
    assert.deepEqual(tables.lineHeight, { 1.43: 1 });
    assert.deepEqual(tables.background, { "rgb(255, 255, 255)": 1 });
    assert.deepEqual(tables.radius, { "12px": 1 });
    assert.deepEqual(tables.borderWidths, { "0/0/1/0": 1 });
    assert.deepEqual(tables.padding, { 8: 2, 12: 2 });
    assert.deepEqual(tables.margin, {});
    assert.deepEqual(tables.gap, { 8: 1 });
    assert.deepEqual(tables.controlHeight, { "button h40": 1 });
  });

  it("merges tables and measures the 4px and 8px grid share", () => {
    const merged = mergeTables([
      { padding: { 8: 2, 11: 1 } },
      { padding: { 8: 1, 12: 1 } },
    ]);
    assert.deepEqual(merged.padding, { 8: 3, 11: 1, 12: 1 });
    assert.deepEqual(gridShare(merged.padding), {
      total: 5,
      pct4: 80,
      pct8: 60,
    });
    assert.deepEqual(gridShare({}), { total: 0, pct4: 0, pct8: 0 });
  });
});

describe("compareMeasures", () => {
  const measure = (fontSize, focus = []) => ({
    site: { 390: { tables: { fontSize } } },
    pages: { "/@390": { tables: { fontSize }, animationsReduced: 0, focus } },
  });

  it("is identical for equal measurements", () => {
    assert.equal(
      compareMeasures(measure({ "14px": 3 }), measure({ "14px": 3 })).identical,
      true,
    );
  });

  it("reports distinct-value and count changes, and focus changes", () => {
    const result = compareMeasures(
      measure({ "14px": 3 }),
      measure({ "14px": 2, "15px": 1 }, [{ tag: "a" }]),
    );
    assert.equal(result.identical, false);
    assert.ok(result.lines.includes("site@390 fontSize: distinct 1 -> 2"));
    assert.ok(result.lines.includes("    15px: 0 -> 1"));
    assert.ok(result.lines.some((line) => line.startsWith("/@390 focus:")));
  });

  it("lists per-value deltas", () => {
    assert.deepEqual(tableDelta({ a: 1, b: 2 }, { b: 2, c: 1 }).values, [
      ["a", 1, 0],
      ["c", 0, 1],
    ]);
  });
});

describe("distinct-value ratchet", () => {
  const measure = (fontSize, textStyle) => ({
    site: { 390: { tables: { fontSize, textStyle } } },
  });

  it("counts distinct values per width and table", () => {
    assert.deepEqual(
      distinctCounts(
        measure({ "14px": 3, "16px": 1 }, { "Inter 14px 400 1.4": 4 }),
      ),
      { 390: { textStyle: 1, fontSize: 2 } },
    );
  });

  it("names a table whose count rose and ignores one the baseline lacks", () => {
    const rises = ratchetRises(
      { 390: { fontSize: 2 } },
      { 390: { fontSize: 3, textStyle: 9 }, 1440: { fontSize: 5 } },
    );
    assert.deepEqual(rises, [
      { width: 390, name: "fontSize", allowed: 2, count: 3 },
    ]);
  });

  it("only ever lowers a recorded count", () => {
    assert.deepEqual(
      lowerBaseline(
        { 390: { fontSize: 4, color: 10 } },
        { 390: { fontSize: 3, color: 12, textStyle: 7 } },
      ),
      { 390: { fontSize: 3, color: 10, textStyle: 7 } },
    );
  });
});

describe("pixelDelta", () => {
  const image = (...pixels) => new Uint8ClampedArray(pixels.flat());

  it("counts pixels past the threshold and paints them in the output", () => {
    const a = image([0, 0, 0, 255], [10, 10, 10, 255]);
    const b = image([0, 0, 0, 255], [13, 10, 10, 255]);
    const out = new Uint8ClampedArray(8);
    assert.deepEqual(pixelDelta(a, 2, 1, b, 2, 1, 0, out), {
      different: 1,
      total: 2,
    });
    assert.deepEqual([...out.slice(4)], [255, 0, 0, 255]);
    assert.deepEqual(pixelDelta(a, 2, 1, b, 2, 1, 3, null), {
      different: 0,
      total: 2,
    });
  });

  it("counts the area outside the shared size as different", () => {
    const a = image([0, 0, 0, 255], [0, 0, 0, 255]);
    const b = image([0, 0, 0, 255]);
    assert.deepEqual(pixelDelta(a, 1, 2, b, 1, 1, 0, null), {
      different: 1,
      total: 2,
    });
  });

  it("survives serialization into the browser", () => {
    const revived = new Function(`return (${pixelDelta.toString()})`)();
    assert.deepEqual(
      revived(image([1, 2, 3, 4]), 1, 1, image([1, 2, 3, 4]), 1, 1, 0, null),
      { different: 0, total: 1 },
    );
  });
});

describe("arguments and routes", () => {
  it("parses value flags, boolean flags and positionals", () => {
    assert.deepEqual(
      parseArgs([
        "--diff",
        "a.json",
        "b.json",
        "--tolerance",
        "1",
        "--out=x.json",
      ]),
      {
        flags: { diff: true, tolerance: "1", out: "x.json" },
        positionals: ["a.json", "b.json"],
      },
    );
  });

  it("reads --routes-from as a value, so an after capture reuses the before routes", () => {
    assert.deepEqual(
      parseArgs(["--routes-from", "tmp/ui/before.json", "--out", "after.json"]),
      {
        flags: { "routes-from": "tmp/ui/before.json", out: "after.json" },
        positionals: [],
      },
    );
  });

  it("takes the signed-in account as a value", () => {
    assert.deepEqual(
      parseArgs(["--sign-in", "dev@buffaloprojects.test:BuffaloDev1"]).flags,
      { "sign-in": "dev@buffaloprojects.test:BuffaloDev1" },
    );
  });

  it("validates widths", () => {
    assert.deepEqual(widthsFlag("390, 1440"), [390, 1440]);
    assert.deepEqual(widthsFlag(undefined), [390, 1440]);
    assert.throws(() => widthsFlag("abc"), /--widths/);
  });

  it("picks the first one-segment detail link under a prefix", () => {
    const hrefs = [
      "/jobs",
      "/jobs?kind=x",
      "/jobs/feed/rss",
      "",
      "/jobs/centivo-claims-manager-1wmh06e",
      "/jobs/other",
    ];
    assert.equal(
      pickDetailHref(hrefs, "/jobs/"),
      "/jobs/centivo-claims-manager-1wmh06e",
    );
    assert.equal(pickDetailHref(["/events"], "/events/"), null);
    assert.equal(
      pickDetailHref(
        ["/jobs/pay", "/jobs/no-degree", "/jobs/acme-engineer-2tz9py"],
        "/jobs/",
        true,
      ),
      "/jobs/acme-engineer-2tz9py",
    );
  });
});
