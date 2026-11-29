/**
 * Pure logic behind the UI proof tools (measure-ui, style-snapshot, screens):
 * argument parsing, frequency tables, and the diffs that decide whether a
 * refactor changed anything. No browser, no file system, so it is unit tested
 * in ui-parity.test.mjs. The browser side lives in ui-capture.mjs.
 */

/** Public routes that need no sign-in. `:job`, `:event` and `:org` are resolved from the running app's links. */
export const DEFAULT_ROUTES = [
  "/",
  "/jobs",
  "/events",
  "/organizations",
  ":job",
  ":event",
  ":org",
  "/data/jobs",
  "/data/jobs/cite",
  "/reports",
  "/vision",
  "/signin",
  "/about",
  "/methodology/jobs-and-events",
  "/new-this-week",
];

export const DEFAULT_WIDTHS = [390, 1440];
export const DEFAULT_BASE_URL = "http://localhost:3000";

/**
 * Where each placeholder route is discovered: the page that links to it and
 * the detail-link prefix. Job slugs end in an id with a digit, which tells a
 * posting from hubs such as /jobs/pay; /jobs itself links only hubs.
 */
export const DETAIL_ROUTES = {
  ":job": { listing: "/new-this-week", prefix: "/jobs/", endsInId: true },
  ":event": { listing: "/events", prefix: "/events/" },
  ":org": { listing: "/organizations", prefix: "/organizations/" },
};

/** Computed properties recorded for every visible element, in snapshot order. */
export const STYLE_FIELDS = [
  "display",
  "position",
  "fontFamily",
  "fontSize",
  "fontWeight",
  "fontStyle",
  "lineHeight",
  "letterSpacing",
  "textTransform",
  "textAlign",
  "textDecorationLine",
  "whiteSpace",
  "color",
  "backgroundColor",
  "backgroundImage",
  "borderWidth",
  "borderStyle",
  "borderColor",
  "borderRadius",
  "boxShadow",
  "outline",
  "padding",
  "margin",
  "rowGap",
  "columnGap",
  "opacity",
  "transform",
  "filter",
  "zIndex",
  "overflow",
  "objectFit",
  "cursor",
];

/**
 * Parse `--flag value`, `--flag=value` and bare positionals. Repeated flags
 * keep the last value; `--compare a b` style flags read positionals.
 *
 * @param {string[]} argv
 * @returns {{ flags: Record<string, string | true>, positionals: string[] }}
 */
export function parseArgs(argv) {
  /** @type {Record<string, string | true>} */
  const flags = {};
  const positionals = [];
  for (let index = 0; index < argv.length; index += 1) {
    const argument = argv[index];
    if (!argument.startsWith("--")) {
      positionals.push(argument);
      continue;
    }
    const body = argument.slice(2);
    const equals = body.indexOf("=");
    if (equals >= 0) {
      flags[body.slice(0, equals)] = body.slice(equals + 1);
      continue;
    }
    const next = argv[index + 1];
    if (next !== undefined && !next.startsWith("--") && VALUE_FLAGS.has(body)) {
      flags[body] = next;
      index += 1;
    } else {
      flags[body] = true;
    }
  }
  return { flags, positionals };
}

const VALUE_FLAGS = new Set([
  "base",
  "sign-in",
  "routes",
  "routes-from",
  "widths",
  "out",
  "clock",
  "concurrency",
  "tolerance",
  "threshold",
  "ignore",
  "height",
]);

/** @param {string | true | undefined} value */
export function listFlag(value, fallback) {
  if (value === undefined || value === true) return fallback;
  return value
    .split(",")
    .map((item) => item.trim())
    .filter(Boolean);
}

/** @param {string | true | undefined} value */
export function widthsFlag(value) {
  return listFlag(value, DEFAULT_WIDTHS.map(String)).map((item) => {
    const width = Number(item);
    if (!Number.isInteger(width) || width < 200) {
      throw new Error(`--widths takes integers of 200 or more, got "${item}"`);
    }
    return width;
  });
}

