#!/usr/bin/env node
/* global console, process */
/**
 * Which of the Library's four page layouts each route renders. A route is on
 * a layout when its page.tsx, or a layout.tsx above it, renders that layout's
 * component. The four layouts (Pages band of the .pen file):
 *
 *   Index      a list: a dense Grid whose row opens the record in a Panel
 *   Detail     one record, main column and side rail; Read is Detail without
 *              its rail (reports, guides, docs)
 *   Workspace  signed in, master-detail: list left, the item right
 *   Form       one task in one focused column
 *
 * Every list is an Index; loading the record's own URL renders the full
 * Detail page. route-layouts-intended.json says which layout each route is
 * meant to become; a new route picks one there.
 *
 * Index is IndexPage, Detail is DetailPage, Read (Detail without its rail)
 * is ReadPage and Form is FormPage, all in components/patterns. Workspace is
 * ProfileShell (src/profile): the site's sidebar around the signed-in field,
 * whose styles belong to the profile app; it moves to components/patterns
 * once a second domain needs it. The baseline lists the routes still on none
 * and may only shrink. Shapes that exist in code but are
 * not one of the four are reported, so each can be folded into one.
 *
 *   node scripts/route-layouts.mjs           # report and check against the baseline
 *   node scripts/route-layouts.mjs --write   # record the routes still off-layout
 */
import { existsSync, readFileSync, readdirSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const WEB_ROOT = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  "..",
);
const APP = path.join(WEB_ROOT, "app");
const BASELINE = path.join(WEB_ROOT, "scripts/route-layouts-baseline.json");
const INTENDED = path.join(WEB_ROOT, "scripts/route-layouts-intended.json");

/** Library layout -> the component that renders it. Add the component here
 * in the same change that builds it. */
export const LIBRARY_LAYOUTS = {
  Index: "IndexPage",
  Detail: "DetailPage",
  Read: "ReadPage",
  Workspace: "ProfileShell",
  Form: "FormPage",
};

/** What route-layouts-intended.json may name: a layout, Read (Detail without
 * its rail), or a route that is none of them on purpose. */
export const INTENDED_LAYOUTS = [
  ...Object.keys(LIBRARY_LAYOUTS),
  "Home",
  "Special",
  "Retire",
];

/** Page frames in code that are not one of the four, and where each folds. */
export const OUTSIDE_LIBRARY = {
  PageShell:
    "a gutter and an optional rail; folds into Detail (with rail) or Index",
};

/** Art-directed routes that stay off the four layouts on purpose. They are
 * not debt, so they never enter the baseline. */
export const EXEMPT = [
  "/cohorts/[slug]", // cohort page
  "/cohorts/october-13", // essay, art-directed
  "/cohorts/october-13/why",
  "/open-cohort",
  "/vision", // the Vision art palette
  "/vision/[piece]",
  "/events/[eventId]/stage", // projection screen for the room
];

/** Every page.tsx under app, with the layout.tsx files above it. */
export function routesIn(appDir) {
  const routes = [];
  const visit = (dir, layouts) => {
    const entries = readdirSync(dir, { withFileTypes: true });
    const here = entries.some((e) => e.isFile() && e.name === "layout.tsx")
      ? [...layouts, path.join(dir, "layout.tsx")]
      : layouts;
    if (entries.some((e) => e.isFile() && e.name === "page.tsx")) {
      routes.push({
        route: routeOf(appDir, dir),
        files: [...here, path.join(dir, "page.tsx")],
      });
    }
    for (const entry of entries) {
      if (entry.isDirectory() && !entry.name.startsWith(".")) {
        visit(path.join(dir, entry.name), here);
      }
    }
  };
  visit(appDir, []);
  return routes.sort((a, b) => a.route.localeCompare(b.route));
}

/** "app/(public)/jobs/[slug]" -> "/jobs/[slug]": route groups drop out. */
export function routeOf(appDir, dir) {
  const parts = path
    .relative(appDir, dir)
    .split(path.sep)
    .filter((part) => part && !/^\(.*\)$/.test(part) && !part.startsWith("@"));
  return `/${parts.join("/")}`;
}

