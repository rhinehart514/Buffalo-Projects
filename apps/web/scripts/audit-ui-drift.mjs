import {
  existsSync,
  readdirSync,
  readFileSync,
  statSync,
  writeFileSync,
} from "node:fs";
import { dirname, join, relative, resolve } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

/**
 * Buffalo's design-system drift audit.
 *
 * The default invocation is intentionally report-only so it can be used while
 * a migration is in progress. `--check` turns the report into a non-destructive
 * ratchet: current findings may be removed, but a new finding (or a duplicate
 * of an existing one) fails against scripts/ui-drift-baseline.json. Run
 * `--update-baseline` only after reviewing an intentional, newly accepted
 * exception.
 *
 * The audit owns two kinds of contract:
 * - visual drift: literal colors, arbitrary Tailwind radii, suppressed focus,
 *   and pulsing affordances;
 * - dependency drift: headless behavior primitives stay behind
 *   components/ui, and icon vendors stay behind src/icons.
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
const IGNORED_PATHS = [
  "app/manifest.ts",
  "src/tokens/",
  "src/lib/ogTheme.ts",
  "src/styles/buffalo-foundation.css",
  "src/styles/tokens.generated.css",
  "src/styles/theme.generated.css",
  "src/styles/design-system.ts",
  "src/styles/theme.ts",
  "src/styles/globals.css",
];
const EXTENSIONS = new Set([".ts", ".tsx", ".js", ".jsx", ".css", ".scss"]);

/**
 * These patterns preserve the existing audit's scope and counts. The stable
 * finding key also includes the complete source line, so changing a literal
 * on an existing line is still treated as a new finding.
 */
const VISUAL_CHECKS = [
  {
    name: "hardcoded color",
    pattern:
      /(?<!&)#[0-9a-fA-F]{3,8}\b|rgba?\(|hsla?\((?!var\()|\bbg-(?:white|black|slate|zinc|neutral|gray|stone|amber|orange|emerald|green|blue|indigo|purple|red|pink)-|\btext-(?:white|black|slate|zinc|neutral|gray|stone|amber|orange|emerald|green|blue|indigo|purple|red|pink)-|\bborder-(?:white|black|slate|zinc|neutral|gray|stone|amber|orange|emerald|green|blue|indigo|purple|red|pink)-/g,
  },
  {
    name: "arbitrary radius",
    pattern: /rounded-\[[^\]]+\]/g,
  },
  {
    name: "suppressed focus style",
    pattern: /focus-visible:ring-0|:focus-visible\s*\{\s*outline:\s*none/g,
  },
  {
    name: "pulsing UI affordance",
    pattern: /\banimate-(?:ping|pulse)\b/g,
  },
];

const BOUNDARY_CHECKS = [
  {
    name: "direct behavior primitive import",
    // Base UI is the approved foundation. Radix, Headless UI, and Ariakit are
    // included because adding one of them would silently create a second
    // behavior primitive boundary. React Aria is intentionally not included:
    // the design contract permits it for a genuinely complex widget when Base
    // UI and native semantics do not own that behavior.
    matches: [
      /^@base-ui\/react(?:\/|$)/u,
      /^@radix-ui\/react-/u,
      /^@headlessui\/react(?:\/|$)/u,
      /^@ariakit\/react(?:\/|$)/u,
    ],
    allowed(file) {
      return file.startsWith("src/components/ui/");
    },
  },
  {
    name: "direct icon vendor import",
    // Product code uses semantic names from src/icons. Keep vendor imports
    // here so changing icon families remains one bounded migration.
    matches: [
      /^@phosphor-icons\/react(?:\/|$)/u,
      /^lucide-react(?:\/|$)/u,
      /^react-icons(?:\/|$)/u,
      /^@heroicons\/react(?:\/|$)/u,
      /^iconoir-react(?:\/|$)/u,
    ],
    allowed(file) {
      return file === "src/icons/index.ts";
    },
  },
];

const nativeControlPattern =
  /<(?:button|input|textarea|select)\b(?=[^>]*className=)[^>]*>/g;