/** The key a page capture is stored under. */
export function pageKey(route, width) {
  return `${route}@${width}`;
}

/**
 * First same-origin detail link under `prefix`, in document order: one path
 * segment after the prefix, no query or hash.
 *
 * @param {string[]} hrefs pathnames as they appear in the page
 * @param {string} prefix such as "/jobs/"
 * @param {boolean} endsInId require a final "-id" part containing a digit
 */
export function pickDetailHref(hrefs, prefix, endsInId = false) {
  const pattern = new RegExp(
    `^${prefix.replace(/[/.]/g, "\\$&")}[A-Za-z0-9][A-Za-z0-9._~%-]*$`,
  );
  return (
    hrefs.find(
      (href) =>
        pattern.test(href) && (!endsInId || /-[a-z]*\d[a-z0-9]*$/i.test(href)),
    ) ?? null
  );
}

// ---------------------------------------------------------------------------
// Frequency tables (measure-ui)

export const TABLE_NAMES = [
  "textStyle",
  "fontSize",
  "fontWeight",
  "fontFamily",
  "lineHeight",
  "letterSpacing",
  "color",
  "background",
  "radius",
  "shadow",
  "borderWidths",
  "padding",
  "margin",
  "gap",
  "controlHeight",
];

function increment(table, key) {
  table[key] = (table[key] ?? 0) + 1;
}

function px(value) {
  const number = Number.parseFloat(value);
  return Number.isFinite(number) ? number : 0;
}

function sides(value) {
  return String(value).split("/").map(px);
}

/**
 * Element-weighted frequency tables from collected elements.
 * Text styles count only elements with their own text; box styles count all.
 *
 * @param {Array<{ s: Record<string, string>, text: boolean, ctl: string | null, b: number[] }>} elements
 */
export function frequencyTables(elements) {
  /** @type {Record<string, Record<string, number>>} */
  const tables = Object.fromEntries(TABLE_NAMES.map((name) => [name, {}]));
  for (const element of elements) {
    const style = element.s;
    if (element.text) {
      increment(
        tables.textStyle,
        [
          firstFamily(style.fontFamily),
          style.fontSize,
          style.fontWeight,
          lineHeightRatio(style),
        ].join(" "),
      );
      increment(tables.fontSize, style.fontSize);
      increment(tables.fontWeight, style.fontWeight);
      increment(tables.fontFamily, firstFamily(style.fontFamily));
      increment(tables.lineHeight, lineHeightRatio(style));
      increment(tables.letterSpacing, style.letterSpacing);
      increment(tables.color, style.color);
    }
    if (style.backgroundColor && style.backgroundColor !== "rgba(0, 0, 0, 0)") {
      increment(tables.background, style.backgroundColor);
    }
    const radius = String(style.borderRadius ?? "").split(" ")[0];
    if (px(radius) > 0) increment(tables.radius, radius);
    if (style.boxShadow && style.boxShadow !== "none") {
      increment(tables.shadow, style.boxShadow);
    }
    const borderStyles = String(style.borderStyle ?? "").split("/");
    const widths = sides(style.borderWidth).map((width, side) =>
      borderStyles[side] && borderStyles[side] !== "none" ? width : 0,
    );
    if (widths.some((width) => width > 0)) {
      increment(tables.borderWidths, widths.join("/"));
    }
    for (const value of sides(style.padding)) {
      if (value) increment(tables.padding, String(value));
    }
    for (const value of sides(style.margin)) {
      if (value > 0) increment(tables.margin, String(value));
    }
    if (/flex|grid/.test(style.display ?? "")) {
      const row = px(style.rowGap);
      const column = px(style.columnGap);
      if (row) increment(tables.gap, String(row));
      if (column && column !== row) increment(tables.gap, String(column));
    }
    if (element.ctl) {
      increment(
        tables.controlHeight,
        `${element.ctl} h${Math.round(element.b[3])}`,
      );
    }
  }
  return tables;
}

