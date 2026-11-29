#!/usr/bin/env node
/* global console, process */
/**
 * The shipped-value ratchet: how many distinct text styles, sizes, weights,
 * colours, radii, shadows and spacing values the measured routes render. Each
 * count may go down and may not go up.
 *
 *   node scripts/measure-ui.mjs --base <url> --out tmp/ui/now.json
 *   node scripts/ui-ratchet.mjs tmp/ui/now.json           # fails on a rise
 *   node scripts/ui-ratchet.mjs tmp/ui/now.json --write   # records the lower counts
 *
 * The baseline is `scripts/ui-distinct-baseline.json`. A run is compared only
 * when it measured the same routes at the same widths as the baseline; a
 * different set is a new baseline, written on purpose with `--write --reset`.
 */
import { readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

import {
  distinctCounts,
  lowerBaseline,
  parseArgs,
  ratchetRises,
} from "./ui-parity.mjs";

const BASELINE = path.join(
  path.dirname(fileURLToPath(import.meta.url)),
  "ui-distinct-baseline.json",
);

const { flags, positionals } = parseArgs(process.argv.slice(2));
const [measurePath] = positionals;
if (!measurePath) {
  console.error("Usage: ui-ratchet.mjs <measure.json> [--write [--reset]]");
  process.exit(2);
}

const measure = JSON.parse(readFileSync(measurePath, "utf8"));
const routes = Object.keys(measure.routes ?? {}).sort();
const widths = [...measure.widths].sort((a, b) => a - b);
const current = distinctCounts(measure);
const baseline = readBaseline();

const sameSet =
  baseline &&
  JSON.stringify(baseline.routes) === JSON.stringify(routes) &&
  JSON.stringify(baseline.widths) === JSON.stringify(widths);

if (flags.write) {
  if (baseline && !sameSet && !flags.reset) {
    console.error(
      "This run measured other routes or widths than the baseline. Re-run with the baseline's set, or pass --reset to start a new baseline.",
    );
    process.exit(2);
  }
  const counts =
    baseline && sameSet ? lowerBaseline(baseline.counts, current) : current;
  const next = {
    measuredOn: new Date().toISOString().slice(0, 10),
    base: measure.base,
    widths,
    routes,
    counts,
  };
  writeFileSync(BASELINE, `${JSON.stringify(next, null, 2)}\n`);
  print(counts, baseline?.counts);
  console.log(`\nWrote ${path.relative(process.cwd(), BASELINE)}`);
  process.exit(0);
}

if (!baseline) {
  console.error("No baseline yet: run with --write to record one.");
  process.exit(2);
}
if (!sameSet) {
  console.error(
    `The baseline measured ${baseline.routes.length} routes at ${baseline.widths.join(", ")}; this run measured ${routes.length} at ${widths.join(", ")}. Measure the same set: node scripts/measure-ui.mjs --routes ${baseline.routes.join(",")} --widths ${baseline.widths.join(",")}`,
  );
  process.exit(2);
}

print(current, baseline.counts);
const rises = ratchetRises(baseline.counts, current);
if (rises.length > 0) {
  console.error("\nThese counts rose above the baseline:");
  for (const rise of rises) {
    console.error(
      `  @${rise.width} ${rise.name}: ${rise.allowed} -> ${rise.count}. Use an existing role or scale step instead of a new value (see DESIGN.md).`,
    );
  }
  process.exit(1);
}
console.log(
  "\nNo count rose. If any fell, record it: node scripts/ui-ratchet.mjs <measure.json> --write",
);

function readBaseline() {
  try {
    return JSON.parse(readFileSync(BASELINE, "utf8"));
  } catch {
    return null;
  }
}

function print(counts, before) {
  for (const [width, tables] of Object.entries(counts)) {
    console.log(`@${width}`);
    for (const [name, count] of Object.entries(tables)) {
      const was = before?.[width]?.[name];
      const delta = was === undefined || was === count ? "" : ` (was ${was})`;
      console.log(`  ${name}: ${count}${delta}`);
    }
  }
}
