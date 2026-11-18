#!/usr/bin/env node
/* global console, process */
/**
 * Measure the rendered design system: per-page and site-wide frequency tables
 * of computed type, colour, surface, spacing and control values, the 4px/8px
 * grid share, focus-visible styling of the first 10 tab stops, and the
 * elements whose CSS still animates under reduced motion (`animationsReduced`,
 * compared) beside a sample of running animations (`animationsRunning`, not
 * compared: one-shot animations may or may not have ended when it is read).
 *
 *   node scripts/measure-ui.mjs [--base URL] [--routes a,b] [--widths 390,1440] [--out file.json]
 *   node scripts/measure-ui.mjs --compare before.json after.json
 */
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname } from "node:path";

import {
  captureOptions,
  collectElements,
  collectFocus,
  forEachPage,
} from "./ui-capture.mjs";
import {
  compareMeasures,
  frequencyTables,
  gridShare,
  mergeTables,
  pageKey,
  parseArgs,
  topValues,
} from "./ui-parity.mjs";

const { flags, positionals } = parseArgs(process.argv.slice(2));

if (flags.compare) {
  const [beforePath, afterPath] = positionals;
  if (!beforePath || !afterPath) {
    console.error("Usage: measure-ui.mjs --compare before.json after.json");
    process.exit(2);
  }
  const result = compareMeasures(readJson(beforePath), readJson(afterPath));
  console.log(
    result.identical ? "No measured value changed." : result.lines.join("\n"),
  );
  process.exit(result.identical ? 0 : 1);
}

const options = captureOptions(flags);
const out =
  flags.out && flags.out !== true
    ? flags.out
    : `tmp/ui/measure-${stamp()}.json`;
const pages = {};
console.log(
  `Measuring ${options.routes.length} routes at ${options.widths.join(", ")} on ${options.base}`,
);
const routes = await forEachPage(options, async (page, info) => {
  const elements = await collectElements(page, options.ignore);
  const tables = frequencyTables(elements);
  pages[pageKey(info.label, info.width)] = {
    route: info.label,
    path: info.path,
    width: info.width,
    status: info.status,
    finalUrl: info.finalUrl,
    elements: elements.length,
    tables,
    spacing: spacing(tables),
    animationsReduced: info.animationsReduced,
    animationsRunning: info.animationsRunning,
    focus: await collectFocus(page),
  };
});

const site = {};
for (const width of options.widths) {
  const tables = mergeTables(
    Object.values(pages)
      .filter((entry) => entry.width === width)
      .map((entry) => entry.tables),
  );
  site[width] = { tables, spacing: spacing(tables) };
}

const sortedPages = Object.fromEntries(
  Object.entries(pages).sort(([a], [b]) => a.localeCompare(b)),
);
mkdirSync(dirname(out), { recursive: true });
writeFileSync(
  out,
  `${JSON.stringify({ version: 1, base: options.base, clock: options.clock, widths: options.widths, routes, site, pages: sortedPages }, null, 1)}\n`,
);

for (const width of options.widths) {
  console.log(`\nSite-wide @${width}`);
  for (const [name, table] of Object.entries(site[width].tables)) {
    const top = topValues(table, 6)
      .map(([value, count]) => `${value} (${count})`)
      .join(", ");
    console.log(`  ${name}: ${Object.keys(table).length} distinct | ${top}`);
  }
  const grid = site[width].spacing;
  console.log(
    `  on 4/8px grid: padding ${grid.padding.pct4}/${grid.padding.pct8}%, margin ${grid.margin.pct4}/${grid.margin.pct8}%, gap ${grid.gap.pct4}/${grid.gap.pct8}%`,
  );
}
console.log(`\nWrote ${out}`);

function spacing(tables) {
  return {
    padding: gridShare(tables.padding),
    margin: gridShare(tables.margin),
    gap: gridShare(tables.gap),
  };
}

function readJson(path) {
  return JSON.parse(readFileSync(path, "utf8"));
}

function stamp() {
  return new Date().toISOString().replace(/[:.]/g, "-");
}
