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
 * is ReadPage or a DetailPage with no side, and Form is FormPage, all in
 * components/patterns. Workspace is ProfileShell (src/profile): the site's
 * sidebar around the signed-in field, whose styles belong to the profile
 * app; it moves to components/patterns once a second domain needs it.
 *
 * A route is done when it renders the layout it is meant to become. The
 * routes not yet there are the baseline, which may only shrink. Shapes that
 * exist in code but are not one of the four are reported, so each can be
 * folded into one.
 *
 * A route on Index, Detail, Read or Form gets its title from the layout, so
 * its page.tsx renders no <h1> of its own. Routes that still do are the
 * baseline's ownTitle list, which may only shrink.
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
  "/tuesdays", // Tuesday nights, art-directed
  "/events", // the full-screen map; its list lives in the map's own panel
  "/projects", // Projects, the signed-in home: a table of charts filling the pane (12/14)
  "/sources", // Sources, the coverage map: the same table seen from below (12/14)
  "/agents", // Agents: the same Instrument frame, a table of charts filling the pane (12/14)
  "/map", // the full-screen map, moved from / on 12/10
  "/week", // Your week: the same Instrument frame, what is new for what you follow (12/14)
  "/coming-soon", // Something fun is coming: the night sky every page shows while COMING_SOON is on (12/16)
];

/**
 * Every page.tsx under app, with the layout.tsx files above it and the nearest
 * route-level not-found.tsx: a page that always calls notFound() (like the
 * owner-only /b/ pages) renders through that boundary, so its layout counts.
 * The app-wide not-found at the root is not a route's own and is left out.
 */
export function routesIn(appDir) {
  const routes = [];
  const visit = (dir, layouts, notFound) => {
    const entries = readdirSync(dir, { withFileTypes: true });
    const has = (name) => entries.some((e) => e.isFile() && e.name === name);
    const here = has("layout.tsx")
      ? [...layouts, path.join(dir, "layout.tsx")]
      : layouts;
    const boundary =
      dir !== appDir && has("not-found.tsx")
        ? path.join(dir, "not-found.tsx")
        : notFound;
    if (has("page.tsx")) {
      routes.push({
        route: routeOf(appDir, dir),
        files: [
          ...here,
          ...(boundary === null ? [] : [boundary]),
          path.join(dir, "page.tsx"),
        ],
      });
    }
    for (const entry of entries) {
      if (entry.isDirectory() && !entry.name.startsWith(".")) {
        visit(path.join(dir, entry.name), here, boundary);
      }
    }
  };
  visit(appDir, [], null);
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

const COMMENT_OR_STRING =
  /\/\*[\s\S]*?\*\/|\/\/[^\n]*|"(?:\\.|[^"\\\n])*"|'(?:\\.|[^'\\\n])*'|`(?:\\.|[^`\\])*`/g;

/** Source with comments and string literals blanked, so a layout named in a
 * comment or a string does not count as rendered. */
export function codeOf(source) {
  return source.replace(COMMENT_OR_STRING, (match) =>
    match.startsWith("/") ? "" : '""',
  );
}

/** The props of every `<name ...>` opening tag, up to the `>` outside braces. */
function openingTags(code, name) {
  const tags = [];
  const start = new RegExp(`<${name}[\\s>/]`, "g");
  for (const match of code.matchAll(start)) {
    let depth = 0;
    let end = match.index + name.length + 1;
    for (; end < code.length; end++) {
      const char = code[end];
      if (char === "{") depth++;
      else if (char === "}") depth--;
      else if (char === ">" && depth === 0) break;
    }
    tags.push(code.slice(match.index + name.length + 1, end));
  }
  return tags;
}

/** The Library layout and other shapes a route's files render, from JSX use.
 * `read` is true when every DetailPage it renders has no side rail. */
export function layoutsOf(sources) {
  const code = sources.map(codeOf);
  const uses = (name) =>
    code.some((source) => new RegExp(`<${name}[\\s>/]`).test(source));
  const layouts = Object.entries(LIBRARY_LAYOUTS)
    .filter(([, component]) => component && uses(component))
    .map(([layout]) => layout);
  const other = Object.keys(OUTSIDE_LIBRARY).filter(uses);
  const read = !code.some((source) =>
    openingTags(source, LIBRARY_LAYOUTS.Detail).some((props) =>
      /(^|\s)side[\s=]/.test(stripBraces(props)),
    ),
  );
  return { layouts, other, read };
}

