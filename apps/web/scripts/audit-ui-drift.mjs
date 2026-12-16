import {
  existsSync,
  readdirSync,
  readFileSync,
  statSync,
  writeFileSync,
} from "node:fs";
import { dirname, join, relative, resolve } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

import { runBaselineGrowthCheck } from "../../../scripts/baseline-growth.mjs";

import {
  collectUiArchitectureFindings,
  UI_ARCHITECTURE_FINDING_FIXES,
  UI_ARCHITECTURE_FINDING_NAMES,
} from "./ui-architecture-policy.mjs";
import {
  collectCustomPropertyGraph,
  findBlueGradients,
  findLiteralScaleValues,
  findOffScaleValues,
  findPatternFrameLiterals,
  findUndefinedCustomProperties,
  findVarFallbacks,
  findUngatedHover,
  findCardsOnALine,
  findRingsWithoutEdge,
  findDisplayWithoutSpacing,
  findUnreadTokenDefinitions,
  UI_TOKEN_FINDING_FIXES,
  UI_TOKEN_FINDING_NAMES,
} from "./audit-ui-drift-tokens.mjs";

/**
 * Buffalo's design-system drift audit.
 *
 * The default invocation is intentionally report-only so it can be used while
 * a migration is in progress. `--check` turns the report into a non-destructive
 * ratchet: current findings may be removed, but a new finding (or a duplicate
 * of an existing one) fails against scripts/ui-drift-baseline.json. Run
 * `--update-baseline` only after reviewing an intentional, newly accepted
 * exception. `--check` also compares baseline totals with merge-base/main;
 * increases need a UI-drift-growth commit trailer, so updating the baseline
 * cannot silently accept growth. `--check-growth` runs that comparison alone.
 *
 * The audit owns two kinds of contract:
 * - visual drift: literal colors, arbitrary Tailwind radii, suppressed focus,
 *   and pulsing affordances;
 * - architecture drift: headless behavior primitives stay behind
 *   components/ui, icon vendors stay behind src/icons, and product layers do
 *   not leak downward;
 * - migration drift: missing stable slots and React 18 wrapper patterns can be
 *   retired without new instances replacing them;
 * - token drift (scripts/audit-ui-drift-tokens.mjs): blue gradients and literal
 *   typography/motion values in CSS modules, spacing off the 4px grid, radii
 *   off the radius tokens and media queries off the three breakpoints in CSS
 *   modules, literal frame lengths in pattern CSS and var() fallbacks in CSS
 *   modules are ratcheted; every `var()` must
 *   resolve (no baseline: `--check` fails on any undefined name); unread
 *   token definitions are a warning-only count.
 *
 * This is a source check, not a formatter or fixer. It never edits product
 * files; baseline updates are explicit and limited to its own JSON file.
 */

const SCRIPT_DIR = dirname(fileURLToPath(import.meta.url));
const DEFAULT_ROOT = resolve(SCRIPT_DIR, "..");
const TARGET_DIRS = ["app", "src"];
const BASELINE_PATH = join(SCRIPT_DIR, "ui-drift-baseline.json");
const IGNORED_PARTS = new Set([
  ".git",
  ".next",
  "node_modules",
  "dist",
  "build",
  "coverage",
  "test-results",
  "playwright-report",
]);
// Preserve the older non-color audit scope; colors have no handwritten-file exemptions.
const LEGACY_IGNORED_PATHS = [
  "app/manifest.ts",
  "src/lib/ogTheme.ts",
  "src/styles/design-system.ts",
  "src/styles/theme.ts",
  "src/styles/globals.css",
];
const EXTENSIONS = new Set([".ts", ".tsx", ".js", ".jsx", ".css", ".scss"]);
/**
 * The two files allowed to write a literal design value: foundations.css is
 * the source and foundations.ts mirrors it for code that cannot read CSS.
 * Everything else in app/ and src/ is scanned.
 */