function firstFamily(family) {
  return String(family ?? "")
    .split(",")[0]
    .trim()
    .replace(/^["']|["']$/g, "");
}

function lineHeightRatio(style) {
  if (style.lineHeight === "normal") return "normal";
  const size = px(style.fontSize);
  return size ? (px(style.lineHeight) / size).toFixed(2) : "0";
}

/** Sum several pages' tables into one. */
export function mergeTables(tableList) {
  /** @type {Record<string, Record<string, number>>} */
  const merged = Object.fromEntries(TABLE_NAMES.map((name) => [name, {}]));
  for (const tables of tableList) {
    for (const name of Object.keys(tables)) {
      merged[name] ??= {};
      for (const [value, count] of Object.entries(tables[name])) {
        merged[name][value] = (merged[name][value] ?? 0) + count;
      }
    }
  }
  return merged;
}

/** Share of a numeric frequency table whose values sit on the 4px and 8px grid. */
export function gridShare(table) {
  let total = 0;
  let on4 = 0;
  let on8 = 0;
  for (const [value, count] of Object.entries(table)) {
    const number = Number.parseFloat(value);
    total += count;
    if (onGrid(number, 4)) on4 += count;
    if (onGrid(number, 8)) on8 += count;
  }
  return {
    total,
    pct4: total ? round1((100 * on4) / total) : 0,
    pct8: total ? round1((100 * on8) / total) : 0,
  };
}

export function onGrid(value, step) {
  return Math.abs(value / step - Math.round(value / step)) < 0.01;
}

function round1(value) {
  return Math.round(value * 10) / 10;
}

/** Values of a table sorted by count, then value. */
export function topValues(table, limit = 10) {
  return Object.entries(table)
    .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
    .slice(0, limit);
}

/**
 * Diff two measure-ui results: distinct values and counts per table, per
 * width (site-wide) and per page, plus focus and animation summaries.
 *
 * @returns {{ identical: boolean, lines: string[] }}
 */
export function compareMeasures(before, after) {
  const lines = [];
  const scopes = [];
  for (const width of unionKeys(before.site, after.site)) {
    scopes.push([`site@${width}`, before.site[width], after.site[width]]);
  }
  for (const key of unionKeys(before.pages, after.pages)) {
    scopes.push([key, before.pages[key], after.pages[key]]);
  }
  for (const [label, a, b] of scopes) {
    if (!a || !b) {
      lines.push(`${label}: only in ${a ? "before" : "after"}`);
      continue;
    }
    for (const name of unionKeys(a.tables, b.tables)) {
      const delta = tableDelta(a.tables[name] ?? {}, b.tables[name] ?? {});
      if (!delta.changed) continue;
      lines.push(
        `${label} ${name}: distinct ${delta.distinctBefore} -> ${delta.distinctAfter}`,
      );
      for (const [value, from, to] of delta.values) {
        lines.push(`    ${value}: ${from} -> ${to}`);
      }
    }
    for (const field of ["animationsReduced", "focus", "spacing"]) {
      const from = JSON.stringify(a[field] ?? null);
      const to = JSON.stringify(b[field] ?? null);
      if (from !== to) lines.push(`${label} ${field}: ${from} -> ${to}`);
    }
  }
  return { identical: lines.length === 0, lines };
}

// ---------------------------------------------------------------------------
// Distinct-value ratchet (ui-ratchet)

/**
 * How many distinct values each site-wide table holds, per width: the number a
 * change may lower and may not raise. A text style is family, size, weight and
 * line height together, so `textStyle` is the count a type scale is judged by.
 *
 * @param {{ site: Record<string, { tables: Record<string, Record<string, number>> }> }} measure
 * @returns {Record<string, Record<string, number>>}
 */
export function distinctCounts(measure) {
  const counts = {};
  for (const [width, { tables }] of Object.entries(measure.site)) {
    counts[width] = Object.fromEntries(
      TABLE_NAMES.filter((name) => tables[name]).map((name) => [
        name,
        Object.keys(tables[name]).length,
      ]),
    );
  }
  return counts;
}

/**
 * Every table whose distinct count rose above the baseline. A width or table
 * the baseline does not hold yet is not a rise: recording it is `--write`.
 *
 * @param {Record<string, Record<string, number>>} baseline
 * @param {Record<string, Record<string, number>>} current
 */
export function ratchetRises(baseline, current) {
  const rises = [];
  for (const [width, tables] of Object.entries(current)) {
    for (const [name, count] of Object.entries(tables)) {
      const allowed = baseline[width]?.[name];
      if (allowed !== undefined && count > allowed) {
        rises.push({ width: Number(width), name, allowed, count });
      }
    }
  }
  return rises;
}

/**
 * The baseline after a run: each count drops to what was measured and never
 * rises, so `--write` can only record progress.
 *
 * @param {Record<string, Record<string, number>>} baseline
 * @param {Record<string, Record<string, number>>} current
 */
export function lowerBaseline(baseline, current) {
  const next = structuredClone(baseline);
  for (const [width, tables] of Object.entries(current)) {
    next[width] ??= {};
    for (const [name, count] of Object.entries(tables)) {
      const allowed = next[width][name];
      next[width][name] =
        allowed === undefined ? count : Math.min(allowed, count);
    }
  }
  return next;
}

/** Per-value count changes between two frequency tables. */
export function tableDelta(before, after) {
  const values = [];
  for (const value of unionKeys(before, after)) {
    const from = before[value] ?? 0;
    const to = after[value] ?? 0;
    if (from !== to) values.push([value, from, to]);
  }
  return {
    changed: values.length > 0,
    distinctBefore: Object.keys(before).length,
    distinctAfter: Object.keys(after).length,
    values,
  };
}

function unionKeys(a, b) {
  return [
    ...new Set([...Object.keys(a ?? {}), ...Object.keys(b ?? {})]),
  ].sort();
}

// ---------------------------------------------------------------------------
// Element snapshots (style-snapshot)

/**
 * Compare two style snapshots. Styles and text must match exactly; boxes
 * (x, y, width, height) may move by up to `tolerance` px.
 *
 * @param {{ fields: string[], pages: Record<string, { elements: Record<string, { s: string[], b: number[], t?: string }> }> }} before
 * @param {typeof before} after
 */
export function diffSnapshots(before, after, tolerance = 0.5) {
  if (JSON.stringify(before.fields) !== JSON.stringify(after.fields)) {
    throw new Error(
      "The snapshots record different property lists; capture both with the same script version.",
    );
  }
  const fields = before.fields;
  const pages = [];
  for (const key of unionKeys(before.pages, after.pages)) {
    const a = before.pages[key];
    const b = after.pages[key];
    if (!a || !b) {
      pages.push({
        key,
        missing: a ? "after" : "before",
        changed: [],
        added: [],
        removed: [],
      });
      continue;
    }
    if ((a.path ?? key) !== (b.path ?? key)) {
      pages.push({
        key,
        missing: null,
        path: [a.path, b.path],
        changed: [],
        added: [],
        removed: [],
      });
      continue;
    }
    const changed = [];
    const added = [];
    const removed = [];
    for (const elementKey of unionKeys(a.elements, b.elements)) {
      const from = a.elements[elementKey];
      const to = b.elements[elementKey];
      if (!from) {
        added.push(elementKey);
        continue;
      }
      if (!to) {
        removed.push(elementKey);
        continue;
      }
      const differences = elementDifferences(fields, from, to, tolerance);
      if (differences.length) changed.push({ key: elementKey, differences });
    }
    if (changed.length || added.length || removed.length) {
      pages.push({ key, missing: null, changed, added, removed });
    }
  }
  return { identical: pages.length === 0, pages };
}

const BOX_NAMES = ["x", "y", "width", "height"];

/** @returns {Array<[string, string | number, string | number]>} */
export function elementDifferences(fields, from, to, tolerance = 0.5) {
  const differences = [];
  fields.forEach((field, index) => {
    if (from.s[index] !== to.s[index]) {
      differences.push([field, from.s[index], to.s[index]]);
    }
  });
  BOX_NAMES.forEach((name, index) => {
    if (Math.abs((from.b[index] ?? 0) - (to.b[index] ?? 0)) > tolerance) {
      differences.push([name, from.b[index], to.b[index]]);
    }
  });
  if ((from.t ?? "") !== (to.t ?? "")) {
    differences.push(["text", from.t ?? "", to.t ?? ""]);
  }
  return differences;
}

/** Human-readable report of diffSnapshots, capped per page. */
export function formatSnapshotDiff(result, limit = 25) {
  if (result.identical) return ["No element changed."];
  const lines = [];
  for (const page of result.pages) {
    if (page.missing) {
      lines.push(
        `${page.key}: captured only ${page.missing === "after" ? "before" : "after"}`,
      );
      continue;
    }
    if (page.path) {
      lines.push(
        `${page.key}: different records (${page.path[0]} vs ${page.path[1]}); capture the second with --routes-from`,
      );
      continue;
    }
    lines.push(
      `${page.key}: ${page.changed.length} changed, ${page.added.length} added, ${page.removed.length} removed`,
    );
    for (const change of page.changed.slice(0, limit)) {
      lines.push(`  ~ ${change.key}`);
      for (const [field, from, to] of change.differences) {
        lines.push(`      ${field}: ${from} -> ${to}`);
      }
    }
    if (page.changed.length > limit) {
      lines.push(`  ... ${page.changed.length - limit} more changed`);
    }
    for (const key of page.added.slice(0, limit)) lines.push(`  + ${key}`);
    for (const key of page.removed.slice(0, limit)) lines.push(`  - ${key}`);
    const hidden =
      Math.max(0, page.added.length - limit) +
      Math.max(0, page.removed.length - limit);
    if (hidden) lines.push(`  ... ${hidden} more added or removed`);
  }
  return lines;
}

// ---------------------------------------------------------------------------
// Pixels (screens)

/**
 * Count pixels whose largest channel difference exceeds `threshold` (0-255)
 * and paint them red in `out` (optional, same length as the inputs). Images of
 * different sizes are compared over their shared area; the rest counts as
 * different. Serialized into the browser by screens.mjs, so it must stay
 * self-contained.
 *
 * @param {Uint8ClampedArray} a RGBA
 * @param {number} aWidth
 * @param {number} aHeight
 * @param {Uint8ClampedArray} b RGBA
 * @param {number} bWidth
 * @param {number} bHeight
 * @param {number} threshold
 * @param {Uint8ClampedArray | null} out RGBA, aWidth x aHeight
 */
export function pixelDelta(
  a,
  aWidth,
  aHeight,
  b,
  bWidth,
  bHeight,
  threshold,
  out,
) {
  const width = Math.min(aWidth, bWidth);
  const height = Math.min(aHeight, bHeight);
  let different = 0;
  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      const i = (y * aWidth + x) * 4;
      const j = (y * bWidth + x) * 4;
      const delta = Math.max(
        Math.abs(a[i] - b[j]),
        Math.abs(a[i + 1] - b[j + 1]),
        Math.abs(a[i + 2] - b[j + 2]),
        Math.abs(a[i + 3] - b[j + 3]),
      );
      if (delta > threshold) {
        different += 1;
        if (out) {
          out[i] = 255;
          out[i + 1] = 0;
          out[i + 2] = 0;
          out[i + 3] = 255;
        }
      } else if (out) {
        const grey = Math.round((a[i] + a[i + 1] + a[i + 2]) / 3);
        out[i] = grey;
        out[i + 1] = grey;
        out[i + 2] = grey;
        out[i + 3] = 64;
      }
    }
  }
  const total = Math.max(aWidth * aHeight, bWidth * bHeight);
  return { different: different + (total - width * height), total };
}