/** Props with every {...} expression removed, so only top-level names remain. */
function stripBraces(props) {
  let out = "";
  let depth = 0;
  for (const char of props) {
    if (char === "{") depth++;
    else if (char === "}") depth--;
    else if (depth === 0) out += char;
  }
  return out;
}

/** Layouts whose component renders the page title (and its crumbs), so a
 * page on one must not render its own. */
export const TITLED_LAYOUTS = ["Index", "Detail", "Read", "Form"];

/** The fix a page with its own title gets. */
export const OWN_TITLE_FIX =
  "pass the title to the layout (IndexPage title, DetailHead title, ReadPage title, FormPage title)";

/** Whether a route's page.tsx, on its own, renders a literal <h1>. Imported
 * components are not read: a layout's own heading lives in them. */
export function pageOwnsTitle(pageSource) {
  return /<h1[\s>/]/.test(codeOf(pageSource));
}

/** Whether a route renders a titled layout and also its own <h1>. */
export function doublesTitle({ layouts }, pageSource) {
  return (
    layouts.some((layout) => TITLED_LAYOUTS.includes(layout)) &&
    pageOwnsTitle(pageSource)
  );
}

/** The layout an intended name is drawn with: Read is Detail without a rail. */
export function layoutFor(intended) {
  return intended === "Read" ? "Detail" : intended;
}

/** Whether a route renders the layout route-layouts-intended.json names. A
 * Read route renders ReadPage, or DetailPage with no side rail. */
export function onIntended({ layouts, read }, intended) {
  if (intended === "Read" && layouts.includes("Read")) return true;
  if (!layouts.includes(layoutFor(intended))) return false;
  return intended !== "Read" || read;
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
    page: files.at(-1),
    ...layoutsOf(sourcesFor(files)),
  }));
  const ownTitle = rows
    .filter((row) => doublesTitle(row, readFileSync(row.page, "utf8")))
    .map((row) => row.route);
  const intended = JSON.parse(readFileSync(INTENDED, "utf8"));
  const off = rows
    .filter(
      (row) =>
        !EXEMPT.includes(row.route) && !onIntended(row, intended[row.route]),
    )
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
  console.log(`  not yet on their intended layout: ${off.length}`);
  console.log(`  render their own <h1> on a titled layout: ${ownTitle.length}`);
  const counts = {};
  for (const layout of Object.values(intended))
    counts[layout] = (counts[layout] ?? 0) + 1;
  console.log(
    `  intended: ${INTENDED_LAYOUTS.map((l) => `${l} ${counts[l] ?? 0}`).join(", ")}`,
  );

  if (process.argv.includes("--write")) {
    writeFileSync(
      BASELINE,
      `${JSON.stringify({ offLayout: off, ownTitle }, null, 2)}\n`,
    );
    console.log(`Wrote ${path.relative(WEB_ROOT, BASELINE)}`);
    process.exit(0);
  }
  const baseline = JSON.parse(readFileSync(BASELINE, "utf8"));
  const allowed = new Set(baseline.offLayout);
  const allowedTitles = new Set(baseline.ownTitle ?? []);
  const titled = ownTitle.filter((route) => !allowedTitles.has(route));
  if (titled.length > 0) {
    console.error(
      `\nThese routes render a layout that sets the page title, and their page.tsx renders its own <h1> too:\n  ${titled
        .map(
          (route) =>
            `${route} (${path.relative(WEB_ROOT, rows.find((row) => row.route === route).page)})`,
        )
        .join("\n  ")}\nFix: ${OWN_TITLE_FIX}.`,
    );
    process.exit(1);
  }
  const titleFixed = [...allowedTitles].filter(
    (route) => !ownTitle.includes(route),
  );
  if (titleFixed.length > 0) {
    console.log(
      `\n${titleFixed.length} routes no longer render their own <h1>; record it with --write.`,
    );
  }
  const added = off.filter((route) => !allowed.has(route));
  if (added.length > 0) {
    console.error(
      `\nThese routes do not render the layout route-layouts-intended.json names:\n  ${added.map((route) => `${route} (meant to be ${intended[route] ?? "unnamed: add it to route-layouts-intended.json"})`).join("\n  ")}\nRender it (${Object.entries(
        LIBRARY_LAYOUTS,
      )
        .filter(([, c]) => c)
        .map(([l, c]) => `${l}: <${c}>`)
        .join(
          ", ",
        )}; or <DetailPage> without side for Read) or, until its component exists, record the route with --write and say why in the commit.`,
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