const AUDIT_EXCLUDED_PREFIXES = [];
const AUDIT_EXCLUDED_FILES = new Set([
  "src/styles/foundations.css",
  "src/tokens/foundations.ts",
]);
// Definitions for the var() resolve check that live outside app/ and src/.
const EXTRA_DEFINITION_FILES = [];

function isAuditExcluded(rel) {
  return (
    AUDIT_EXCLUDED_PREFIXES.some((prefix) => rel.startsWith(prefix)) ||
    AUDIT_EXCLUDED_FILES.has(rel) ||
    /(?:^|\/)[^/]+\.generated\.[^/]+$/u.test(rel)
  );
}

/**
 * Colors cover all app/src source outside tokens and *.generated.* artifacts,
 * including legacy theme files and test fixtures. Token-based rgb/hsl/oklch
 * wrappers remain valid. The stable finding key includes the complete source
 * line, so changing a literal is still treated as a new finding.
 */
const VISUAL_CHECKS = [
  {
    name: "hardcoded color",
    pattern:
      /(?<![&a-z0-9])#(?:[0-9a-f]{8}|[0-9a-f]{6}|[0-9a-f]{4}|[0-9a-f]{3})(?![a-z0-9-])|(?:\b|(?<=_))(?:rgba?|hsla?|oklch)\((?!\s*var\()|\b(?:bg|text|border)-(?:white|black|slate|zinc|neutral|gray|stone|amber|orange|emerald|green|blue|indigo|purple|red|pink)-/giu,
  },
  {
    name: "suppressed focus style",
    pattern: /focus-visible:ring-0|:focus-visible\s*\{\s*outline:\s*none/g,
  },
  {
    name: "pulsing UI affordance",
    pattern: /\banimate-(?:ping|pulse)\b/g,
  },
  {
    name: "dark mode",
    pattern: /(?<![\w-])dark:(?=[\w[!-])|prefers-color-scheme:\s*dark/gu,
    fix: "the product is light only: delete the dark: variant or the prefers-color-scheme: dark block",
  },
  {
    name: "live text",
    pattern:
      /(?<![\w-])text-live(?![\w-])|(?<![\w-])color:\s*var\(--color-live\)/gu,
    fix: "live text is text-link (var(--color-link)); live is for dots, lines and halos only",
  },
  {
    name: "generic error copy",
    pattern:
      /Something went wrong|\bOops\b|Please (?:try again|check|refresh|contact)/gu,
    fix: 'say what failed and the next step, without "please": "Unable to save. Check your connection and try again."',
  },
  {
    name: "hand-built plural",
    pattern: /[!=]== 1 \? "s?" : "s?"/gu,
    fix: 'say a count with counted(n, "opening") or its noun with noun(n, "opening") from src/lib/counted.ts',
  },
  {
    name: "status text without ink",
    pattern:
      /(?<![\w-])text-(?:warn|error)(?![\w-])|(?<![\w-])color:\s*var\(--color-(?:warn|error)\)/gu,
    fix: "status text is text-warn-ink or text-error-ink (var(--color-warn-ink), var(--color-error-ink)); warn and error are for the dot and edge",
  },
];

/** The fix each ratcheted finding names when it fails --check. */
export const UI_DRIFT_FINDING_FIXES = {
  ...Object.fromEntries(
    VISUAL_CHECKS.filter((check) => check.fix).map((check) => [
      check.name,
      check.fix,
    ]),
  ),
  ...UI_ARCHITECTURE_FINDING_FIXES,
  ...UI_TOKEN_FINDING_FIXES,
};

const nativeControlPattern =
  /<(?:button|input|textarea|select)\b(?=[^>]*className=)[^>]*>/g;

function hasGlobalFocusCoverage(root) {
  const globalsPath = join(root, "src/styles/globals.css");
  if (!existsSync(globalsPath)) {
    return false;
  }
  const globals = readFileSync(globalsPath, "utf8");
  return /:focus-visible\s*\{[^}]*outline:\s*2px solid/s.test(globals);
}

function walk(dir, root, files = [], { includeExcluded = false } = {}) {
  if (!existsSync(dir)) {
    return files;
  }

  for (const entry of readdirSync(dir)) {
    if (IGNORED_PARTS.has(entry)) {
      continue;
    }

    const path = join(dir, entry);
    const stats = statSync(path);
    if (stats.isDirectory()) {
      walk(path, root, files, { includeExcluded });
      continue;
    }

    const ext = path.slice(path.lastIndexOf("."));
    const rel = relative(root, path).split("\\").join("/");
    if (!EXTENSIONS.has(ext) || (!includeExcluded && isAuditExcluded(rel))) {
      continue;
    }
    files.push(path);
  }
  return files;
}

function sourceFiles(root) {
  return TARGET_DIRS.flatMap((dir) => walk(join(root, dir), root)).sort();
}

/** Every file that can define or read a custom property, generated included. */
function customPropertyRecords(root) {
  const files = [
    ...TARGET_DIRS.flatMap((dir) =>
      walk(join(root, dir), root, [], { includeExcluded: true }),
    ),
    ...EXTRA_DEFINITION_FILES.map((file) => join(root, file)).filter((file) =>
      existsSync(file),
    ),
  ].sort();
  return files.map((file) => ({
    file: relativePath(root, file),
    source: readFileSync(file, "utf8"),
  }));
}

function lineNumberAt(source, index) {
  return source.slice(0, index).split(/\r?\n/).length;
}

function sourceLineAt(source, index) {
  const lineStart = source.lastIndexOf("\n", index - 1) + 1;
  const lineEnd = source.indexOf("\n", index);
  return source
    .slice(lineStart, lineEnd === -1 ? source.length : lineEnd)
    .trim();
}

// Color functions may span lines and contain nested var()/calc() calls. Keep
// every channel in the identity so editing a later line cannot reuse approval.
function colorValueAt(source, match) {
  if (!match[0].endsWith("(")) return match[0];
  let depth = 1;
  for (
    let index = match.index + match[0].length;
    index < source.length;
    index++
  ) {
    if (source[index] === "(") depth++;
    if (source[index] === ")" && --depth === 0) {
      return source.slice(match.index, index + 1).replace(/\s+/gu, " ");
    }
  }
  return match[0];
}

function displaySample(context) {
  return context.slice(0, 240);
}

/** Quoted metadata keys such as "Amherst, NY #0213" name stores, not colors. */
function numberedLabelHashes(source) {
  const indexes = new Set();
  const labels = /(["'])([A-Za-z][^"'{};:\r\n]* )#\d{3,8}\1\s*:/g;
  for (const match of source.matchAll(labels)) {
    indexes.add((match.index ?? 0) + match[0].lastIndexOf("#"));
  }
  return indexes;
}

function relativePath(root, path) {
  return relative(root, path).split("\\").join("/");
}

function findingKey(finding) {
  return JSON.stringify({
    file: finding.file,
    name: finding.name,
    value: finding.value,
    // Keep the complete source line in the identity. `sample` is deliberately
    // truncated for terminal output and must not allow a changed literal to
    // evade the ratchet.
    context: finding.context ?? finding.sample,
  });
}

function createTotals() {
  return new Map([
    ...VISUAL_CHECKS.map((check) => [check.name, 0]),
    ...UI_ARCHITECTURE_FINDING_NAMES.map((name) => [name, 0]),
    ["native control focus coverage missing", 0],
    ...UI_TOKEN_FINDING_NAMES.map((name) => [name, 0]),
  ]);
}

/**
 * Return every current finding, including stable identity data for ratcheting.
 * The function is exported for focused tests and for future CI integrations.
 */
export function collectUiDrift(root = DEFAULT_ROOT) {
  const absoluteRoot = resolve(root);
  const totals = createTotals();
  const findings = [];
  const globalFocusCoverage = hasGlobalFocusCoverage(absoluteRoot);
  const customProperties = collectCustomPropertyGraph(
    customPropertyRecords(absoluteRoot),
  );

  function addFinding(finding) {
    totals.set(finding.name, (totals.get(finding.name) ?? 0) + 1);
    findings.push(finding);
  }

  for (const file of sourceFiles(absoluteRoot)) {
    const rel = relativePath(absoluteRoot, file);
    const source = readFileSync(file, "utf8");
    const labelHashes = numberedLabelHashes(source);

    const legacyExcluded =
      rel.includes("/__tests__/") ||
      /\.(?:test|spec)\.[^.]+$/u.test(rel) ||
      LEGACY_IGNORED_PATHS.some((ignored) => rel === ignored);

    for (const finding of legacyExcluded
      ? []
      : collectUiArchitectureFindings({
          file: rel,
          source,
        })) {
      addFinding(finding);
    }

    const testFile =
      rel.includes("/__tests__/") || /\.(?:test|spec)\.[^.]+$/u.test(rel);
    if (!testFile) {
      for (const finding of findBlueGradients(
        { file: rel, source },
        customProperties.definitions,
      )) {
        addFinding(finding);
      }
      for (const finding of [
        ...findLiteralScaleValues({ file: rel, source }),
        ...findOffScaleValues({ file: rel, source }),
        ...findPatternFrameLiterals({ file: rel, source }),
        ...findVarFallbacks({ file: rel, source }),
        ...findUngatedHover({ file: rel, source }),
        ...findCardsOnALine({ file: rel, source }),
        ...findRingsWithoutEdge({ file: rel, source }),
        ...findDisplayWithoutSpacing({ file: rel, source }),
      ]) {
        addFinding(finding);
      }
    }

    for (const match of source.matchAll(nativeControlPattern)) {
      if (legacyExcluded || globalFocusCoverage) {
        continue;
      }
      const context = sourceLineAt(source, match.index ?? 0);
      addFinding({
        file: rel,
        line: lineNumberAt(source, match.index ?? 0),
        name: "native control focus coverage missing",
        value: match[0].replace(/\s+/g, " ").trim().slice(0, 240),
        context,
        sample: displaySample(context),
      });
    }

    for (const check of VISUAL_CHECKS) {
      if (legacyExcluded && check.name !== "hardcoded color") continue;
      check.pattern.lastIndex = 0;
      for (const match of source.matchAll(check.pattern)) {
        if (
          check.name === "hardcoded color" &&
          match[0].startsWith("#") &&
          labelHashes.has(match.index ?? 0)
        ) {
          continue;
        }
        const context = sourceLineAt(source, match.index ?? 0);
        addFinding({
          file: rel,
          line: lineNumberAt(source, match.index ?? 0),
          name: check.name,
          value:
            check.name === "hardcoded color"
              ? colorValueAt(source, match)
              : match[0],
          context,
          sample: displaySample(context),
        });
      }
    }
  }

  return {
    root: absoluteRoot,
    totals,
    findings,
    undefinedCustomProperties: findUndefinedCustomProperties(customProperties),
    unreadTokenDefinitions: findUnreadTokenDefinitions(customProperties),
  };
}

function entriesByCategory(findings) {
  const categories = new Map();
  for (const finding of findings) {
    const entries = categories.get(finding.name) ?? new Map();
    const key = findingKey(finding);
    const previous = entries.get(key);
    entries.set(key, {
      file: finding.file,
      value: finding.value,
      context: finding.context ?? finding.sample,
      sample: finding.sample,
      count: (previous?.count ?? 0) + 1,
    });
    categories.set(finding.name, entries);
  }
  return categories;
}

/**
 * Build a reviewable baseline from a report. Entries are exact file/value/
 * source-line identities, rather than only totals, so equal-count
 * substitutions do not evade the ratchet. Removed entries need no baseline
 * update.
 */
export function createUiDriftBaseline(report) {
  const categories = {};
  for (const [name, entries] of [...entriesByCategory(report.findings)].sort(
    ([a], [b]) => a.localeCompare(b),
  )) {
    categories[name] = [...entries.values()].sort(
      (a, b) =>
        a.file.localeCompare(b.file) ||
        a.value.localeCompare(b.value) ||
        a.sample.localeCompare(b.sample),
    );
  }

  return {
    version: 1,
    description:
      "Reviewed UI drift findings. Removed findings are allowed; new entries fail the ratchet.",
    categories,
  };
}

function baselineEntries(baseline) {
  const categories = new Map();
  for (const [name, entries] of Object.entries(baseline?.categories ?? {})) {
    const counts = new Map();
    for (const entry of entries ?? []) {
      const key = findingKey({ name, ...entry });
      counts.set(key, Number(entry.count) || 0);
    }
    categories.set(name, counts);
  }
  return categories;
}

/**
 * Compare a report against a baseline. The returned `newFindings` list is
 * empty when the current report is a subset of the reviewed baseline.
 */
export function compareUiDriftToBaseline(report, baseline) {
  const allowed = baselineEntries(baseline);
  const current = entriesByCategory(report.findings);
  const newFindings = [];

  for (const [name, entries] of current) {
    const categoryAllowed = allowed.get(name) ?? new Map();
    for (const [key, entry] of entries) {
      const permitted = categoryAllowed.get(key) ?? 0;
      if (entry.count <= permitted) {
        continue;
      }
      newFindings.push({
        name,
        file: entry.file,
        value: entry.value,
        sample: entry.sample,
        count: entry.count - permitted,
      });
    }
  }

  return newFindings.sort(
    (a, b) => a.file.localeCompare(b.file) || a.name.localeCompare(b.name),
  );
}

function reportText(report) {
  const lines = ["UI drift audit"];
  for (const [name, count] of report.totals.entries()) {
    lines.push(`${name}: ${count}`);
  }
  lines.push(
    `undefined custom property: ${report.undefinedCustomProperties?.length ?? 0} (no baseline; must stay 0)`,
    `unread token definition: ${report.unreadTokenDefinitions?.length ?? 0} (warning only)`,
  );

  if (report.findings.length > 0) {
    lines.push("\nFirst findings:");
    for (const finding of report.findings.slice(0, 120)) {
      lines.push(
        `${finding.file}:${finding.line} [${finding.name}] ${finding.sample}`,
      );
    }
  }
  return lines.join("\n");
}

function loadBaseline(path = BASELINE_PATH) {
  if (!existsSync(path)) {
    return null;
  }
  try {
    return JSON.parse(readFileSync(path, "utf8"));
  } catch (error) {
    throw new Error(`could not parse ${path}: ${error.message}`);
  }
}

function writeBaseline(path, report) {
  writeFileSync(
    path,
    `${JSON.stringify(createUiDriftBaseline(report), null, 2)}\n`,
  );
}

/** Stable trailer keys, e.g. "hardcoded color" becomes "hardcoded-color". */
export function uiDriftBaselineTotals(baseline) {
  return new Map(
    Object.entries(baseline?.categories ?? {}).map(([name, entries]) => [
      name.replaceAll(" ", "-"),
      entries.reduce((sum, entry) => sum + (Number(entry.count) || 0), 0),
    ]),
  );
}

export function runUiDriftGrowthCheck({
  root = resolve(DEFAULT_ROOT, "../.."),
  baselinePath = "apps/web/scripts/ui-drift-baseline.json",
} = {}) {
  return runBaselineGrowthCheck({
    root,
    baselinePath,
    totals: uiDriftBaselineTotals,
    trailerName: "UI-drift-growth",
    label: "UI drift growth",
    baseOverride: process.env.UI_DRIFT_GROWTH_BASE,
  });
}

/**
 * Undefined var() reads have no baseline: any one fails `--check`, and the
 * message names the fix.
 */
export function undefinedCustomPropertyErrors(report) {
  const uses = report.undefinedCustomProperties ?? [];
  if (uses.length === 0) return [];
  const lines = [
    `\nUndefined custom properties (${uses.length}): every var(--x) must resolve to a definition.`,
  ];
  for (const use of uses) {
    const fallback = use.hasFallback ? " (a fallback does not count)" : "";
    lines.push(`- ${use.file}:${use.line} ${use.name}${fallback}`);
    lines.push(`  ${use.context.slice(0, 240)}`);
  }
  lines.push(
    "\nFix: point the read at the real token that renders the same value (see src/styles/tokens.generated.css and src/styles/theme.generated.css), or define the property where it is set. A property a library writes at runtime goes in RUNTIME_CUSTOM_PROPERTIES in apps/web/scripts/audit-ui-drift-tokens.mjs with the library that sets it.",
  );
  return lines;
}

export function runUiDriftAudit({
  root = DEFAULT_ROOT,
  baselinePath = join(resolve(root), "scripts/ui-drift-baseline.json"),
  check = false,
  updateBaseline = false,
} = {}) {
  const report = collectUiDrift(root);
  console.log(reportText(report));
  if (report.unreadTokenDefinitions.length > 0) {
    console.log(
      `\nWarning: ${report.unreadTokenDefinitions.length} token definitions are never read through var(): ${report.unreadTokenDefinitions
        .slice(0, 12)
        .map(({ name }) => name)
        .join(
          ", ",
        )}${report.unreadTokenDefinitions.length > 12 ? ", ..." : ""}`,
    );
  }

  if (updateBaseline) {
    writeBaseline(baselinePath, report);
    console.log(`\nUpdated reviewed baseline: ${relative(root, baselinePath)}`);
    return 0;
  }

  if (!check) {
    return 0;
  }

  const baseline = loadBaseline(baselinePath);
  if (!baseline) {
    console.error(
      `\nUI drift ratchet is not configured: ${relative(root, baselinePath)} is missing.`,
    );
    console.error("Review the report, then run --update-baseline explicitly.");
    return 1;
  }

  const undefinedErrors = undefinedCustomPropertyErrors(report);
  if (undefinedErrors.length > 0) {
    for (const line of undefinedErrors) console.error(line);
    return 1;
  }

  const newFindings = compareUiDriftToBaseline(report, baseline);
  if (newFindings.length > 0) {
    console.error("\nNew UI drift findings (ratchet failed):");
    for (const finding of newFindings) {
      const duplicate =
        finding.count > 1 ? ` (${finding.count} occurrences)` : "";
      console.error(
        `- ${finding.file} [${finding.name}] ${finding.value}${duplicate}`,
      );
      console.error(`  ${finding.sample}`);
    }
    for (const name of new Set(newFindings.map((finding) => finding.name))) {
      if (UI_DRIFT_FINDING_FIXES[name]) {
        console.error(`\nFix [${name}]: ${UI_DRIFT_FINDING_FIXES[name]}.`);
      }
    }
    console.error(
      "\nRemove the drift or review the exception before updating the baseline.",
    );
    return 1;
  }

  console.log("\nUI drift ratchet passed: no new findings.");
  const repoRoot = resolve(root, "../..");
  return runUiDriftGrowthCheck({
    root: repoRoot,
    baselinePath: relative(repoRoot, baselinePath).split("\\").join("/"),
  });
}

const invokedPath = process.argv[1]
  ? pathToFileURL(resolve(process.argv[1])).href
  : null;
if (invokedPath === import.meta.url) {
  const args = new Set(process.argv.slice(2));
  process.exitCode = args.has("--check-growth")
    ? runUiDriftGrowthCheck()
    : runUiDriftAudit({
        root: DEFAULT_ROOT,
        check: args.has("--check"),
        updateBaseline: args.has("--update-baseline"),
      });
}