const IMPORT_PATTERNS = [
  /\b(?:import|export)\s+(?:type\s+)?(?:[^"'`;]*?\s+from\s*)?["']([^"']+)["']/gu,
  /\b(?:import|require)\s*\(\s*["']([^"']+)["']\s*\)/gu,
];

function hasGlobalFocusCoverage(root) {
  const globalsPath = join(root, "src/styles/globals.css");
  if (!existsSync(globalsPath)) {
    return false;
  }
  const globals = readFileSync(globalsPath, "utf8");
  return /:focus-visible\s*\{[^}]*outline:\s*2px solid/s.test(globals);
}

function walk(dir, root, files = []) {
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
      walk(path, root, files);
      continue;
    }

    const ext = path.slice(path.lastIndexOf("."));
    const rel = relative(root, path).split("\\").join("/");
    if (
      !EXTENSIONS.has(ext) ||
      rel.includes("/__tests__/") ||
      /\.(?:test|spec)\.[^.]+$/u.test(rel) ||
      IGNORED_PATHS.some((ignored) => rel.startsWith(ignored))
    ) {
      continue;
    }
    files.push(path);
  }
  return files;
}

function sourceFiles(root) {
  return TARGET_DIRS.flatMap((dir) => walk(join(root, dir), root)).sort();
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

function displaySample(context) {
  return context.slice(0, 240);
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
    ...BOUNDARY_CHECKS.map((check) => [check.name, 0]),
    ["native control focus coverage missing", 0],
  ]);
}

function collectBoundaryFindings({ root, file, source, addFinding }) {
  const rel = relativePath(root, file);

  for (const pattern of IMPORT_PATTERNS) {
    pattern.lastIndex = 0;
    for (const match of source.matchAll(pattern)) {
      const specifier = match[1];
      if (!specifier) {
        continue;
      }

      for (const check of BOUNDARY_CHECKS) {
        if (
          check.allowed(rel) ||
          !check.matches.some((candidate) => candidate.test(specifier))
        ) {
          continue;
        }
        const context = sourceLineAt(source, match.index ?? 0);
        addFinding({
          file: rel,
          line: lineNumberAt(source, match.index ?? 0),
          name: check.name,
          value: specifier,
          context,
          sample: displaySample(context),
        });
      }
    }
  }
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

  function addFinding(finding) {
    totals.set(finding.name, (totals.get(finding.name) ?? 0) + 1);
    findings.push(finding);
  }

  for (const file of sourceFiles(absoluteRoot)) {
    const rel = relativePath(absoluteRoot, file);
    const source = readFileSync(file, "utf8");

    for (const match of source.matchAll(nativeControlPattern)) {
      if (globalFocusCoverage) {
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
      check.pattern.lastIndex = 0;
      for (const match of source.matchAll(check.pattern)) {
        const context = sourceLineAt(source, match.index ?? 0);
        addFinding({
          file: rel,
          line: lineNumberAt(source, match.index ?? 0),
          name: check.name,
          value: match[0],
          context,
          sample: displaySample(context),
        });
      }
    }

    collectBoundaryFindings({ root: absoluteRoot, file, source, addFinding });
  }

  return {
    root: absoluteRoot,
    totals,
    findings,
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

export function runUiDriftAudit({
  root = DEFAULT_ROOT,
  baselinePath = join(resolve(root), "scripts/ui-drift-baseline.json"),
  check = false,
  updateBaseline = false,
} = {}) {
  const report = collectUiDrift(root);
  console.log(reportText(report));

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
    console.error(
      "\nRemove the drift or review the exception before updating the baseline.",
    );
    return 1;
  }

  console.log("\nUI drift ratchet passed: no new findings.");
  return 0;
}

const invokedPath = process.argv[1]
  ? pathToFileURL(resolve(process.argv[1])).href
  : null;
if (invokedPath === import.meta.url) {
  const args = new Set(process.argv.slice(2));
  process.exitCode = runUiDriftAudit({
    root: DEFAULT_ROOT,
    check: args.has("--check"),
    updateBaseline: args.has("--update-baseline"),
  });
}
