#!/usr/bin/env node
/* global console, process */
/**
 * Computed-style parity: record every visible element of every route at every
 * width (stable path key, computed values, box, own text), then diff two
 * records. Run it on a local production build before and after a refactor; an
 * empty diff means no element's computed style, text or box (within 0.5px)
 * changed.
 *
 *   node scripts/style-snapshot.mjs [--base URL] [--routes a,b] [--widths 390,1440] [--out file.json] [--routes-from earlier.json]
 *   node scripts/style-snapshot.mjs --diff before.json after.json [--tolerance 0.5]
 */
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname } from "node:path";

import { captureOptions, collectElements, forEachPage } from "./ui-capture.mjs";
import {
  STYLE_FIELDS,
  diffSnapshots,
  formatSnapshotDiff,
  pageKey,
  parseArgs,
} from "./ui-parity.mjs";

const { flags, positionals } = parseArgs(process.argv.slice(2));

if (flags.diff) {
  const [beforePath, afterPath] = positionals;
  if (!beforePath || !afterPath) {
    console.error(
      "Usage: style-snapshot.mjs --diff before.json after.json [--tolerance 0.5]",
    );
    process.exit(2);
  }
  const tolerance =
    flags.tolerance && flags.tolerance !== true ? Number(flags.tolerance) : 0.5;
  const result = diffSnapshots(
    readJson(beforePath),
    readJson(afterPath),
    tolerance,
  );
  console.log(formatSnapshotDiff(result, flags.all ? Infinity : 25).join("\n"));
  process.exit(result.identical ? 0 : 1);
}

const options = captureOptions(flags);
const out =
  flags.out && flags.out !== true
    ? flags.out
    : `tmp/ui/snapshot-${new Date().toISOString().replace(/[:.]/g, "-")}.json`;
const pages = {};
console.log(
  `Snapshotting ${options.routes.length} routes at ${options.widths.join(", ")} on ${options.base}`,
);
const routes = await forEachPage(options, async (page, info) => {
  const records = await collectElements(page, options.ignore);
  const elements = {};
  for (const record of records) {
    const element = {
      s: STYLE_FIELDS.map((field) => record.s[field]),
      b: record.b,
    };
    if (record.t) element.t = record.t;
    elements[record.k] = element;
  }
  pages[pageKey(info.label, info.width)] = {
    route: info.label,
    path: info.path,
    width: info.width,
    status: info.status,
    finalUrl: info.finalUrl,
    elements,
  };
});

mkdirSync(dirname(out), { recursive: true });
const sortedPages = Object.fromEntries(
  Object.entries(pages).sort(([a], [b]) => a.localeCompare(b)),
);
writeFileSync(
  out,
  `${JSON.stringify({ version: 1, base: options.base, clock: options.clock, widths: options.widths, ignore: options.ignore, routes, fields: STYLE_FIELDS, pages: sortedPages })}\n`,
);
const total = Object.values(pages).reduce(
  (sum, entry) => sum + Object.keys(entry.elements).length,
  0,
);
console.log(
  `Wrote ${out}: ${Object.keys(pages).length} pages, ${total} elements`,
);

function readJson(path) {
  return JSON.parse(readFileSync(path, "utf8"));
}