/** The Library layout and other shapes a route's files render, from JSX use. */
export function layoutsOf(sources) {
  const uses = (name) =>
    sources.some((source) => new RegExp(`<${name}[\\s>/]`).test(source));
  const layouts = Object.entries(LIBRARY_LAYOUTS)
    .filter(([, component]) => component && uses(component))
    .map(([layout]) => layout);
  const other = Object.keys(OUTSIDE_LIBRARY).filter(uses);
  return { layouts, other };
}

const IMPORT = /from\s+["']((?:@\/|\.{1,2}\/)[^"']+)["']/g;

/** A route file and the app's own modules it imports, a few levels deep, so a
 * page that renders a domain component which renders DetailPage counts. The
 * walk stops at components/ui and components/patterns: those are the shapes. */
export function sourcesFor(files, depth = 4) {
  const seen = new Set();
  const sources = [];
  const read = (file, level) => {
    if (seen.has(file) || level > depth) return;
    seen.add(file);
    const source = readFileSync(file, "utf8");
    sources.push(source);
    for (const [, spec] of source.matchAll(IMPORT)) {
      const target = resolveImport(file, spec);
      if (target && !/components\/(ui|patterns)\//.test(target))
        read(target, level + 1);
    }
  };
  for (const file of files) read(file, 0);
  return sources;
}

function resolveImport(from, spec) {
  const base = spec.startsWith("@/")
    ? path.join(WEB_ROOT, "src", spec.slice(2))
    : path.resolve(path.dirname(from), spec);
  for (const candidate of [
    base,
    `${base}.tsx`,
    `${base}.ts`,
    path.join(base, "index.tsx"),
    path.join(base, "index.ts"),
  ]) {
    if (/\.(tsx?)$/.test(candidate) && existsSync(candidate)) return candidate;
  }
  return null;
}

const isMain = process.argv[1] === fileURLToPath(import.meta.url);
if (isMain) {
  const rows = routesIn(APP).map(({ route, files }) => ({
    route,
    ...layoutsOf(sourcesFor(files)),
  }));
  const off = rows
    .filter((row) => row.layouts.length === 0 && !EXEMPT.includes(row.route))
    .map((row) => row.route);

  console.log(`${rows.length} routes`);
  for (const layout of Object.keys(LIBRARY_LAYOUTS)) {
    const on = rows.filter((row) => row.layouts.includes(layout));
    const component = LIBRARY_LAYOUTS[layout] ?? "no component yet";
    console.log(`  ${layout} (${component}): ${on.length}`);
  }
  for (const [component, what] of Object.entries(OUTSIDE_LIBRARY)) {
    const on = rows.filter((row) => row.other.includes(component));
    console.log(
      `  not a Library layout · ${component}, ${what}: ${on.map((r) => r.route).join(", ") || "none"}`,
    );
  }
  console.log(`  exempt, art-directed: ${EXEMPT.length}`);
  console.log(`  on no Library layout: ${off.length}`);
  const intended = JSON.parse(readFileSync(INTENDED, "utf8"));
  const counts = {};
  for (const layout of Object.values(intended))
    counts[layout] = (counts[layout] ?? 0) + 1;
  console.log(
    `  intended: ${INTENDED_LAYOUTS.map((l) => `${l} ${counts[l] ?? 0}`).join(", ")}`,
  );

  if (process.argv.includes("--write")) {
    writeFileSync(BASELINE, `${JSON.stringify({ offLayout: off }, null, 2)}\n`);
    console.log(`Wrote ${path.relative(WEB_ROOT, BASELINE)}`);
    process.exit(0);
  }
  const allowed = new Set(JSON.parse(readFileSync(BASELINE, "utf8")).offLayout);
  const added = off.filter((route) => !allowed.has(route));
  if (added.length > 0) {
    console.error(
      `\nThese routes render none of the four Library layouts:\n  ${added.join("\n  ")}\nRender one (Index, Detail, Workspace, Form; see LIBRARY_LAYOUTS in this script) or, until its component exists, record the route with --write and say why in the commit.`,
    );
    process.exit(1);
  }
  const fixed = [...allowed].filter((route) => !off.includes(route));
  if (fixed.length > 0) {
    console.log(
      `\n${fixed.length} routes left the baseline; record it with --write.`,
    );
  }
}
