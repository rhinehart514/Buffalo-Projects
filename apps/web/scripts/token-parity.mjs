/**
 * Token parity: proves a token change is value-preserving.
 *
 * Loads the token CSS from a base git ref and from the working tree into the
 * same static fixture page in headless Chromium, reads the resolved value of
 * every custom property declared in either version on a set of probe
 * elements (lake `.bp-system`, its cohort and workspace materials, Instrument
 * `[data-instrument]` with and without the profile `.screen`, a portaled
 * Instrument dialog), under light and dark colour schemes and with and
 * without reduced motion, and diffs them.
 *
 * A property counts as a difference when its resolved value changed, or when
 * it resolved in the base and no longer does. A name that never appeared in
 * the base CSS may be added (new roles); a name the base declared somewhere
 * may not start resolving on a probe where it was empty before.
 *
 *   node scripts/token-parity.mjs [--base <ref>] [--json <file>]
 *
 * Exit 0 with "diffs: 0", or exit 1 and list each difference.
 */
import { execFileSync } from "node:child_process";
import { readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { chromium } from "playwright";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const WEB_ROOT = path.resolve(__dirname, "..");

/* Token CSS in production load order: app/layout.tsx imports the generated
 * tokens, globals (which pulls in the Tailwind theme), then the foundation;
 * profile and email-door components import the Instrument palette and the
 * Instrument module. globals.css itself is Tailwind input and declares no
 * token, so it is left out. */
const CSS_FILES = [
  "src/styles/tokens.generated.css",
  "src/styles/theme.generated.css",
  "src/styles/buffalo-foundation.css",
  "src/tokens/profileInstrument.css",
  "src/profile/Instrument.module.css",
];

/* Each fixture is one document; body:has() materials need their own page. */
const FIXTURES = {
  standard: `
    <div id="root-probe"></div>
    <div class="bp-system" id="lake">
      <div id="lake-child"></div>
      <div data-instrument="true" id="door"><span id="door-child"></span></div>
      <div data-instrument="" class="screen" id="screen">
        <span id="screen-child"></span>
        <div class="bp-system" id="screen-lake"></div>
        <div data-instrument="true" id="screen-door"></div>
      </div>
      <div class="landing-light" id="landing"></div>
      <div data-profile-theme="lake" id="profile-lake"></div>
      <div data-profile-theme="graphite" id="profile-graphite"></div>
    </div>
    <div class="bp-system" data-material="cohort" id="cohort">
      <div data-instrument="" class="screen" id="cohort-screen"></div>
    </div>
    <div data-instrument="" id="portal"><div class="bp-system" id="portal-lake"></div></div>`,
  workspace: `
    <div class="bp-system" data-material="workspace" id="workspace">
      <div data-instrument="" class="screen" id="workspace-screen"></div>
    </div>
    <div data-instrument="" id="workspace-portal"></div>`,
};

const CONTEXTS = [
  { colorScheme: "light", reducedMotion: "no-preference" },
  { colorScheme: "dark", reducedMotion: "no-preference" },
  { colorScheme: "light", reducedMotion: "reduce" },
  { colorScheme: "dark", reducedMotion: "reduce" },
];

function args() {
  const out = { base: "main", json: null };
  const argv = process.argv.slice(2);
  for (let i = 0; i < argv.length; i += 1) {
    if (argv[i] === "--base") out.base = argv[++i];
    else if (argv[i] === "--json") out.json = argv[++i];
  }
  return out;
}

function gitShow(ref, file) {
  const repoPath = path.posix.join("apps/web", file);
  try {
    return execFileSync("git", ["show", `${ref}:${repoPath}`], {
      cwd: WEB_ROOT,
      encoding: "utf8",
      maxBuffer: 64 * 1024 * 1024,
      stdio: ["ignore", "pipe", "ignore"],
    });
  } catch {
    return "";
  }
}

/* Tailwind compiles `@theme { … }` to `@layer theme { :root { … } }`; a
 * browser drops the unknown at-rule, so do the same rewrite here. */
function compileTheme(css) {
  const start = css.indexOf("@theme {");
  if (start === -1) return css;
  let depth = 0;
  for (let i = css.indexOf("{", start); i < css.length; i += 1) {
    if (css[i] === "{") depth += 1;
    else if (css[i] === "}") {
      depth -= 1;
      if (depth === 0) {
        const body = css.slice(css.indexOf("{", start) + 1, i);
        return `${css.slice(0, start)}@layer theme { :root {${body}} }${css.slice(i + 1)}`;
      }
    }
  }
  return css;
}

function declaredNames(css) {
  const names = new Set();
  for (const match of css.matchAll(/(--[A-Za-z0-9_-]+)\s*:/g)) {
    names.add(match[1]);
  }
  return names;
}

async function readVersion(ref) {
  const files = [];
  for (const file of CSS_FILES) {
    const text =
      ref === null
        ? await readFile(path.join(WEB_ROOT, file), "utf8").catch(() => "")
        : gitShow(ref, file);
    files.push({
      file,
      css: file.endsWith("theme.generated.css") ? compileTheme(text) : text,
    });
  }
  return files;
}

function page(files, fixture) {
  const styles = files
    .map(({ file, css }) => `<style data-file="${file}">\n${css}\n</style>`)
    .join("\n");
  return `<!doctype html><html class="dark"><head><meta charset="utf-8">${styles}</head><body class="antialiased">${fixture}</body></html>`;
}

async function measure(browser, files, names) {
  const result = {};
  for (const ctx of CONTEXTS) {
    const context = await browser.newContext({
      colorScheme: ctx.colorScheme,
      reducedMotion: ctx.reducedMotion,
    });
    const tab = await context.newPage();
    for (const [fixtureName, fixture] of Object.entries(FIXTURES)) {
      await tab.setContent(page(files, fixture));
      const values = await tab.evaluate(
        (list) => {
          const out = {};
          const probes = [
            document.documentElement,
            document.body,
            ...document.querySelectorAll("[id]"),
          ];
          for (const el of probes) {
            const id =
              el === document.documentElement
                ? "html"
                : el === document.body
                  ? "body"
                  : el.id;
            const cs = getComputedStyle(el);
            const row = {};
            for (const name of list) {
              row[name] = cs.getPropertyValue(name).replace(/\s+/g, " ").trim();
            }
            out[id] = row;
          }
          return out;
        },
        [...names],
      );
      for (const [probe, row] of Object.entries(values)) {
        result[
          `${ctx.colorScheme}/${ctx.reducedMotion}/${fixtureName}/${probe}`
        ] = row;
      }
    }
    await context.close();
  }
  return result;
}

const { base, json } = args();
const before = await readVersion(base);
const after = await readVersion(null);
const baseNames = new Set(before.flatMap(({ css }) => [...declaredNames(css)]));
const headNames = new Set(after.flatMap(({ css }) => [...declaredNames(css)]));
const names = new Set([...baseNames, ...headNames]);

const browser = await chromium.launch();
const a = await measure(browser, before, names);
const b = await measure(browser, after, names);
await browser.close();

const diffs = [];
const added = new Set();
let compared = 0;
for (const key of Object.keys(a)) {
  for (const name of names) {
    const was = a[key][name];
    const now = b[key][name];
    if (baseNames.has(name)) {
      compared += 1;
      if (was !== now)
        diffs.push({ where: key, name, before: was, after: now });
    } else if (now !== "") {
      added.add(name);
    }
  }
}

const resolvedBefore = Object.values(a).reduce(
  (n, row) => n + Object.values(row).filter((v) => v !== "").length,
  0,
);
const summary = {
  base,
  probes: Object.keys(a).length,
  namesInBase: baseNames.size,
  namesInHead: headNames.size,
  compared,
  resolvedInBase: resolvedBefore,
  added: [...added].sort(),
  diffs,
};
if (json) await writeFile(json, `${JSON.stringify(summary, null, 2)}\n`);

console.log(
  `token parity vs ${base}: ${summary.probes} probes (4 contexts), ${baseNames.size} base names, ` +
    `${compared} values compared (${resolvedBefore} resolved), ${added.size} new names, diffs: ${diffs.length}`,
);
for (const d of diffs.slice(0, 60)) {
  console.log(
    `  ${d.where} ${d.name}: ${JSON.stringify(d.before)} -> ${JSON.stringify(d.after)}`,
  );
}
if (diffs.length > 60) console.log(`  … ${diffs.length - 60} more`);
process.exit(diffs.length === 0 ? 0 : 1);
